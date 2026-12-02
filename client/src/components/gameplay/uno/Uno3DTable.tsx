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
  onDrawCard: () => void;
}

const ACTIVE_COLOR_RING: Record<UnoColor, string> = {
  red: "#FF304D",
  blue: "#1687FF",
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
      rx: 41,
      ry: 37,
      cx: 50,
      cy: 57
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
          top: "57%",
          transform: "translate(-50%, -50%)",
          ...(boardTheme
            ? {
                background: boardTheme.tableFeltBg,
                border: `4px solid ${boardTheme.tableRimBorder}`,
                boxShadow: boardTheme.tableRimShadow
              }
            : {})
        } as React.CSSProperties
      }
      className="uno-wooden-table absolute z-10 flex h-[54%] w-[62%] max-w-[350px] items-center justify-center rounded-[999px] transition-[background,border-color,box-shadow] duration-300 sm:h-[58%] sm:w-[66%]"
    >
      {/* Animated Glowing Direction Elliptical Ring */}
      <svg
        viewBox="0 0 260 150"
        className={`pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] opacity-75 ${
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

      {/* Active Color Pill */}
      <div
        style={{ backgroundColor: ringColor }}
        className="absolute -top-3 z-20 flex items-center gap-1.5 rounded-full border-2 border-white px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-lg"
      >
        <span>{state.activeColor}</span>
        <span>{state.direction === 1 ? "↻" : "↺"}</span>
      </div>

      {/* Pending Draw Stack Badge */}
      {state.pendingDrawCount > 0 && (
        <div className="absolute -bottom-3 z-20 rounded-full bg-[#FF304D] px-3 py-0.5 text-xs font-black text-white shadow-lg ring-2 ring-white animate-bounce">
          +{state.pendingDrawCount} STACK
        </div>
      )}

      {/* Draw Deck + Visibly Stacked Center Discard Pile */}
      <div className="relative z-10 flex items-center gap-4 sm:gap-6">
        <div className="relative">
          {/* Visible stacked card thickness underneath deck */}
          <span className="pointer-events-none absolute left-1 top-1 h-20 w-14 rounded-2xl border border-white/40 bg-[#1B1722] sm:h-24 sm:w-16" />
          <button
            type="button"
            disabled={!canDraw}
            onClick={onDrawCard}
            className="uno-card-3d relative flex h-20 w-14 flex-col items-center justify-center rounded-2xl border-[3px] border-white bg-[#24202B] text-white transition active:scale-95 disabled:opacity-65 sm:h-24 sm:w-16"
            aria-label="Draw card"
          >
            <div className="flex h-10 w-8 -rotate-12 items-center justify-center rounded-full bg-[#FF304D] sm:h-12 sm:w-10">
              <span className="rotate-12 font-display text-[10px] font-black text-[#FFD43B] sm:text-xs">
                UNO
              </span>
            </div>
            <span className="mt-1 rounded-full bg-black/55 px-1.5 text-[9px] font-extrabold">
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
                  "--draw-to-x": `${drawAnim.toX}px`,
                  "--draw-to-y": `${drawAnim.toY}px`
                } as React.CSSProperties
              }
              className="animate-uno-card-draw pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-2xl border-2 border-white bg-[#24202B] shadow-xl"
            >
              <div className="h-8 w-6 -rotate-12 rounded-full bg-[#FF304D]" />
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
                className="pointer-events-none absolute inset-0 opacity-95"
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
    </div>
  );
}
