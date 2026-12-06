import { memo, useEffect, useRef, useState } from "react";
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

function getOverlapMarginPx(count: number): number {
  if (count <= 4) return 6;
  if (count === 5) return -10;
  if (count === 6) return -18;
  if (count === 7) return -24;
  if (count === 8) return -29;
  if (count === 9) return -33;
  if (count === 10) return -37;
  if (count === 11) return -40;
  if (count === 12) return -43;
  return -36;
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
  const prevHandIdsRef = useRef<Set<string>>(new Set());
  const [enteringCardOrder, setEnteringCardOrder] = useState<Map<string, number>>(
    () => new Map()
  );

  useEffect(() => {
    const prev = prevHandIdsRef.current;
    const currentIds = new Set(state.myHand.map((c) => c.id));
    const addedOrder = new Map<string, number>();
    let orderIdx = 0;
    for (const c of state.myHand) {
      if (!prev.has(c.id)) {
        addedOrder.set(c.id, orderIdx++);
      }
    }
    prevHandIdsRef.current = currentIds;
    if (addedOrder.size === 0) return;

    setEnteringCardOrder(addedOrder);
    const id = window.setTimeout(() => {
      setEnteringCardOrder(new Map());
    }, 950);
    return () => window.clearTimeout(id);
  }, [state.myHand]);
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
    el.style.transition = "transform 260ms cubic-bezier(0.16, 1, 0.3, 1)";
    el.style.transform = el.dataset.restTransform ?? "";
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

      {/* Fanned Overlapping Card Hand (All <= 12 cards visible at once, slide only for 13+) */}
      {(() => {
        const count = state.myHand.length;
        const showScrollArrows = count > 12;
        const overlapPx = getOverlapMarginPx(count);
        return (
          <div className="relative flex items-center">
            {showScrollArrows && (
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
              className={`no-scrollbar flex-1 pb-1.5 pt-6 ${
                showScrollArrows
                  ? "snap-x overflow-x-auto overscroll-x-contain scroll-smooth touch-pan-x px-3"
                  : "overflow-visible px-1"
              }`}
            >
              <div
                className={`flex items-end justify-center ${
                  showScrollArrows ? "w-max min-w-full" : "w-full"
                }`}
              >
                {state.myHand.map((card, idx) => {
                  const jumpIn = canJumpInCard(card);
                  const playable = (isMyTurn && canPlayCard(card)) || jumpIn;
                  const isSelected = selectedCardId === card.id;
                  const matchesTable =
                    card.color === state.activeColor ||
                    card.value === state.topCard.value ||
                    card.color === "wild";
                  const spreadDeg = count <= 12 ? (idx - (count - 1) / 2) * (count <= 6 ? 1.8 : 1.05) : 0;
                  const arcLiftY = count <= 12 ? Math.abs(idx - (count - 1) / 2) * 1.1 : 0;
                  const restTransform = isSelected
                    ? "translateY(-6px)"
                    : `translateY(${arcLiftY}px) rotate(${spreadDeg}deg)`;

                  return (
                    <div
                      key={card.id}
                      data-rest-transform={restTransform}
                      style={{
                        marginLeft: idx === 0 ? 0 : `${overlapPx}px`,
                        zIndex: isSelected ? 50 : playable ? 25 + idx : idx + 1,
                        transform: restTransform,
                        willChange: playable ? "transform" : undefined
                      }}
                      onPointerDown={
                        playable
                          ? (e) => {
                              e.currentTarget.dataset.restTransform = restTransform;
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
                              const rawDx = e.clientX - d.startX;
                              const dx = Math.abs(rawDx);
                              const dy = e.clientY - d.startY;
                              if (showScrollArrows && dx > 10 && dx > Math.abs(dy)) {
                                d.horizontalSwipe = true;
                                d.offsetY = 0;
                                resetDragEl(d.el);
                                return;
                              }
                              if (dy < -10 && Math.abs(dy) > dx && !e.currentTarget.hasPointerCapture(e.pointerId)) {
                                try {
                                  e.currentTarget.setPointerCapture(e.pointerId);
                                } catch {
                                  // Ignore unsupported capture environments
                                }
                              }
                              d.offsetY = dy;
                              const liftY = Math.max(-56, Math.min(6, dy));
                              const shiftX = Math.max(-22, Math.min(22, rawDx * 0.28));
                              const scale = liftY < -6 ? 1.06 : 1;
                              d.el.style.transform =
                                liftY !== 0
                                  ? `translate3d(${shiftX.toFixed(1)}px, ${liftY}px, 0) scale(${scale})`
                                  : restTransform;
                            }
                          : undefined
                      }
                      onPointerUp={(e) => {
                        const d = dragRef.current;
                        dragRef.current = null;
                        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                          try {
                            e.currentTarget.releasePointerCapture(e.pointerId);
                          } catch {
                            // ignore
                          }
                        }
                        if (!d) return;
                        resetDragEl(d.el);
                        if (!d.horizontalSwipe && d.offsetY <= -30 && playable) {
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
                      className={`gm-card-fan-btn relative shrink-0 hover:z-50 ${
                        showScrollArrows ? "snap-center touch-pan-x" : "touch-none"
                      }`}
                    >
                      <UnoCard3D
                        card={card}
                        size="md"
                        highContrast={highContrast}
                        playable={playable}
                        matchesTable={matchesTable}
                        selected={isSelected}
                        disabled={!playable}
                        dealFlip={enteringCardOrder.has(card.id)}
                        dealDelayMs={(enteringCardOrder.get(card.id) ?? 0) * 65}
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

            {showScrollArrows && (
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
        );
      })()}
    </div>
  );
});
