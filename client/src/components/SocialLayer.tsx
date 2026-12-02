import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  MessageCircle,
  Palette,
  Pause,
  Play,
  QrCode,
  Send,
  Volume2,
  VolumeX,
  X
} from "lucide-react";
import type { ChatMessage, ClientMessage, ReactionEvent, RoomSnapshot } from "@shared/protocol";
import { THEME_OPTIONS, type ThemeId } from "../utils/profile";
import { SOUND_EMOTES } from "../utils/soundEmotes";

const PRESET_BANTER = ["Nice move!", "Hurry up 👀", "GG!", "Bluffing! 🤨", "No way!"];

interface TopBarProps {
  snapshot: RoomSnapshot;
  connected: boolean;
  theme: ThemeId;
  soundEnabled: boolean;
  onChangeTheme: (t: ThemeId) => void;
  onToggleSound: () => void;
  onOpenInvite: () => void;
  onToggleChat: () => void;
  unreadChat: boolean;
  send: (msg: ClientMessage) => void;
  onLeaveRoom: () => void;
}

export function TopBar({
  snapshot,
  connected,
  theme,
  soundEnabled,
  onChangeTheme,
  onToggleSound,
  onOpenInvite,
  onToggleChat,
  unreadChat,
  send,
  onLeaveRoom
}: TopBarProps) {
  const [now, setNow] = useState(Date.now());
  const [showThemes, setShowThemes] = useState(false);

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

        <div className="relative">
          <button
            onClick={() => setShowThemes((v) => !v)}
            className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10"
            title="Switch theme"
          >
            <Palette className="h-4 w-4" />
          </button>
          {showThemes && (
            <div className="glass-panel absolute right-0 top-10 z-50 w-44 rounded-2xl p-1.5 shadow-2xl">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onChangeTheme(t.id);
                    setShowThemes(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold ${
                    theme === t.id
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "hover:bg-white/10"
                  }`}
                >
                  <span>{t.badge}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={onToggleSound}
          className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10"
          title={soundEnabled ? "Mute sounds" : "Enable sounds"}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>

        <button
          onClick={onToggleChat}
          className="relative rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10"
          title="Chat & reactions"
        >
          <MessageCircle className="h-4 w-4" />
          {unreadChat && (
            <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--accent)]" />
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

interface ChatDrawerProps {
  messages: ChatMessage[];
  onClose: () => void;
  send: (msg: ClientMessage) => void;
}

export function ChatDrawer({ messages, onClose, send }: ChatDrawerProps) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    send({ type: "chat", text: clean });
    setText("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="glass-panel flex h-[72dvh] w-full flex-col rounded-t-3xl p-4 shadow-2xl sm:h-[520px] sm:max-w-sm sm:rounded-3xl">
        <div className="flex items-center justify-between pb-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Table Chat & Banter
          </h3>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Emoji & Sound Emotes */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-black/25 p-1.5">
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
              className="flex shrink-0 flex-col items-center rounded-xl bg-white/8 px-2 py-1 transition hover:bg-white/15 active:scale-110"
              title={emote.name}
            >
              <span className="text-lg leading-none">{emote.emoji}</span>
              <span className="mt-0.5 text-[9px] font-bold text-[#D8C9EA]">
                {emote.name}
              </span>
            </button>
          ))}
        </div>

        {/* Preset Banter */}
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {PRESET_BANTER.map((phrase) => (
            <button
              key={phrase}
              onClick={() => send({ type: "chat", text: phrase })}
              className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium active:scale-95"
            >
              {phrase}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-1 text-sm">
          {messages.length === 0 && (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              No messages yet. Drop a reaction or say hi!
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
              <span>{m.text}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form onSubmit={submit} className="mt-2 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={240}
            placeholder="Message room..."
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent)] px-3.5 py-2 text-[var(--accent-fg)] active:scale-95"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
