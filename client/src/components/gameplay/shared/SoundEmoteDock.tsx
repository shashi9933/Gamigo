import { useState } from "react";
import { X } from "lucide-react";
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
  canEditTheme?: boolean;
  size?: "compact" | "mini";
  placement?: "top" | "bottom";
}

export function SoundEmoteDock({
  send,
  boardThemeId,
  onChangeBoardTheme,
  canEditTheme = true,
  size = "compact",
  placement = "top"
}: SoundEmoteDockProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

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

  const isMini = size === "mini";

  return (
    <div className="pointer-events-auto relative flex items-center gap-1 rounded-full border border-white/20 bg-[#1C0B38]/95 px-1 py-0.5 shadow-lg">
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          triggerHaptic(10);
          setDrawerOpen((v) => !v);
        }}
        className={`inline-flex h-7 cursor-pointer touch-manipulation items-center gap-1 rounded-full border text-xs font-extrabold transition active:scale-95 ${
          isMini ? "px-2" : "px-2 sm:px-2.5"
        } ${
          drawerOpen
            ? "border-[#FFD43B] bg-[#FFD43B] text-[#170B2B]"
            : "border-white/15 bg-white/10 text-white hover:bg-white/15"
        }`}
        aria-label="Open sound emotes"
        title="Send Emote"
      >
        <span aria-hidden="true" className="text-sm leading-none">
          😊
        </span>
        {!isMini && (
          <span className="hidden text-[10.5px] min-[400px]:inline">Emotes</span>
        )}
      </button>

      {boardThemeId && onChangeBoardTheme && (
        <BoardThemePicker
          currentThemeId={boardThemeId}
          onSelectTheme={onChangeBoardTheme}
          compact
          placement={placement}
          canEdit={canEditTheme}
        />
      )}

      {/* Expandable Sound Emotes Shelf */}
      {drawerOpen && (
        <>
          <div
            onPointerDown={() => setDrawerOpen(false)}
            className="fixed inset-0 z-40"
            aria-hidden="true"
          />
          <div
            className={`fixed z-50 w-[min(94vw,360px)] rounded-[24px] border border-white/25 bg-[#1B0B36]/98 p-3 shadow-[0_18px_48px_rgba(0,0,0,0.78)] ${
              placement === "top"
                ? "right-2 top-[92px] sm:right-3"
                : "bottom-20 left-1/2 -translate-x-1/2"
            }`}
          >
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
