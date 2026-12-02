import { PokerCard } from "./PokerCard";

interface PokerCommunityCardsProps {
  communityCards: string[];
  secondBoardCards: string[];
  rabbitCards: string[];
  highlightSet: Set<string>;
}

export function PokerCommunityCards({
  communityCards,
  secondBoardCards,
  rabbitCards,
  highlightSet
}: PokerCommunityCardsProps) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center justify-center gap-1">
        {/* Stacked Dealer Deck beside the Board */}
        <div className="relative mr-1 hidden h-13 w-9 shrink-0 sm:block" aria-hidden="true">
          <span className="absolute left-0.5 top-0.5 h-full w-full rounded-lg border border-white/30 bg-[#1B0B32]" />
          <div className="relative flex h-full w-full items-center justify-center rounded-lg border border-[#BD83FF]/70 bg-gradient-to-br from-[#421B70] to-[#170B2B] shadow-md">
            <span className="text-[10px] font-black text-[#FFD43B]">♠</span>
          </div>
        </div>

        {Array.from({ length: 5 }).map((_, idx) => {
          const card = communityCards[idx] ?? null;
          const rabbitCard = !card
            ? rabbitCards[idx - communityCards.length] ?? null
            : null;
          const dealDelayMs = idx < 3 ? idx * 95 : 0;

          if (card) {
            return (
              <PokerCard
                key={`c_${idx}_${card}`}
                card={card}
                size="sm"
                highlighted={highlightSet.has(card)}
                dealDelayMs={dealDelayMs}
              />
            );
          }
          if (rabbitCard) {
            return (
              <PokerCard
                key={`r_${idx}_${rabbitCard}`}
                card={rabbitCard}
                size="sm"
                rabbit
                dealDelayMs={dealDelayMs}
              />
            );
          }
          return (
            <div
              key={`slot_${idx}`}
              className="h-13 w-9.5 rounded-lg border border-dashed border-[#BD83FF]/30 bg-black/20"
            />
          );
        })}
      </div>

      {secondBoardCards.length > 0 && (
        <div className="flex items-center gap-1">
          <span className="text-[9px] font-black uppercase text-[#FFD43B]">
            Run 2
          </span>
          {secondBoardCards.map((c, idx) => (
            <PokerCard
              key={`r2_${idx}_${c}`}
              card={c}
              size="xs"
              highlighted={highlightSet.has(c)}
              dealDelayMs={idx * 75}
            />
          ))}
        </div>
      )}
    </div>
  );
}
