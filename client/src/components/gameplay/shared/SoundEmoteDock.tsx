import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { GripVertical, MessageCircle, X } from "lucide-react";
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
  floatingBottomRight?: boolean;
  bottomOffsetClass?: string;
}

export function SoundEmoteDock({
  send,
  unreadChat = false,
  onOpenChat,
  voice,
  boardThemeId,
  onChangeBoardTheme,
  canEditTheme = true,
  size = "compact",
  placement = "bottom",
  floatingBottomRight = true,
  bottomOffsetClass = "bottom-[max(0.55rem,env(safe-area-inset-bottom))]"
}: SoundEmoteDockProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    origX: number;
    origY: number;
    dragging: boolean;
  } | null>(null);

  useEffect(() => {
    const clampOnResize = () => {
      const maxLeft = Math.max(0, window.innerWidth - 130);
      const maxTop = Math.max(0, window.innerHeight - 90);
      setOffset((prev) => ({
        x: Math.max(-maxLeft, Math.min(0, prev.x)),
        y: Math.max(-maxTop, Math.min(0, prev.y))
      }));
    };
    window.addEventListener("resize", clampOnResize);
    return () => window.removeEventListener("resize", clampOnResize);
  }, []);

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

  const handleDragPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!floatingBottomRight) return;
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      dragging: false
    };
  };

  const handleDragPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const cur = dragStartRef.current;
    if (!cur) return;
    const dx = e.clientX - cur.pointerX;
    const dy = e.clientY - cur.pointerY;
    if (!cur.dragging && Math.hypot(dx, dy) >= 7) {
      cur.dragging = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (cur.dragging) {
      const maxLeft = Math.max(0, window.innerWidth - 130);
      const maxTop = Math.max(0, window.innerHeight - 90);
      setOffset({
        x: Math.max(-maxLeft, Math.min(8, cur.origX + dx)),
        y: Math.max(-maxTop, Math.min(6, cur.origY + dy))
      });
    }
  };

  const handleDragPointerUp = () => {
    dragStartRef.current = null;
  };

  const isMini = size === "mini";
  const inVoice = Boolean(voice?.inVoice);

  return (
    <>
      <div
        onPointerDown={handleDragPointerDown}
        onPointerMove={handleDragPointerMove}
        onPointerUp={handleDragPointerUp}
        onPointerCancel={handleDragPointerUp}
        style={
          floatingBottomRight
            ? {
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`
              }
            : undefined
        }
        className={
          floatingBottomRight
            ? `pointer-events-auto fixed ${bottomOffsetClass} right-2.5 z-[45] flex touch-none items-center gap-1 rounded-full border border-white/25 bg-[#1B0A36]/92 px-1 py-0.5 shadow-[0_8px_22px_rgba(0,0,0,0.62)] backdrop-blur-md`
            : "pointer-events-auto relative flex items-center gap-1 rounded-full border border-white/20 bg-[#1C0B38]/95 px-1 py-0.5 shadow-lg"
        }
      >
        {floatingBottomRight && (
          <span
            className="flex cursor-grab items-center pl-0.5 text-white/40 active:cursor-grabbing"
            title="Drag to reposition"
            aria-hidden="true"
          >
            <GripVertical className="h-3 w-3" />
          </span>
        )}

        <button
          type="button"
          onClick={() => {
            if (dragStartRef.current?.dragging) return;
            triggerHaptic(10);
            setDrawerOpen((v) => !v);
          }}
          className={`inline-flex h-6 cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-full border text-[11px] font-extrabold transition active:scale-95 ${
            isMini || floatingBottomRight ? "w-6 px-0" : "px-2"
          } ${
            drawerOpen
              ? "border-[#FFD43B] bg-[#FFD43B] text-[#170B2B]"
              : "border-white/15 bg-white/10 text-white hover:bg-white/15"
          }`}
          aria-label="Open sound emotes"
          title="Send Emote"
        >
          <span aria-hidden="true" className="text-xs leading-none">
            😊
          </span>
          {!isMini && !floatingBottomRight && (
            <span className="hidden text-[10px] sm:inline">Emote</span>
          )}
        </button>

        {onOpenChat && (
          <button
            type="button"
            onClick={() => {
              if (dragStartRef.current?.dragging) return;
              triggerHaptic(10);
              setDrawerOpen(false);
              onOpenChat();
            }}
            className={`relative inline-flex h-6 cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-full border text-[11px] font-extrabold transition active:scale-95 ${
              isMini || floatingBottomRight ? "w-6 px-0" : "px-2"
            } ${
              inVoice
                ? "border-emerald-400/55 bg-emerald-500/20 text-emerald-200"
                : "border-white/15 bg-white/10 text-white hover:bg-white/15"
            }`}
            aria-label="Open chat and voice"
            title="Chat & Voice"
          >
            <MessageCircle className="h-3 w-3 text-[#19E58B]" />
            {!isMini && !floatingBottomRight && (
              <span className="hidden text-[10px] sm:inline">Chat</span>
            )}
            {inVoice && (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            )}
            {unreadChat && (
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#FFD43B] ring-1 ring-[#1B0A36]" />
            )}
          </button>
        )}

        {boardThemeId && onChangeBoardTheme && !floatingBottomRight && (
          <BoardThemePicker
            currentThemeId={boardThemeId}
            onSelectTheme={onChangeBoardTheme}
            compact
            placement={placement}
            canEdit={canEditTheme}
          />
        )}
      </div>

      {/* Expandable Sound Emotes Shelf */}
      {drawerOpen && (
        <>
          <div
            onPointerDown={() => setDrawerOpen(false)}
            className="fixed inset-0 z-[55]"
            aria-hidden="true"
          />
          <div
            className={`fixed z-[60] w-[min(94vw,340px)] rounded-[24px] border border-white/25 bg-[#1B0B36]/98 p-3 shadow-[0_18px_48px_rgba(0,0,0,0.78)] ${
              placement === "top"
                ? "right-2 top-14 sm:right-3"
                : "bottom-16 right-3 sm:right-4"
            }`}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="font-display text-xs font-black uppercase tracking-wider text-[#FFD43B]">
                Live Sound Emotes
              </p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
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
                  onClick={() => fireEmote(emote)}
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
    </>
  );
}
