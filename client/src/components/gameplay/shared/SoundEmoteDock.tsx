import { useState } from "react";
import { MessageCircle, Mic, MicOff, Sparkles, X } from "lucide-react";
import type { ClientMessage } from "@shared/protocol";
import type { VoiceChatController } from "../../../hooks/useVoiceChat";
import { SOUND_EMOTES, type SoundEmoteSpec } from "../../../utils/soundEmotes";
import { triggerHaptic } from "../../../utils/sound";
import type { BoardThemeId } from "../../../utils/boardThemes";
import { BoardThemePicker } from "./BoardThemePicker";

interface SoundEmoteDockProps {
  send: (msg: ClientMessage) => void;
  unreadChat?: boolean;
  onOpenChat?: () => void;
  voice?: VoiceChatController;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
}

export function SoundEmoteDock({
  send,
  unreadChat = false,
  onOpenChat,
  voice,
  boardThemeId,
  onChangeBoardTheme
}: SoundEmoteDockProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const quickEmotes = SOUND_EMOTES.filter((e) => e.quickBar);

  const fireEmote = (emote: SoundEmoteSpec) => {
    triggerHaptic(10);
    send({
      type: "reaction",
      emoji: emote.emoji,
      soundId: emote.id,
      label: emote.callout
    });
    setDrawerOpen(false);
  };

  return (
    <div className="relative flex items-center gap-1.5 rounded-full border border-white/25 bg-[#1C0B38]/82 px-2 py-1 shadow-lg backdrop-blur-md">
      {quickEmotes.map((emote) => (
        <button
          key={emote.id}
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            fireEmote(emote);
          }}
          className="flex h-8 w-8 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-white/10 text-base transition hover:bg-white/20 active:scale-90"
          title={`${emote.name} (${emote.callout})`}
          aria-label={emote.name}
        >
          {emote.emoji}
        </button>
      ))}

      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          triggerHaptic(10);
          setDrawerOpen((v) => !v);
        }}
        className={`inline-flex h-8 cursor-pointer touch-manipulation items-center gap-1 rounded-full border px-2.5 text-[11px] font-extrabold transition active:scale-95 ${
          drawerOpen
            ? "border-[#FFD43B] bg-[#FFD43B] text-[#170B2B]"
            : "border-white/20 bg-white/10 text-white hover:bg-white/15"
        }`}
        aria-label="Open sound emotes"
      >
        <Sparkles className="h-3.5 w-3.5 text-[#FFD43B]" />
        <span>Emotes</span>
      </button>

      {boardThemeId && onChangeBoardTheme && (
        <BoardThemePicker
          currentThemeId={boardThemeId}
          onSelectTheme={onChangeBoardTheme}
          compact
        />
      )}

      {voice && (
        <button
          type="button"
          disabled={voice.connecting}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerHaptic(10);
            if (voice.inVoice) {
              voice.toggleMute();
            } else {
              void voice.joinVoice();
            }
          }}
          className={`inline-flex h-8 cursor-pointer touch-manipulation items-center gap-1 rounded-full border px-2.5 text-[11px] font-extrabold transition active:scale-95 ${
            voice.inVoice
              ? voice.muted
                ? "border-[#FF304D]/60 bg-[#FF304D]/25 text-[#FFD5DD]"
                : "border-[#19E58B]/65 bg-[#19E58B]/20 text-[#86F9C3]"
              : "border-white/20 bg-white/10 text-white hover:bg-white/15"
          }`}
          title={
            voice.inVoice
              ? voice.muted
                ? "Unmute mic"
                : "Mute mic"
              : "Join live voice"
          }
          aria-label="Toggle voice mic"
        >
          {voice.inVoice && voice.muted ? (
            <MicOff className="h-3.5 w-3.5" />
          ) : (
            <Mic className="h-3.5 w-3.5 text-[#19E58B]" />
          )}
          <span className="hidden sm:inline">
            {voice.inVoice ? (voice.muted ? "Muted" : "Mic On") : "Voice"}
          </span>
        </button>
      )}

      {onOpenChat && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            triggerHaptic(10);
            onOpenChat();
          }}
          className="relative inline-flex h-8 cursor-pointer touch-manipulation items-center gap-1 rounded-full border border-[#BD83FF]/50 bg-gradient-to-b from-[#6A28C7] to-[#44158A] px-3 text-[11px] font-extrabold text-white shadow active:scale-95"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>Chat</span>
          {unreadChat && (
            <span className="h-2 w-2 rounded-full bg-[#FF304D]" />
          )}
        </button>
      )}

      {/* Expandable Sound Emotes Shelf */}
      {drawerOpen && (
        <>
          <div
            onPointerDown={() => setDrawerOpen(false)}
            className="fixed inset-0 z-40"
            aria-hidden="true"
          />
          <div className="fixed bottom-20 left-1/2 z-50 w-[min(94vw,370px)] -translate-x-1/2 rounded-[24px] border border-white/25 bg-[#1B0B36]/95 p-3 shadow-[0_18px_48px_rgba(0,0,0,0.78)] backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="font-display text-xs font-black uppercase tracking-wider text-[#FFD43B]">
                Live Sound Emotes
              </p>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setDrawerOpen(false);
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white"
                aria-label="Close emotes"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {SOUND_EMOTES.map((emote) => (
                <button
                  key={emote.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    fireEmote(emote);
                  }}
                  className="flex cursor-pointer touch-manipulation flex-col items-center justify-center gap-0.5 rounded-2xl border border-white/12 bg-white/8 px-2 py-2 text-center transition hover:border-[#FFD43B]/60 hover:bg-white/15 active:scale-95"
                >
                  <span className="text-xl leading-none">{emote.emoji}</span>
                  <span className="w-full truncate text-[10.5px] font-extrabold text-white">
                    {emote.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
