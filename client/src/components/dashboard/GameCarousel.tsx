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
  },
  {
    id: "ludo",
    title: "Ludo",
    subtitle: "Roll & Conquer",
    image: "/assets/games/ludo-card-art.svg",
    theme: "gm-ludo-card",
    buttonStyle: "bg-[#56B4E9] text-[#062336]"
  },
  {
    id: "snakes",
    title: "Snakes & Ladders",
    subtitle: "Climb to Win",
    image: "/assets/games/snakes-card-art.svg",
    theme: "gm-snakes-card",
    buttonStyle: "bg-[#F0E442] text-[#1B1600]"
  },
  {
    id: "scribble",
    title: "Scribble",
    subtitle: "Draw & Guess",
    image: "/assets/games/scribble-card-art.svg",
    theme: "gm-scribble-card",
    buttonStyle: "bg-[#FBCFE8] text-[#1F0918]"
  },
  {
    id: "crossword",
    title: "Crossword",
    subtitle: "Claim & Solve",
    image: "/assets/games/crossword-card-art.svg",
    theme: "gm-crossword-card",
    buttonStyle: "bg-[#67E8F9] text-[#042130]"
  },
  {
    id: "crossplay",
    title: "NYT Crossplay",
    subtitle: "Tiles & Multipliers",
    image: "/assets/games/crossplay-card-art.svg",
    theme: "gm-crossplay-card",
    buttonStyle: "bg-[#FFE066] text-[#1E1B4B]"
  }
];

interface GameCarouselProps {
  winsByGame?: Record<string, number>;
  onSelectGame: (game: GameCardConfig["id"]) => void;
  onSeeAll: () => void;
}

export function GameCarousel({ winsByGame, onSelectGame, onSeeAll }: GameCarouselProps) {
  return (
    <section className="mt-5 px-3">
      <SectionHeader
        icon={<Gamepad2 className="h-5 w-5" />}
        title="Our Games"
        onAction={onSeeAll}
      />

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:gap-2.5 sm:overflow-visible">
        {DASHBOARD_GAMES.map((game) => (
          <GameCard
            key={game.id}
            {...game}
            wins={winsByGame?.[game.id] ?? 0}
            onPlay={onSelectGame}
            fullWidth={false}
          />
        ))}
      </div>
    </section>
  );
}
