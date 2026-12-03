import { memo, useRef } from "react";
import { ChevronLeft, ChevronRight, Zap } from "lucide-react";
import type { UnoCard, UnoColor, UnoPublicState } from "@shared/games/uno/types";
import { UnoCard3D } from "./UnoCard3D";

interface UnoPlayerHandProps {
  state: UnoPublicState;
  isMyTurn: boolean;
  highContrast: boolean;
  selectedCardId: string | null;
  canPlayCard: (card: UnoCard) => boolean;
  canJumpInCard: (card: UnoCard) => boolean;
  onCardTap: (card: UnoCard) => void;
  onSlidePlay?: (card: UnoCard) => void;
}

const COLOR_BADGES: { color: UnoColor; label: string; hex: string }[] = [
  { color: "red", label: "Red", hex: "#FF304D" },
  { color: "blue", label: "Blue", hex: "#1687FF" },
  { color: "green", label: "Green", hex: "#12C879" },
  { color: "yellow", label: "Yellow", hex: "#FFD43B" }
];

export const UnoPlayerHand = memo(function UnoPlayerHand({
  state,
  isMyTurn,
  highContrast,
  selectedCardId,
  canPlayCard,
  canJumpInCard,
  onCardTap,
  onSlidePlay
}: UnoPlayerHandProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    cardId: string;
    startX: number;
    startY: number;
    offsetY: number;
    horizontalSwipe: boolean;
    el: HTMLDivElement;
  } | null>(null);

  if (state.myHand.length === 0) {
    return (
      <div className="py-4 text-center text-xs font-semibold text-[#D8C9EA]">
        Spectating table
      </div>
    );
  }

  const colorCounts: Record<UnoColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
  let wildCount = 0;
  for (const c of state.myHand) {
    if (c.color === "wild") wildCount++;
    else colorCounts[c.color]++;
  }

  const slideRail = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 150, behavior: "smooth" });
  };

  const resetDragEl = (el: HTMLDivElement) => {
    el.style.transition = "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)";
    el.style.transform = "";
  };

  return (
    <div className="min-w-0 flex-1">
      {/* Compact Color Inventory + Slide Prompt */}
      <div className="mb-0.5 flex flex-wrap items-center justify-between gap-1.5 px-2 text-[10px] font-bold text-[#D8C9EA]">
        <div className="flex items-center gap-1">
          {COLOR_BADGES.map(({ color, label, hex }) => {
            const count = colorCounts[color];
            const isActive = state.activeColor === color;
            return (
              <span
                key={color}
                style={{
                  borderColor: isActive ? "#FFFFFF" : `${hex}66`,
                  boxShadow: isActive ? `0 0 10px ${hex}` : undefined
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 transition-colors ${
                  isActive ? "bg-white/15 text-white" : "bg-black/35 opacity-80"
                }`}
                title={`${label}: ${count} card${count === 1 ? "" : "s"}`}
              >
                <span
                  style={{ backgroundColor: hex }}
                  className="h-2 w-2 rounded-full border border-white/70"
                />
                <span>{count}</span>
              </span>
            );
          })}
          {wildCount > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full border border-[#BD83FF]/50 bg-black/35 px-1.5 py-0.5 text-[10px]">
              🌈 {wildCount}
            </span>
          )}
        </div>

        <span className={selectedCardId ? "text-[#FFD43B]" : isMyTurn ? "text-[#19E58B]" : "opacity-75"}>
          {selectedCardId
            ? "Tap again or slide up!"
            : isMyTurn
              ? "Tap or slide card up"
              : `Hand (${state.myHand.length})`}
        </span>
      </div>

      {/* Horizontal Uniform Slideable Hand Tray */}
      <div className="relative flex items-center">
        {state.myHand.length > 5 && (
          <button
            type="button"
            onClick={() => slideRail(-1)}
            aria-label="Slide cards left"
            className="z-20 mr-0.5 flex h-8 w-6 shrink-0 items-center justify-center rounded-full bg-black/65 text-white/90 hover:bg-black/80 active:scale-90"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div
          ref={railRef}
          className="no-scrollbar flex-1 snap-x overflow-x-auto overscroll-x-contain scroll-smooth touch-pan-x px-3 pb-1 pt-5"
        >
          <div className="flex w-max min-w-full items-end justify-center gap-2">
            {state.myHand.map((card) => {
              const jumpIn = canJumpInCard(card);
              const playable = (isMyTurn && canPlayCard(card)) || jumpIn;
              const matchesTable =
                card.color === state.activeColor ||
                card.value === state.topCard.value ||
                card.color === "wild";

              return (
                <div
                  key={card.id}
                  style={{ willChange: playable ? "transform" : undefined }}
                  onPointerDown={
                    playable
                      ? (e) => {
                          dragRef.current = {
                            cardId: card.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            offsetY: 0,
                            horizontalSwipe: false,
                            el: e.currentTarget
                          };
                          e.currentTarget.style.transition = "none";
                        }
                      : undefined
                  }
                  onPointerMove={
                    playable
                      ? (e) => {
                          const d = dragRef.current;
                          if (!d || d.cardId !== card.id || d.horizontalSwipe) return;
                          const dx = Math.abs(e.clientX - d.startX);
                          const dy = e.clientY - d.startY;
                          if (dx > 10 && dx > Math.abs(dy)) {
                            d.horizontalSwipe = true;
                            d.offsetY = 0;
                            resetDragEl(d.el);
                            return;
                          }
                          d.offsetY = dy;
                          const liftY = Math.max(-52, Math.min(6, dy));
                          d.el.style.transform =
                            liftY !== 0 ? `translate3d(0, ${liftY}px, 0)` : "";
                        }
                      : undefined
                  }
                  onPointerUp={() => {
                    const d = dragRef.current;
                    dragRef.current = null;
                    if (!d) return;
                    resetDragEl(d.el);
                    if (!d.horizontalSwipe && d.offsetY <= -32 && playable) {
                      if (onSlidePlay) {
                        onSlidePlay(card);
                      } else {
                        onCardTap(card);
                      }
                    }
                  }}
                  onPointerCancel={() => {
                    const d = dragRef.current;
                    dragRef.current = null;
                    if (d) resetDragEl(d.el);
                  }}
                  className="relative shrink-0 snap-center touch-pan-x"
                >
                  <UnoCard3D
                    card={card}
                    size="md"
                    highContrast={highContrast}
                    playable={playable}
                    matchesTable={matchesTable}
                    selected={selectedCardId === card.id}
                    disabled={!playable}
                    onClick={() => onCardTap(card)}
                  />
                  {jumpIn && (
                    <span className="pointer-events-none absolute -top-3 right-0 flex items-center gap-0.5 rounded-full bg-[#FFD43B] px-1.5 py-0.5 text-[9px] font-black text-[#170B2B] shadow">
                      <Zap className="h-2.5 w-2.5" /> JUMP
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {state.myHand.length > 5 && (
          <button
            type="button"
            onClick={() => slideRail(1)}
            aria-label="Slide cards right"
            className="z-20 ml-0.5 flex h-8 w-6 shrink-0 items-center justify-center rounded-full bg-black/65 text-white/90 hover:bg-black/80 active:scale-90"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
});
