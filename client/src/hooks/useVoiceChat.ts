import { useCallback, useEffect, useRef, useState } from "react";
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
  joinVoice: () => Promise<void>;
  leaveVoice: () => void;
  toggleMute: () => void;
  clearVoiceError: () => void;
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

  const inVoiceRef = useRef(false);
  const mutedRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const cleanupPeer = useCallback((peerId: string) => {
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
  }, []);

  const cleanupAll = useCallback(() => {
    for (const peerId of [...pcsRef.current.keys()]) {
      cleanupPeer(peerId);
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
  }, [cleanupPeer]);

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
    [cleanupPeer, send]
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
  }, [connecting, send]);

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

  // Stop microphone & peer connections on unmount
  useEffect(() => {
    return () => {
      cleanupAll();
    };
  }, [cleanupAll]);

  return {
    inVoice,
    muted,
    connecting,
    voiceError,
    joinVoice,
    leaveVoice,
    toggleMute,
    clearVoiceError: () => setVoiceError(null)
  };
}
