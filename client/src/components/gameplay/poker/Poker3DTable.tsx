import type { PokerPublicState } from "@shared/games/poker/types";
import type { BoardThemeSpec } from "../../../utils/boardThemes";
import { PokerChipStack } from "./PokerChipStack";
import { PokerCommunityCards } from "./PokerCommunityCards";

interface Poker3DTableProps {
  state: PokerPublicState;
  highlightSet: Set<string>;
  boardTheme?: BoardThemeSpec;
}

export function Poker3DTable({ state, highlightSet, boardTheme }: Poker3DTableProps) {
  return (
    <div
      style={{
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
      }}
      className="poker-oval-table absolute z-10 flex h-[56%] w-[64%] max-w-[365px] flex-col items-center justify-center gap-1.5 rounded-[999px] px-3 py-2 transition-[background,border-color,box-shadow] duration-300 sm:h-[58%] sm:w-[68%]"
    >
      {/* Pot & Side Pots */}
      <div className="flex flex-wrap items-center justify-center gap-1">
        <span className="rounded-full border border-[#FFD43B]/45 bg-[#170B2B]/85 px-2.5 py-0.5 font-mono text-[11px] font-black text-[#FFD43B] shadow">
          POT: ${state.potTotal}
        </span>
        {state.sidePots.length > 1 &&
          state.sidePots.map((sp, i) => (
            <span
              key={i}
              className="rounded-full bg-black/45 px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#D8C9EA]"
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

      {/* 3D Chip Stack */}
      <PokerChipStack potTotal={state.potTotal} />
    </div>
  );
}
