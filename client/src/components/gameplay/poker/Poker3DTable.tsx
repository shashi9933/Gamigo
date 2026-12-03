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
        rx: 45,
        ry: 42,
        cx: 50,
        cy: 53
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
      style={
        {
          left: "50%",
          top: "54%",
          ...(boardTheme
            ? {
                background: boardTheme.tableFeltBg,
                "--poker-rim-border": boardTheme.tableRimBorder
              }
            : {})
        } as CSSProperties
      }
      className="poker-oval-table absolute z-10 flex h-[52%] min-h-[124px] max-h-[380px] w-[58%] min-w-[214px] max-w-[700px] flex-col items-center justify-center gap-1 rounded-[999px] px-3 py-1.5 transition-[background,box-shadow] duration-300 sm:w-[60%] sm:px-5 sm:py-2.5 landscape:w-[56%] lg:w-[62%]"
    >
      {/* Inner recessed 3D casino race-track trim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2.5 rounded-[999px] border border-[#FFD43B]/25 bg-[radial-gradient(ellipse_at_50%_40%,rgba(255,255,255,0.1),transparent_70%)] shadow-inner sm:inset-3"
      />

      {/* Pot & Side Pots + Community Cards elevated above the 3D tilted felt */}
      <div
        style={{ transform: "translateZ(16px) rotateX(-12deg)" }}
        className="relative z-10 flex flex-col items-center justify-center gap-1 sm:gap-1.5"
      >
        <div className="flex flex-wrap items-center justify-center gap-1">
          <span className="rounded-full border border-[#FFD43B]/45 bg-[#170B2B]/90 px-2.5 py-0.5 font-mono text-[10px] font-black text-[#FFD43B] shadow sm:text-xs">
            POT: ${state.potTotal}
          </span>
          {state.sidePots.length > 1 &&
            state.sidePots.map((sp, i) => (
              <span
                key={i}
                className="rounded-full bg-black/50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D8C9EA]"
              >
                {i === 0 ? "Main" : `Side ${i}`}: ${sp.amount}
              </span>
            ))}
        </div>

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
      </div>

      {tableTagline && (
        <div className="pointer-events-none absolute top-full z-20 mt-2 whitespace-nowrap rounded-full border border-white/20 bg-[#170B2B]/95 px-2.5 py-0.5 text-[9.5px] font-bold uppercase text-[#D8C9EA] shadow-md">
          {tableTagline}
        </div>
      )}
    </div>
  );
}
