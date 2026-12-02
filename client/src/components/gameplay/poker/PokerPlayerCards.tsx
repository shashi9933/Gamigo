import { PokerCard } from "./PokerCard";

interface PokerPlayerCardsProps {
  holeCards: string[] | null;
  highlightSet: Set<string>;
}

export function PokerPlayerCards({
  holeCards,
  highlightSet
}: PokerPlayerCardsProps) {
  if (!holeCards || holeCards.length === 0) return null;

  const isOmaha = holeCards.length > 2;

  return (
    <div className="flex items-center justify-center gap-1.5">
      {holeCards.map((c, idx) => {
        const angle =
          !isOmaha
            ? idx === 0
              ? "-rotate-6"
              : "rotate-6"
            : idx < 2
              ? "-rotate-3"
              : "rotate-3";
        return (
          <PokerCard
            key={`${c}_${idx}`}
            card={c}
            size={isOmaha ? "sm" : "md"}
            highlighted={highlightSet.has(c)}
            angleClass={angle}
            dealDelayMs={idx * 110}
          />
        );
      })}
    </div>
  );
}
