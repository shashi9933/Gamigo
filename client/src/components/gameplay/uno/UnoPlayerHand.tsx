import { useRef, useState } from "react";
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

export function UnoPlayerHand({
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
  const [dragState, setDragState] = useState<{
    cardId: string;
    startY: number;
    offsetY: number;
  } | null>(null);

  if (state.myHand.length === 0) {
    return (
      <div className="py-5 text-center text-xs font-semibold text-[#D8C9EA]">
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

  return (
    <div className="px-2">
      {/* Always visible Hand Color Inventory + Active Table Colour */}
      <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 px-1.5 text-[10.5px] font-bold text-[#D8C9EA]">
        <div className="flex items-center gap-1">
          {COLOR_BADGES.map(({ color, label, hex }) => {
            const count = colorCounts[color];
            const isActive = state.activeColor === color;
            return (
              <span
                key={color}
                style={{
                  borderColor: isActive ? "#FFFFFF" : `${hex}66`,
                  boxShadow: isActive ? `0 0 12px ${hex}` : undefined
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 transition-all ${
                  isActive ? "bg-white/15 scale-105 text-white" : "bg-black/35 opacity-80"
                }`}
                title={`${label}: ${count} card${count === 1 ? "" : "s"}`}
              >
                <span
                  style={{ backgroundColor: hex }}
                  className="h-2.5 w-2.5 rounded-full border border-white/70"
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

        <div className="flex items-center gap-1">
          {selectedCardId ? (
            <span className="text-[#FFD43B]">Tap again or slide up!</span>
          ) : isMyTurn ? (
            <span className="text-[#19E58B]">Tap or slide card up</span>
          ) : (
            <span className="text-[#D8C9EA]/80">Hand ({state.myHand.length})</span>
          )}
        </div>
      </div>

      {/* Horizontal Slideable Card Rack */}
      <div className="relative flex items-center">
        {state.myHand.length > 5 && (
          <button
            type="button"
            onClick={() => slideRail(-1)}
            aria-label="Slide cards left"
            className="z-20 mr-0.5 flex h-9 w-6 shrink-0 items-center justify-center rounded-full bg-black/45 text-white/85 backdrop-blur hover:bg-black/70 active:scale-90"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div
          ref={railRef}
          className="no-scrollbar flex flex-1 snap-x items-end gap-1.5 overflow-x-auto scroll-smooth px-2 pb-2 pt-7"
        >
          {state.myHand.map((card) => {
            const jumpIn = canJumpInCard(card);
            const playable = (isMyTurn && canPlayCard(card)) || jumpIn;
            const matchesTable =
              card.color === state.activeColor ||
              card.value === state.topCard.value ||
              card.color === "wild";
            const isDragging = dragState?.cardId === card.id;
            const liftY = isDragging ? Math.max(-56, Math.min(6, dragState.offsetY)) : 0;

            return (
              <div
                key={card.id}
                style={{
                  transform: liftY !== 0 ? `translate3d(0, ${liftY}px, 0)` : undefined,
                  transition: isDragging ? "none" : "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)"
                }}
                onPointerDown={
                  playable
                    ? (e) => {
                        setDragState({ cardId: card.id, startY: e.clientY, offsetY: 0 });
                      }
                    : undefined
                }
                onPointerMove={
                  playable && isDragging
                    ? (e) => {
                        setDragState((prev) =>
                          prev && prev.cardId === card.id
                            ? { ...prev, offsetY: e.clientY - prev.startY }
                            : prev
                        );
                      }
                    : undefined
                }
                onPointerUp={() => {
                  if (isDragging && dragState.offsetY <= -34 && playable) {
                    setDragState(null);
                    if (onSlidePlay) {
                      onSlidePlay(card);
                    } else {
                      onCardTap(card);
                    }
                    return;
                  }
                  setDragState(null);
                }}
                onPointerCancel={() => setDragState(null)}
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

        {state.myHand.length > 5 && (
          <button
            type="button"
            onClick={() => slideRail(1)}
            aria-label="Slide cards right"
            className="z-20 ml-0.5 flex h-9 w-6 shrink-0 items-center justify-center rounded-full bg-black/45 text-white/85 backdrop-blur hover:bg-black/70 active:scale-90"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
