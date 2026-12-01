import { Gamepad2 } from "lucide-react";
import { GameCard, type GameCardConfig } from "./GameCard";
import { SectionHeader } from "./SectionHeader";

export const DASHBOARD_GAMES: GameCardConfig[] = [
  {
    id: "uno",
    title: "UNO",
    subtitle: "Card Madness",
    image: "/assets/games/uno-card-art.jpg",
    theme: "gm-uno-card",
    buttonStyle: "bg-[#FFD43B] text-[#2B0C0C]"
  },
  {
    id: "poker",
    title: "Poker",
    subtitle: "Feel the Bluff",
    image: "/assets/games/poker-card-art.jpg",
    theme: "gm-poker-card",
    buttonStyle: "bg-[#19E58B] text-[#05291C]"
  },
  {
    id: "wordle",
    title: "Wordle",
    subtitle: "Find the Word",
    image: "/assets/games/wordle-card-art.jpg",
    theme: "gm-wordle-card",
    buttonStyle: "bg-[#BD83FF] text-[#170B2B]"
  }
];

interface GameCarouselProps {
  onSelectGame: (game: GameCardConfig["id"]) => void;
  onSeeAll: () => void;
}

export function GameCarousel({ onSelectGame, onSeeAll }: GameCarouselProps) {
  return (
    <section className="mt-5 px-3">
      <SectionHeader
        icon={<Gamepad2 className="h-5 w-5" />}
        title="Our Games"
        onAction={onSeeAll}
      />

      <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible">
        {DASHBOARD_GAMES.map((game) => (
          <GameCard
            key={game.id}
            {...game}
            onPlay={onSelectGame}
            fullWidth={false}
          />
        ))}
      </div>
    </section>
  );
}
