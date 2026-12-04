import { useEffect, useRef, useState } from "react";
import type { UnoColor, UnoPublicState } from "@shared/games/uno/types";
import type { BoardThemeSpec } from "../../../utils/boardThemes";
import { computeOvalSeats } from "../shared/ovalTableLayout";
import { UnoCard3D } from "./UnoCard3D";

interface Uno3DTableProps {
  state: UnoPublicState;
  viewerId: string;
  isMyTurn: boolean;
  highContrast: boolean;
  boardTheme?: BoardThemeSpec;
  statusBanner?: string | null;
  onDrawCard: () => void;
}

const ACTIVE_COLOR_RING: Record<UnoColor, string> = {
  red: "#FF304D",
  blue: "#2563EB",
  green: "#12C879",
  yellow: "#FFD43B"
};

const STACK_TILTS = [-12, 8, -5, 4];
const STACK_OFFSETS: [number, number][] = [
  [-5, 2],
  [4, -2],
  [-2, 1],
  [2, 0]
];

export function Uno3DTable({
  state,
  viewerId,
  isMyTurn,
  highContrast,
  boardTheme,
  statusBanner,
  onDrawCard
}: Uno3DTableProps) {
  const canDraw = isMyTurn && !state.pendingAction && state.phase === "playing";
  const ringColor = ACTIVE_COLOR_RING[state.activeColor];

  const prevTopIdRef = useRef<string>(state.topCard.id);
  const prevTurnIdRef = useRef<string | undefined>(
    state.playerOrder[state.currentTurnIndex]
  );
  const prevDrawCountRef = useRef<number>(state.drawPileCount);
  const [flyFrom, setFlyFrom] = useState<{ x: number; y: number; rot: number }>({
    x: 0,
    y: 80,
    rot: -8
  });
  const [drawAnim, setDrawAnim] = useState<{
    key: number;
    toX: number;
    toY: number;
  } | null>(null);

  useEffect(() => {
    const actingId = prevTurnIdRef.current;
    const seats = computeOvalSeats(state.playerOrder, viewerId, {
      rx: 45,
      ry: 42,
      cx: 50,
      cy: 53
    });
    const actingSeat = seats.find((s) => s.playerId === actingId);
    const vec = actingSeat
      ? { x: actingSeat.vectorX, y: actingSeat.vectorY, rot: actingSeat.vectorX > 0 ? 12 : -12 }
      : { x: 0, y: 95, rot: -8 };

    if (state.topCard.id !== prevTopIdRef.current) {
      setFlyFrom(vec);
      prevTopIdRef.current = state.topCard.id;
    }

    if (state.drawPileCount < prevDrawCountRef.current) {
      setDrawAnim({
        key: Date.now(),
        toX: vec.x,
        toY: vec.y
      });
      const id = window.setTimeout(() => setDrawAnim(null), 650);
      prevDrawCountRef.current = state.drawPileCount;
      prevTurnIdRef.current = state.playerOrder[state.currentTurnIndex];
      return () => window.clearTimeout(id);
    }

    prevDrawCountRef.current = state.drawPileCount;
    prevTurnIdRef.current = state.playerOrder[state.currentTurnIndex];
  }, [state.topCard.id, state.drawPileCount, state.currentTurnIndex, state.playerOrder, viewerId]);

  const stackCards =
    state.recentDiscards && state.recentDiscards.length > 0
      ? state.recentDiscards
      : [state.topCard];
  const underStack = stackCards.slice(0, -1).slice(-4);

  return (
    <div
      style={
        {
          left: "50%",
          top: "54%",
          background:
            boardTheme?.tableFeltBg ??
            "radial-gradient(ellipse at center, #25194d 0%, #150d30 100%)",
          "--uno-ring-color": ringColor,
          "--uno-ring-glow": `${ringColor}88`
        } as React.CSSProperties
      }
      className="uno-wooden-table absolute z-10 flex h-[52%] min-h-[120px] max-h-[370px] w-[56%] min-w-[186px] max-w-[680px] items-center justify-center rounded-[999px] transition-[background,box-shadow] duration-300 sm:w-[58%] landscape:w-[54%] lg:w-[60%]"
    >
      {/* Inner recessed 3D tabletop border track + center spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-[999px] border border-white/15 bg-[radial-gradient(circle_at_50%_42%,rgba(255,255,255,0.12),transparent_68%)] shadow-inner"
      />

      {/* Animated Glowing Direction Elliptical Ring */}
      <svg
        viewBox="0 0 260 150"
        className={`pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] opacity-85 ${
          state.direction === 1 ? "animate-uno-ring-cw" : "animate-uno-ring-ccw"
        }`}
      >
        <ellipse
          cx="130"
          cy="75"
          rx="116"
          ry="60"
          fill="none"
          stroke={ringColor}
          strokeWidth="3"
          strokeDasharray="24 18"
          strokeLinecap="round"
        />
      </svg>

      {/* Pending Draw Stack Badge */}
      {state.pendingDrawCount > 0 && (
        <div
          style={{ transform: "translateZ(26px) rotateX(-12deg)" }}
          className="absolute -top-4 z-20 rounded-full bg-[#FF304D] px-3 py-0.5 text-xs font-black text-white shadow-lg ring-2 ring-white animate-bounce"
        >
          +{state.pendingDrawCount} STACK
        </div>
      )}

      {/* Draw Deck + Visibly Stacked Center Discard Pile (3D Elevated off tabletop) */}
      <div
        style={{ transform: "translateZ(18px) rotateX(-12deg)" }}
        className="relative z-10 flex items-center gap-4 sm:gap-8"
      >
        <div className="relative">
          <button
            type="button"
            disabled={!canDraw}
            onClick={onDrawCard}
            style={{
              background: canDraw
                ? "linear-gradient(155deg, #3A3248 0%, #1F1829 56%, #0E0916 100%)"
                : "linear-gradient(155deg, #2B2436 0%, #191422 56%, #0C0912 100%)"
            }}
            className="uno-card-3d uno-deck-stack relative flex h-20 w-14 flex-col items-center justify-center overflow-hidden rounded-2xl border-[3px] border-white text-white transition active:scale-95 sm:h-24 sm:w-16"
            aria-label="Draw card"
          >
            <div
              aria-hidden="true"
              style={{
                background:
                  "linear-gradient(132deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0.12) 26%, rgba(255,255,255,0) 52%)"
              }}
              className="pointer-events-none absolute inset-0"
            />
            <div className="relative z-10 flex h-10 w-8 -rotate-12 items-center justify-center rounded-full border-2 border-white/80 bg-[#FF304D] shadow-inner sm:h-12 sm:w-10">
              <span className="rotate-12 font-display text-[10px] font-black text-[#FFD43B] sm:text-xs">
                UNO
              </span>
            </div>
            <span className="relative z-10 mt-1 rounded-full bg-black/65 px-1.5 text-[9px] font-extrabold text-white">
              {state.pendingDrawCount > 0
                ? `+${state.pendingDrawCount}`
                : `${state.drawPileCount}`}
            </span>
          </button>

          {drawAnim && (
            <div
              key={drawAnim.key}
              style={
                {
                  background:
                    "linear-gradient(155deg, #3A3248 0%, #1F1829 56%, #0E0916 100%)",
                  "--draw-to-x": `${drawAnim.toX}px`,
                  "--draw-to-y": `${drawAnim.toY}px`
                } as React.CSSProperties
              }
              className="uno-card-3d animate-uno-card-draw pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden rounded-2xl border-[2.5px] border-white shadow-xl"
            >
              <div
                aria-hidden="true"
                style={{
                  background:
                    "linear-gradient(132deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0) 50%)"
                }}
                className="pointer-events-none absolute inset-0"
              />
              <div className="relative z-10 h-8 w-6 -rotate-12 rounded-full border border-white/80 bg-[#FF304D]" />
            </div>
          )}
        </div>

        {/* Stacked Visible Discard Cards + Smooth Slow Incoming Top Card */}
        <div className="relative h-20 w-14 sm:h-24 sm:w-16">
          {underStack.map((card, i) => {
            const rot = STACK_TILTS[i % STACK_TILTS.length]!;
            const [ox, oy] = STACK_OFFSETS[i % STACK_OFFSETS.length]!;
            return (
              <div
                key={card.id}
                style={{
                  transform: `translate3d(${ox}px, ${oy}px, 0) rotate(${rot}deg)`,
                  zIndex: i + 1
                }}
                className="pointer-events-none absolute inset-0"
              >
                <UnoCard3D card={card} size="sm" highContrast={highContrast} />
              </div>
            );
          })}

          <div
            key={state.topCard.id}
            style={
              {
                "--card-from-x": `${flyFrom.x}px`,
                "--card-from-y": `${flyFrom.y}px`,
                "--card-from-rot": `${flyFrom.rot}deg`,
                zIndex: 12
              } as React.CSSProperties
            }
            className="animate-uno-card-throw absolute inset-0"
          >
            <UnoCard3D
              card={state.topCard}
              size="sm"
              highContrast={highContrast}
            />
          </div>
        </div>
      </div>

      {/* Status Event Pill pinned cleanly below oval rim */}
      {statusBanner && (
        <div className="pointer-events-none absolute top-full z-20 mt-1.5 whitespace-nowrap rounded-full border border-white/20 bg-[#170B2B]/95 px-3 py-0.5 text-[10px] font-bold text-[#D8C9EA] shadow-md">
          {statusBanner}
        </div>
      )}
    </div>
  );
}
