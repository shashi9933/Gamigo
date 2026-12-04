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
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center justify-center gap-1 sm:gap-1.5">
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
                flipDeal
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
                flipDeal
                dealDelayMs={dealDelayMs}
              />
            );
          }
          return (
            <div
              key={`slot_${idx}`}
              className="h-11 w-8 rounded-md border border-dashed border-[#BD83FF]/35 bg-black/20 sm:h-13 sm:w-9.5 sm:rounded-lg"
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
              flipDeal
              dealDelayMs={idx * 75}
            />
          ))}
        </div>
      )}
    </div>
  );
}
