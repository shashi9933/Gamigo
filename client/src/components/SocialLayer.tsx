import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowLeft,
  Check,
  GripHorizontal,
  MessageCircle,
  Mic,
  MicOff,
  Pause,
  PhoneCall,
  PhoneOff,
  Play,
  QrCode,
  Send,
  Settings,
  Square,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X
} from "lucide-react";
import type { Player } from "@shared/engine";
import type {
  ChatMessage,
  ClientMessage,
  ReactionEvent,
  RoomSnapshot
} from "@shared/protocol";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { useFriends } from "../hooks/useFriends";
import { playSound } from "../utils/sound";
import { SOUND_EMOTES } from "../utils/soundEmotes";

const PRESET_BANTER = ["Nice move!", "Hurry up 👀", "GG!", "Bluffing! 🤨", "No way!"];

interface TopBarProps {
  snapshot: RoomSnapshot;
  connected: boolean;
  soundEnabled: boolean;
  voiceActive?: boolean;
  onToggleSound: () => void;
  onOpenInvite: () => void;
  onOpenSettings?: () => void;
  onToggleChat: () => void;
  unreadChat: boolean;
  send: (msg: ClientMessage) => void;
  onLeaveRoom: () => void;
}

export function TopBar({
  snapshot,
  connected,
  soundEnabled,
  voiceActive = false,
  onToggleSound,
  onOpenInvite,
  onOpenSettings,
  onToggleChat,
  unreadChat,
  send,
  onLeaveRoom
}: TopBarProps) {
  const [now, setNow] = useState(Date.now());

  const me = snapshot.players.find((p) => p.id === snapshot.viewerId);
  const isHost = Boolean(me?.isHost);

  useEffect(() => {
    if (!snapshot.turnDeadline || snapshot.phase !== "playing") return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [snapshot.turnDeadline, snapshot.phase]);

  const secsLeft =
    snapshot.turnDeadline && snapshot.phase === "playing"
      ? Math.max(0, Math.ceil((snapshot.turnDeadline - now) / 1000))
      : snapshot.pausedRemainingMs !== null
        ? Math.ceil(snapshot.pausedRemainingMs / 1000)
        : null;

  return (
    <header className="glass-panel relative z-30 flex items-center justify-between gap-2 px-3 py-2">
      <div className="flex items-center gap-2">
        <button
          onClick={() => {
            if (isHost && snapshot.phase !== "lobby") {
              send({ type: "return_to_lobby" });
            } else {
              onLeaveRoom();
            }
          }}
          className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10"
          title={isHost && snapshot.phase !== "lobby" ? "Back to Lobby" : "Leave Room"}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <button
          onClick={onOpenInvite}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-bold tracking-wider"
        >
          <span
            className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-rose-500 animate-pulse"}`}
          />
          <span className="font-mono">{snapshot.roomCode}</span>
          <QrCode className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        </button>

        {secsLeft !== null && (
          <span
            className={`rounded-lg px-2 py-0.5 font-mono text-xs font-bold ${
              secsLeft <= 5
                ? "bg-rose-500/25 text-rose-300 animate-pulse"
                : "bg-white/10 text-[var(--text-primary)]"
            }`}
          >
            {secsLeft}s
          </span>
        )}
      </div>

      <div className="flex items-center gap-1">
        {isHost && snapshot.phase === "playing" && (
          <button
            onClick={() => send({ type: "pause_game" })}
            className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10"
            title="Pause game"
          >
            <Pause className="h-4 w-4" />
          </button>
        )}
        {isHost && snapshot.phase === "paused" && (
          <button
            onClick={() => send({ type: "resume_game" })}
            className="rounded-xl bg-emerald-500/20 p-1.5 text-emerald-300"
            title="Resume game"
          >
            <Play className="h-4 w-4" />
          </button>
        )}

        <button
          onClick={onToggleSound}
          className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10"
          title={soundEnabled ? "Mute sounds" : "Enable sounds"}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10"
            title="Room & Profile Settings"
            aria-label="Open settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        )}

        <button
          onClick={onToggleChat}
          className={`relative flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-extrabold transition active:scale-95 ${
            voiceActive
              ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
              : "border-white/15 bg-white/5 text-white hover:bg-white/10"
          }`}
          title="Open Chat & Voice Room"
        >
          <MessageCircle className="h-3.5 w-3.5 text-[#19E58B]" />
          <span className="hidden sm:inline">Chat &amp; Voice</span>
          {voiceActive && (
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          )}
          {unreadChat && (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[var(--accent)]" />
          )}
        </button>
      </div>
    </header>
  );
}

export function FloatingReactions({ reactions }: { reactions: ReactionEvent[] }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-32 z-40 flex justify-around px-6">
      {reactions.map((r) => (
        <div
          key={r.id}
          className="animate-float-reaction flex flex-col items-center gap-0.5"
        >
          {r.label && (
            <span className="rounded-full border border-[#FFE885] bg-gradient-to-r from-[#FF9E24] to-[#FFD43B] px-2.5 py-0.5 font-display text-[11px] font-black uppercase tracking-wide text-[#170B2B] shadow-lg">
              {r.label}
            </span>
          )}
          <span className="text-3xl drop-shadow-lg">{r.emoji}</span>
          <span className="rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
            {r.playerName}
          </span>
        </div>
      ))}
    </div>
  );
}

function formatDurationSec(seconds?: number): string {
  const total = Math.max(1, Math.round(seconds ?? 1));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function VoiceMessageBubble({
  audioData,
  durationSec
}: {
  audioData: string;
  durationSec?: number;
}) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(audioData);
    audioRef.current = audio;
    const onEnded = () => setPlaying(false);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.pause();
      audio.removeEventListener("ended", onEnded);
      audioRef.current = null;
    };
  }, [audioData]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.currentTime = 0;
      void audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  };

  return (
    <div className="mt-1 flex items-center gap-2 rounded-xl bg-black/30 px-2.5 py-1.5">
      <button
        type="button"
        onClick={togglePlay}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] active:scale-95"
        aria-label={playing ? "Pause voice note" : "Play voice note"}
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
      </button>
      <div className="flex flex-1 items-center gap-0.5">
        {[12, 20, 14, 24, 16, 22, 12, 18, 14, 20].map((h, idx) => (
          <span
            key={idx}
            className={`w-1 rounded-full transition-all ${
              playing ? "animate-pulse bg-[var(--accent)]" : "bg-white/40"
            }`}
            style={{ height: `${h}px` }}
          />
        ))}
      </div>
      <span className="font-mono text-[11px] font-bold text-[var(--text-muted)]">
        {formatDurationSec(durationSec)}
      </span>
    </div>
  );
}

interface ChatDrawerProps {
  messages: ChatMessage[];
  players: Player[];
  viewerId: string;
  voicePeerIds: string[];
  voiceMutedIds: string[];
  voice: VoiceChatController;
  onClose: () => void;
  send: (msg: ClientMessage) => void;
}

export function ChatDrawer({
  messages,
  players,
  viewerId,
  voicePeerIds,
  voiceMutedIds,
  voice,
  onClose,
  send
}: ChatDrawerProps) {
  const [tab, setTab] = useState<"chat" | "people">("chat");
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartRef = useRef<{
    px: number;
    py: number;
    ox: number;
    oy: number;
  } | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderStreamRef = useRef<MediaStream | null>(null);
  const recordStartedAtRef = useRef(0);
  const cancelRecordingRef = useRef(false);

  const {
    friends,
    requests,
    outgoingIds,
    sendRequest,
    cancelRequest,
    acceptRequest,
    rejectRequest
  } = useFriends();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, tab]);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - recordStartedAtRef.current) / 1000);
      setRecordSeconds(elapsed);
      if (elapsed >= 10 && recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    return () => {
      cancelRecordingRef.current = true;
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
      if (recorderStreamRef.current) {
        for (const t of recorderStreamRef.current.getTracks()) t.stop();
      }
    };
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    send({ type: "chat", text: clean });
    setText("");
  };

  const stopRecorderStream = () => {
    if (recorderStreamRef.current) {
      for (const track of recorderStreamRef.current.getTracks()) {
        track.stop();
      }
      recorderStreamRef.current = null;
    }
  };

  const startVoiceNote = async () => {
    setRecordError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setRecordError("Voice notes require microphone support in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorderStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];
      cancelRecordingRef.current = false;
      recordStartedAtRef.current = Date.now();
      setRecordSeconds(0);
      setRecording(true);
      recorderRef.current = recorder;

      recorder.ondataavailable = (evt) => {
        if (evt.data.size > 0) chunks.push(evt.data);
      };

      recorder.onstop = () => {
        setRecording(false);
        stopRecorderStream();
        if (cancelRecordingRef.current || chunks.length === 0) return;

        const durationSec = Math.max(
          0.5,
          Math.min(15, Number(((Date.now() - recordStartedAtRef.current) / 1000).toFixed(1)))
        );
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === "string" ? reader.result : "";
          if (!dataUrl.startsWith("data:audio/")) {
            setRecordError("Could not encode voice clip.");
            return;
          }
          if (dataUrl.length > 155_000) {
            setRecordError("Voice note was too large; keep it under 10s.");
            return;
          }
          send({
            type: "chat",
            text: "Voice note",
            audioData: dataUrl,
            audioDurationSec: durationSec
          });
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
    } catch {
      stopRecorderStream();
      setRecordError("Allow microphone permission to send voice notes.");
    }
  };

  const finishVoiceNote = () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
  };

  const cancelVoiceNote = () => {
    cancelRecordingRef.current = true;
    setRecording(false);
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    } else {
      stopRecorderStream();
    }
  };

  const humanRoomPeers = players.filter((p) => !p.isBot && p.id !== viewerId);
  const friendIds = new Set(friends.map((f) => f.id));
  const incomingByUserId = new Map(requests.map((r) => [r.fromUserId, r]));
  const voicePeerSet = new Set(voicePeerIds);
  const voiceMutedSet = new Set(voiceMutedIds);
  const activeSpeakers = players.filter((p) => voicePeerSet.has(p.id));
  const pendingRoomRequestsCount = humanRoomPeers.filter((p) =>
    incomingByUserId.has(p.id)
  ).length;

  const handleAddFriend = async (player: Player) => {
    await sendRequest(player.id);
    send({ type: "friend_invite", targetId: player.id });
  };

  const handleAcceptFriend = async (player: Player, reqId: string) => {
    await acceptRequest(reqId);
    send({ type: "friend_accept", targetId: player.id });
  };

  useEffect(() => {
    const clampDrag = () => {
      const maxLeft = Math.max(0, window.innerWidth - 280);
      const maxTop = Math.max(0, window.innerHeight - 220);
      setDragPos((prev) => ({
        x: Math.max(-maxLeft, Math.min(8, prev.x)),
        y: Math.max(-maxTop, Math.min(8, prev.y))
      }));
    };
    window.addEventListener("resize", clampDrag);
    return () => window.removeEventListener("resize", clampDrag);
  }, []);

  const handleHeaderDragDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStartRef.current = {
      px: e.clientX,
      py: e.clientY,
      ox: dragPos.x,
      oy: dragPos.y
    };
  };

  const handleHeaderDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const cur = dragStartRef.current;
    if (!cur) return;
    const dx = e.clientX - cur.px;
    const dy = e.clientY - cur.py;
    const maxLeft = Math.max(0, window.innerWidth - 280);
    const maxTop = Math.max(0, window.innerHeight - 200);
    setDragPos({
      x: Math.max(-maxLeft, Math.min(8, cur.ox + dx)),
      y: Math.max(-maxTop, Math.min(8, cur.oy + dy))
    });
  };

  const handleHeaderDragUp = () => {
    dragStartRef.current = null;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-end p-2 sm:p-3">
      <div
        style={{ transform: `translate3d(${dragPos.x}px, ${dragPos.y}px, 0)` }}
        className="glass-panel pointer-events-auto flex h-[min(78dvh,480px)] max-h-[calc(100dvh-16px)] w-[min(94vw,350px)] flex-col rounded-2xl border border-white/25 bg-[#180A30]/95 p-2.5 shadow-[0_16px_48px_rgba(0,0,0,0.8)] backdrop-blur-md sm:w-[340px] landscape:h-[calc(100dvh-18px)] landscape:w-[min(46vw,340px)]"
      >
        {/* Movable Header + Live Voice Controls */}
        <div
          onPointerDown={handleHeaderDragDown}
          onPointerMove={handleHeaderDragMove}
          onPointerUp={handleHeaderDragUp}
          onPointerCancel={handleHeaderDragUp}
          className="flex cursor-grab touch-none items-center justify-between gap-1.5 border-b border-white/10 pb-1.5 active:cursor-grabbing"
          title="Drag to move Chat & Voice window"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-white/50" />
            <div className="min-w-0">
              <h3 className="truncate text-xs font-black uppercase tracking-wider text-white">
                Room Chat
              </h3>
              <p className="truncate text-[10px] text-[var(--text-muted)]">
                {players.length} in room{voicePeerIds.length > 0 ? ` · ${voicePeerIds.length} voice` : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {!voice.inVoice ? (
              <button
                type="button"
                disabled={voice.connecting}
                onClick={() => void voice.joinVoice()}
                className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/35 hover:bg-emerald-500/30 active:scale-95 disabled:opacity-60"
                title="Join live room voice call"
              >
                <PhoneCall className="h-3 w-3" />
                <span>{voice.connecting ? "Joining..." : "Voice"}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={voice.toggleMute}
                  className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold active:scale-95 ${
                    voice.muted
                      ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40"
                      : "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/45"
                  }`}
                  title={voice.muted ? "Unmute microphone" : "Mute microphone"}
                >
                  {voice.muted ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                  <span>{voice.muted ? "Muted" : "Live"}</span>
                </button>
                <button
                  type="button"
                  onClick={voice.leaveVoice}
                  className="rounded-full bg-rose-500/20 p-1 text-rose-300 ring-1 ring-rose-400/35 hover:bg-rose-500/35 active:scale-95"
                  title="Leave voice call"
                >
                  <PhoneOff className="h-3 w-3" />
                </button>
              </>
            )}
            <button onClick={onClose} className="rounded-full p-1 hover:bg-white/10" aria-label="Close chat">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Voice Speakers Strip */}
        {activeSpeakers.length > 0 && (
          <div className="mb-2 flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-emerald-500/10 px-2.5 py-1.5 ring-1 ring-emerald-400/25">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            {activeSpeakers.map((p) => {
              const isMuted = voiceMutedSet.has(p.id);
              return (
                <span
                  key={p.id}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-semibold"
                >
                  <span>{p.avatar}</span>
                  <span>{p.id === viewerId ? "You" : p.name}</span>
                  {isMuted ? (
                    <MicOff className="h-3 w-3 text-rose-300" />
                  ) : (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  )}
                </span>
              );
            })}
          </div>
        )}

        {(voice.voiceError || recordError) && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-rose-500/20 px-2.5 py-1.5 text-xs text-rose-200">
            <span>{voice.voiceError ?? recordError}</span>
            <button
              type="button"
              onClick={() => {
                voice.clearVoiceError();
                setRecordError(null);
              }}
              className="rounded p-0.5 hover:bg-white/10"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Chat vs Players/Add-Friend Tabs */}
        <div className="my-1.5 grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-black/25 p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setTab("chat")}
            className={`flex items-center justify-center gap-1 rounded-lg py-1 transition ${
              tab === "chat"
                ? "bg-[var(--accent)] text-[var(--accent-fg)] shadow"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            <MessageCircle className="h-3 w-3" />
            <span>Chat ({messages.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("people")}
            className={`relative flex items-center justify-center gap-1 rounded-lg py-1 transition ${
              tab === "people"
                ? "bg-[var(--accent)] text-[var(--accent-fg)] shadow"
                : "text-[var(--text-muted)] hover:text-white"
            }`}
          >
            <Users className="h-3 w-3" />
            <span>Friends ({humanRoomPeers.length})</span>
            {pendingRoomRequestsCount > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 text-[9.5px] font-extrabold text-white">
                {pendingRoomRequestsCount}
              </span>
            )}
          </button>
        </div>

        {tab === "people" ? (
          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {humanRoomPeers.length === 0 ? (
              <div className="rounded-2xl bg-black/20 px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                No other human players are seated in this room yet. Share your room code to invite friends!
              </div>
            ) : (
              humanRoomPeers.map((p) => {
                const isFriend = friendIds.has(p.id);
                const incoming = incomingByUserId.get(p.id);
                const isOutgoing = outgoingIds.includes(p.id);
                const isInVoice = voicePeerSet.has(p.id);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-elevated)] px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
                        style={{ backgroundColor: `${p.color}33` }}
                      >
                        {p.avatar}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold">{p.name}</div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                          <span>{p.connected ? "Online" : "Away"}</span>
                          {isInVoice && (
                            <span className="text-emerald-300">· In Voice</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isFriend ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                        <UserCheck className="h-3.5 w-3.5" />
                        Friends
                      </span>
                    ) : incoming ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleAcceptFriend(p, incoming.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950 active:scale-95"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => void rejectRequest(incoming.id)}
                          className="rounded-full bg-white/10 p-1 text-[var(--text-muted)] hover:bg-white/20"
                          title="Decline"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : isOutgoing ? (
                      <button
                        type="button"
                        onClick={() => void cancelRequest(p.id)}
                        className="shrink-0 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                        title="Tap to cancel friend request"
                      >
                        Requested
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleAddFriend(p)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-xs font-bold text-[var(--accent-fg)] active:scale-95"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Add Friend
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <>
            {/* Quick Emoji & Sound Emotes */}
            <div className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto rounded-xl bg-black/25 p-1">
              {SOUND_EMOTES.map((emote) => (
                <button
                  key={emote.id}
                  type="button"
                  onClick={() =>
                    send({
                      type: "reaction",
                      emoji: emote.emoji,
                      soundId: emote.id,
                      label: emote.callout
                    })
                  }
                  className="flex shrink-0 flex-col items-center rounded-lg bg-white/8 px-1.5 py-0.5 transition hover:bg-white/15 active:scale-110"
                  title={emote.name}
                >
                  <span className="text-sm leading-none">{emote.emoji}</span>
                  <span className="mt-0.5 text-[8px] font-bold text-[#D8C9EA] landscape:hidden">
                    {emote.name}
                  </span>
                </button>
              ))}
            </div>

            {/* Preset Banter */}
            <div className="no-scrollbar mt-1 flex shrink-0 gap-1 overflow-x-auto pb-0.5">
              {PRESET_BANTER.map((phrase) => (
                <button
                  key={phrase}
                  onClick={() => {
                    playSound("chat");
                    send({ type: "chat", text: phrase });
                  }}
                  className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10.5px] font-medium active:scale-95"
                >
                  {phrase}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="mt-1.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {messages.length === 0 && (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No messages yet. Drop a reaction, text, or voice note!
                </p>
              )}
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl px-3 py-1.5 ${
                    m.isSystem ? "bg-white/5 text-xs text-[var(--text-muted)]" : "bg-[var(--bg-elevated)]"
                  }`}
                >
                  {!m.isSystem && (
                    <span className="mr-1.5 font-bold">
                      {m.avatar} {m.playerName}:
                    </span>
                  )}
                  {m.audioData ? (
                    <VoiceMessageBubble audioData={m.audioData} durationSec={m.audioDurationSec} />
                  ) : (
                    <span>{m.text}</span>
                  )}
                </div>
              ))}
              <div ref={endRef} />
            </div>

            {/* Input & Voice Note Recorder */}
            {recording ? (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-200">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                  <span>Recording voice... {formatDurationSec(recordSeconds)} / 0:10</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={cancelVoiceNote}
                    className="rounded-lg bg-white/10 p-1.5 text-xs text-white hover:bg-white/20"
                    title="Cancel recording"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={finishVoiceNote}
                    className="flex items-center gap-1 rounded-lg bg-rose-500 px-2.5 py-1.5 text-xs font-bold text-white active:scale-95"
                    title="Send voice note"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Send</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-1.5 flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => void startVoiceNote()}
                  className="rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2.5 py-1.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-white active:scale-95"
                  title="Record voice note (max 10s)"
                >
                  <Mic className="h-3.5 w-3.5" />
                </button>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={240}
                  placeholder="Message room..."
                  className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--accent)] px-3 py-1.5 text-[var(--accent-fg)] active:scale-95"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
