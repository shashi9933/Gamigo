import type { CSSProperties } from "react";
import type { PokerPublicState } from "@shared/games/poker/types";
import type { BoardThemeSpec } from "../../../utils/boardThemes";
import { computeOvalSeats } from "../shared/ovalTableLayout";
import { PokerChipStack } from "./PokerChipStack";
import { PokerCommunityCards } from "./PokerCommunityCards";

interface Poker3DTableProps {
  state: PokerPublicState;
  viewerId: string;
  highlightSet: Set<string>;
  boardTheme?: BoardThemeSpec;
  tableTagline?: string;
}

export function Poker3DTable({
  state,
  viewerId,
  highlightSet,
  boardTheme,
  tableTagline
}: Poker3DTableProps) {
  const topWinnerId = state.showdownWinners[0]?.playerIds[0] ?? null;
  const isShowdownWin =
    (state.phase === "hand_over" || state.phase === "match_over") &&
    Boolean(topWinnerId);

  let chipTx = 0;
  let chipTy = -86;
  if (isShowdownWin && topWinnerId) {
    if (topWinnerId === viewerId) {
      chipTx = 0;
      chipTy = 128;
    } else {
      const seats = computeOvalSeats(state.playerOrder, viewerId, {
        rx: 43,
        ry: 37,
        cx: 50,
        cy: 56
      });
      const seat = seats.find((s) => s.playerId === topWinnerId);
      if (seat) {
        chipTx = Math.round((seat.xPct - 50) * 3.6);
        chipTy = Math.round((seat.yPct - 52) * 2.2);
      }
    }
  }
  return (
    <div
      style={{
        left: "50%",
        top: "56%",
        transform: "translate(-50%, -50%)",
        ...(boardTheme
          ? {
              background: boardTheme.tableFeltBg,
              border: `4px solid ${boardTheme.tableRimBorder}`,
              boxShadow: boardTheme.tableRimShadow
            }
          : {})
      }}
      className="poker-oval-table absolute z-10 flex h-[50%] min-h-[132px] max-h-[210px] w-[clamp(210px,74vw,540px)] flex-col items-center justify-center gap-1 rounded-[999px] px-3 py-1.5 transition-[background,border-color,box-shadow] duration-300 sm:w-[58%] sm:px-4 sm:py-2"
    >
      {/* Pot & Side Pots */}
      <div className="flex flex-wrap items-center justify-center gap-1">
        <span className="rounded-full border border-[#FFD43B]/45 bg-[#170B2B]/85 px-2 py-0.5 font-mono text-[10px] font-black text-[#FFD43B] shadow">
          POT: ${state.potTotal}
        </span>
        {state.sidePots.length > 1 &&
          state.sidePots.map((sp, i) => (
            <span
              key={i}
              className="rounded-full bg-black/45 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D8C9EA]"
            >
              {i === 0 ? "Main" : `Side ${i}`}: ${sp.amount}
            </span>
          ))}
      </div>

      {/* Community Board */}
      <PokerCommunityCards
        communityCards={state.communityCards}
        secondBoardCards={state.secondBoardCards}
        rabbitCards={state.rabbitCards}
        highlightSet={highlightSet}
      />

      {/* 3D Chip Stack + Pot-to-Winner Slide Animation */}
      <div className="relative flex items-center justify-center pt-0.5">
        <PokerChipStack potTotal={state.potTotal} />
        {isShowdownWin &&
          [0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              style={
                {
                  "--chip-tx": `${chipTx}px`,
                  "--chip-ty": `${chipTy}px`,
                  animationDelay: `${idx * 110}ms`
                } as CSSProperties
              }
              className="poker-chip-disc animate-poker-pot-chip pointer-events-none absolute flex h-4 w-4 items-center justify-center rounded-full border border-dashed border-[#FFF3B0] bg-[#FFD43B] text-[8px] font-black text-[#4B2300]"
            >
              $
            </span>
          ))}
      </div>

      {tableTagline && (
        <div className="pointer-events-none absolute top-full z-20 mt-1.5 whitespace-nowrap rounded-full border border-white/20 bg-[#170B2B]/90 px-2.5 py-0.5 text-[9.5px] font-bold uppercase text-[#D8C9EA] shadow-md backdrop-blur-sm">
          {tableTagline}
        </div>
      )}
    </div>
  );
}
