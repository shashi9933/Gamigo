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
    <div className="relative z-10 flex flex-col items-center justify-center px-3 py-1">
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
        className="poker-oval-table relative flex min-h-[168px] w-[92%] max-w-[380px] flex-col items-center justify-center gap-2 rounded-[84px] px-4 py-3 transition-[background,border-color,box-shadow] duration-300 sm:min-h-[188px]"
      >
        {/* Pot & Side Pots */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span className="rounded-full border border-[#FFD43B]/45 bg-[#170B2B]/85 px-3 py-0.5 font-mono text-xs font-black text-[#FFD43B] shadow">
            POT: ${state.potTotal}
          </span>
          {state.sidePots.length > 1 &&
            state.sidePots.map((sp, i) => (
              <span
                key={i}
                className="rounded-full bg-black/45 px-2 py-0.5 font-mono text-[10px] font-bold text-[#D8C9EA]"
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
    </div>
  );
}
