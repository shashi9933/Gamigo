import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ClientMessage } from "@shared/protocol";
import type { VoiceSignalEvent } from "./useRoom";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" }
];

interface UseVoiceChatOptions {
  viewerId: string;
  voicePeerIds: string[];
  connected: boolean;
  send: (msg: ClientMessage) => void;
  subscribeVoiceSignal: (listener: (evt: VoiceSignalEvent) => void) => () => void;
}

export interface VoiceChatController {
  inVoice: boolean;
  muted: boolean;
  connecting: boolean;
  voiceError: string | null;
  getSpeakingIds: () => string[];
  subscribeSpeaking: (listener: () => void) => () => void;
  joinVoice: () => Promise<void>;
  leaveVoice: () => void;
  toggleMute: () => void;
  clearVoiceError: () => void;
}

const EMPTY_SPEAKING: string[] = [];
const NOOP_SUBSCRIBE = () => () => {};
const EMPTY_SNAPSHOT = () => EMPTY_SPEAKING;

/**
 * Isolated subscription hook so RMS speaking-level ticks only re-render components
 * that actually display speaking rings, without re-rendering App or game boards.
 */
export function useVoiceSpeakingIds(voice?: VoiceChatController): string[] {
  return useSyncExternalStore(
    voice?.subscribeSpeaking ?? NOOP_SUBSCRIBE,
    voice?.getSpeakingIds ?? EMPTY_SNAPSHOT,
    EMPTY_SNAPSHOT
  );
}

/**
 * WebRTC mesh voice chat synced over the room's WebSocket signaling channel.
 */
export function useVoiceChat({
  viewerId,
  voicePeerIds,
  connected,
  send,
  subscribeVoiceSignal
}: UseVoiceChatOptions): VoiceChatController {
  const [inVoice, setInVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const speakingIdsRef = useRef<string[]>(EMPTY_SPEAKING);
  const speakingListenersRef = useRef<Set<() => void>>(new Set());

  const setSpeakingIds = useCallback((next: string[]) => {
    const prev = speakingIdsRef.current;
    if (prev.length === next.length && prev.every((v, i) => v === next[i])) {
      return;
    }
    speakingIdsRef.current = next;
    speakingListenersRef.current.forEach((fn) => fn());
  }, []);

  const getSpeakingIds = useCallback(() => speakingIdsRef.current, []);
  const subscribeSpeaking = useCallback((listener: () => void) => {
    speakingListenersRef.current.add(listener);
    return () => {
      speakingListenersRef.current.delete(listener);
    };
  }, []);

  const inVoiceRef = useRef(false);
  const mutedRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyzersRef = useRef<
    Map<
      string,
      {
        analyser: AnalyserNode;
        source: MediaStreamAudioSourceNode;
        data: Uint8Array<ArrayBuffer>;
      }
    >
  >(new Map());

  const detachAnalyzer = useCallback((id: string) => {
    const entry = analyzersRef.current.get(id);
    if (entry) {
      try {
        entry.source.disconnect();
        entry.analyser.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
      analyzersRef.current.delete(id);
    }
  }, []);

  const attachAnalyzer = useCallback(
    (id: string, stream: MediaStream) => {
      detachAnalyzer(id);
      if (typeof window === "undefined") return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      try {
        let ctx = audioCtxRef.current;
        if (!ctx || ctx.state === "closed") {
          ctx = new AudioCtx();
          audioCtxRef.current = ctx;
        }
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.45;
        source.connect(analyser);
        const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        analyzersRef.current.set(id, { analyser, source, data });
      } catch {
        // Speaking ring gracefully degrades if Web Audio analyser cannot attach
      }
    },
    [detachAnalyzer]
  );

  const cleanupPeer = useCallback(
    (peerId: string) => {
      detachAnalyzer(peerId);
      const pc = pcsRef.current.get(peerId);
      if (pc) {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.close();
        pcsRef.current.delete(peerId);
      }
      const audio = audioElsRef.current.get(peerId);
      if (audio) {
        audio.srcObject = null;
        audio.remove();
        audioElsRef.current.delete(peerId);
      }
      pendingIceRef.current.delete(peerId);
    },
    [detachAnalyzer]
  );

  const cleanupAll = useCallback(() => {
    for (const peerId of [...pcsRef.current.keys()]) {
      cleanupPeer(peerId);
    }
    detachAnalyzer(viewerId);
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    setSpeakingIds([]);
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
  }, [cleanupPeer, detachAnalyzer, viewerId]);

  const leaveVoice = useCallback(() => {
    const wasActive = inVoiceRef.current;
    inVoiceRef.current = false;
    mutedRef.current = false;
    setInVoice(false);
    setMuted(false);
    setConnecting(false);
    cleanupAll();
    if (wasActive) {
      send({ type: "voice_state", joined: false, muted: false });
    }
  }, [cleanupAll, send]);

  const createPeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcsRef.current.set(peerId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (evt) => {
        if (evt.candidate) {
          send({
            type: "voice_signal",
            targetId: peerId,
            signal: {
              type: "candidate",
              candidate: evt.candidate.toJSON() as Record<string, unknown>
            }
          });
        }
      };

      pc.ontrack = (evt) => {
        const [stream] = evt.streams;
        if (!stream) return;
        let audio = audioElsRef.current.get(peerId);
        if (!audio) {
          audio = document.createElement("audio");
          audio.autoplay = true;
          audio.setAttribute("playsinline", "true");
          audio.style.display = "none";
          document.body.appendChild(audio);
          audioElsRef.current.set(peerId, audio);
        }
        audio.srcObject = stream;
        attachAnalyzer(peerId, stream);
        void audio.play().catch(() => {
          // Playback can fail until next user gesture on strict mobile Safari
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          cleanupPeer(peerId);
        }
      };

      return pc;
    },
    [attachAnalyzer, cleanupPeer, send]
  );

  const flushPendingIce = useCallback(async (peerId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(peerId);
    if (!queued?.length) return;
    pendingIceRef.current.delete(peerId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        // Ignore stale candidates
      }
    }
  }, []);

  const joinVoice = useCallback(async () => {
    if (inVoiceRef.current || connecting) return;
    setVoiceError(null);
    if (typeof RTCPeerConnection === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError("Live voice requires HTTPS and a browser with mic support.");
      return;
    }
    setConnecting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      localStreamRef.current = stream;
      attachAnalyzer(viewerId, stream);
      inVoiceRef.current = true;
      mutedRef.current = false;
      setInVoice(true);
      setMuted(false);
      send({ type: "voice_state", joined: true, muted: false });
    } catch {
      setVoiceError("Microphone access was blocked. Allow mic permission to join voice.");
    } finally {
      setConnecting(false);
    }
  }, [attachAnalyzer, connecting, send, viewerId]);

  const toggleMute = useCallback(() => {
    if (!inVoiceRef.current || !localStreamRef.current) return;
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    for (const track of localStreamRef.current.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    send({ type: "voice_state", joined: true, muted: nextMuted });
  }, [send]);

  // Re-announce voice state after WebSocket reconnects (e.g. mobile resume)
  useEffect(() => {
    if (connected && inVoiceRef.current) {
      send({ type: "voice_state", joined: true, muted: mutedRef.current });
    }
  }, [connected, send]);

  // Maintain deterministic WebRTC mesh whenever active voice peer list changes
  useEffect(() => {
    if (!inVoice || !viewerId) return;
    const activeOthers = new Set(voicePeerIds.filter((id) => id !== viewerId));

    for (const existingPeerId of [...pcsRef.current.keys()]) {
      if (!activeOthers.has(existingPeerId)) {
        cleanupPeer(existingPeerId);
      }
    }

    for (const peerId of activeOthers) {
      if (pcsRef.current.has(peerId)) continue;
      if (viewerId < peerId) {
        const pc = createPeerConnection(peerId);
        void pc
          .createOffer()
          .then(async (offer) => {
            await pc.setLocalDescription(offer);
            if (offer.sdp) {
              send({
                type: "voice_signal",
                targetId: peerId,
                signal: { type: "offer", sdp: offer.sdp }
              });
            }
          })
          .catch(() => {
            cleanupPeer(peerId);
          });
      }
    }
  }, [inVoice, viewerId, voicePeerIds, cleanupPeer, createPeerConnection, send]);

  // Handle incoming SDP offers/answers & ICE candidates
  useEffect(() => {
    return subscribeVoiceSignal(({ fromId, signal }) => {
      if (!inVoiceRef.current || fromId === viewerId) return;

      void (async () => {
        try {
          if (signal.type === "offer" && signal.sdp) {
            const pc = createPeerConnection(fromId);
            await pc.setRemoteDescription({ type: "offer", sdp: signal.sdp });
            await flushPendingIce(fromId, pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (answer.sdp) {
              send({
                type: "voice_signal",
                targetId: fromId,
                signal: { type: "answer", sdp: answer.sdp }
              });
            }
          } else if (signal.type === "answer" && signal.sdp) {
            const pc = pcsRef.current.get(fromId);
            if (!pc) return;
            await pc.setRemoteDescription({ type: "answer", sdp: signal.sdp });
            await flushPendingIce(fromId, pc);
          } else if (signal.type === "candidate" && signal.candidate) {
            const candidate = signal.candidate as unknown as RTCIceCandidateInit;
            const pc = pcsRef.current.get(fromId);
            if (pc && pc.remoteDescription) {
              await pc.addIceCandidate(candidate);
            } else {
              const queue = pendingIceRef.current.get(fromId) ?? [];
              pendingIceRef.current.set(fromId, [...queue, candidate]);
            }
          }
        } catch {
          // Ignore transient negotiation errors
        }
      })();
    });
  }, [viewerId, createPeerConnection, flushPendingIce, send, subscribeVoiceSignal]);

  // Poll Web Audio RMS levels every 200ms without re-rendering App.tsx
  useEffect(() => {
    if (!inVoice) {
      setSpeakingIds(EMPTY_SPEAKING);
      return;
    }
    const id = window.setInterval(() => {
      const next: string[] = [];
      for (const [peerId, entry] of analyzersRef.current.entries()) {
        if (peerId === viewerId && mutedRef.current) continue;
        entry.analyser.getByteTimeDomainData(entry.data);
        let sumSq = 0;
        for (let i = 0; i < entry.data.length; i++) {
          const norm = (entry.data[i]! - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / entry.data.length);
        if (rms > 0.032) {
          next.push(peerId);
        }
      }
      next.sort();
      setSpeakingIds(next);
    }, 200);
    return () => window.clearInterval(id);
  }, [inVoice, setSpeakingIds, viewerId]);

  // Stop microphone & peer connections on unmount
  useEffect(() => {
    return () => {
      cleanupAll();
    };
  }, [cleanupAll]);

  const clearVoiceError = useCallback(() => setVoiceError(null), []);

  return useMemo(
    () => ({
      inVoice,
      muted,
      connecting,
      voiceError,
      getSpeakingIds,
      subscribeSpeaking,
      joinVoice,
      leaveVoice,
      toggleMute,
      clearVoiceError
    }),
    [
      clearVoiceError,
      connecting,
      getSpeakingIds,
      inVoice,
      joinVoice,
      leaveVoice,
      muted,
      subscribeSpeaking,
      toggleMute,
      voiceError
    ]
  );
}
