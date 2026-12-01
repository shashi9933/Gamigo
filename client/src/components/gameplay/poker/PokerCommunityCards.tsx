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
      <div className="flex items-center justify-center gap-1.5">
        {Array.from({ length: 5 }).map((_, idx) => {
          const card = communityCards[idx] ?? null;
          const rabbitCard = !card
            ? rabbitCards[idx - communityCards.length] ?? null
            : null;
          if (card) {
            return (
              <PokerCard
                key={`c_${idx}`}
                card={card}
                size="md"
                highlighted={highlightSet.has(card)}
              />
            );
          }
          if (rabbitCard) {
            return <PokerCard key={`r_${idx}`} card={rabbitCard} size="md" rabbit />;
          }
          return (
            <div
              key={`slot_${idx}`}
              className="h-15 w-11 rounded-xl border border-dashed border-[#BD83FF]/30 bg-black/20"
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
              key={`r2_${idx}`}
              card={c}
              size="sm"
              highlighted={highlightSet.has(c)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
