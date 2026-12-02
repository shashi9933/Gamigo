import type { UnoColor, UnoPublicState } from "@shared/games/uno/types";
import type { BoardThemeSpec } from "../../../utils/boardThemes";
import { UnoCard3D } from "./UnoCard3D";

interface Uno3DTableProps {
  state: UnoPublicState;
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

export function Uno3DTable({
  state,
  isMyTurn,
  highContrast,
  boardTheme,
  onDrawCard
}: Uno3DTableProps) {
  const canDraw = isMyTurn && !state.pendingAction && state.phase === "playing";
  const ringColor = ACTIVE_COLOR_RING[state.activeColor];

  return (
    <div className="relative z-10 flex flex-col items-center justify-center px-3 py-1">
      {/* 3D Circular / Oval Glassy Table */}
      <div
        style={
          boardTheme
            ? {
                background: boardTheme.tableFeltBg,
                border: `4px solid ${boardTheme.tableRimBorder}`,
                boxShadow: boardTheme.tableRimShadow
              }
            : undefined
        }
        className="uno-wooden-table relative flex h-44 w-[86%] max-w-[340px] items-center justify-center rounded-[50%] transition-[background,border-color,box-shadow] duration-300 sm:h-48 sm:max-w-[380px]"
      >
        {/* Animated Glowing Direction Arrows Ring */}
        <svg
          viewBox="0 0 220 140"
          className={`pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] opacity-75 ${
            state.direction === 1 ? "animate-uno-ring-cw" : "animate-uno-ring-ccw"
          }`}
        >
          <ellipse
            cx="110"
            cy="70"
            rx="96"
            ry="56"
            fill="none"
            stroke={ringColor}
            strokeWidth="3"
            strokeDasharray="24 18"
            strokeLinecap="round"
          />
        </svg>

        {/* Active Color Indicator Pill */}
        <div
          style={{ backgroundColor: ringColor }}
          className="absolute -top-3 flex items-center gap-1.5 rounded-full border-2 border-white px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-lg"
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

        {/* Draw Deck + Center Discard Pile */}
        <div className="relative z-10 flex items-center gap-4">
          <button
            type="button"
            disabled={!canDraw}
            onClick={onDrawCard}
            className="uno-card-3d relative flex h-24 w-16 flex-col items-center justify-center rounded-2xl border-[3px] border-white bg-[#24202B] text-white transition active:scale-95 disabled:opacity-60"
            aria-label="Draw card"
          >
            <div className="flex h-12 w-10 -rotate-12 items-center justify-center rounded-full bg-[#FF304D]">
              <span className="rotate-12 font-display text-xs font-black text-[#FFD43B]">
                UNO
              </span>
            </div>
            <span className="mt-1 rounded-full bg-black/50 px-1.5 text-[9px] font-extrabold">
              {state.pendingDrawCount > 0
                ? `+${state.pendingDrawCount}`
                : `${state.drawPileCount}`}
            </span>
          </button>

          <div key={state.topCard.id} className="animate-card-pop">
            <UnoCard3D
              card={state.topCard}
              size="md"
              highContrast={highContrast}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
