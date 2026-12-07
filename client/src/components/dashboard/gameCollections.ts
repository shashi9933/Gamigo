import type { GameCardConfig } from "./GameCard";

export type GameCollectionId = "deduction" | "cards" | "duels" | "party" | "word";

export interface GameCollectionDef {
  id: GameCollectionId;
  title: string;
  subtitle: string;
  emoji: string;
  accentHex: string;
  folderGradient: string;
  borderClass: string;
  gameIds: GameCardConfig["id"][];
}

export const DASHBOARD_GAMES: GameCardConfig[] = [
  {
    id: "imposter",
    title: "Imposter",
    subtitle: "Bluff & Deduce",
    image: "/assets/games/imposter-card-art.jpg",
    theme: "gm-imposter-card",
    buttonStyle: "bg-[#F472B6] text-[#280620]"
  },
  {
    id: "spyfall",
    title: "Spyfall",
    subtitle: "Find the Spy",
    image: "/assets/games/spyfall-card-art.svg",
    theme: "gm-spyfall-card",
    buttonStyle: "bg-[#22D3EE] text-[#042130]"
  },
  {
    id: "werewolf",
    title: "Werewolf",
    subtitle: "Hunt by Night",
    image: "/assets/games/werewolf-card-art.svg",
    theme: "gm-werewolf-card",
    buttonStyle: "bg-[#A5B4FC] text-[#111236]"
  },
  {
    id: "mafia",
    title: "Mafia",
    subtitle: "City Syndicate",
    image: "/assets/games/mafia-card-art.svg",
    theme: "gm-mafia-card",
    buttonStyle: "bg-[#FF4D6D] text-white"
  },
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
    id: "wordle",
    title: "Wordle",
    subtitle: "Find the Word",
    image: "/assets/games/wordle-card-art.jpg",
    theme: "gm-wordle-card",
    buttonStyle: "bg-[#BD83FF] text-[#170B2B]"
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
  },
  {
    id: "connect4",
    title: "Connect 4",
    subtitle: "4-in-a-Row Duel",
    image: "/assets/games/connect4-card-art.svg",
    theme: "gm-connect4-card",
    buttonStyle: "bg-[#FFD43B] text-[#0F172A]"
  },
  {
    id: "tictactoe",
    title: "Tic-Tac-Toe",
    subtitle: "Classic & Ultimate",
    image: "/assets/games/tictactoe-card-art.svg",
    theme: "gm-tictactoe-card",
    buttonStyle: "bg-[#22D3EE] text-[#042130]"
  },
  {
    id: "dots",
    title: "Dots & Boxes",
    subtitle: "Claim Every Box",
    image: "/assets/games/dots-card-art.svg",
    theme: "gm-dots-card",
    buttonStyle: "bg-[#38BDF8] text-[#042130]"
  },
  {
    id: "rps",
    title: "RPS Showdown",
    subtitle: "Fast Secret Throw",
    image: "/assets/games/rps-card-art.svg",
    theme: "gm-rps-card",
    buttonStyle: "bg-[#FDBA74] text-[#280D05]"
  },
  {
    id: "bluff",
    title: "Bluff (Cheat)",
    subtitle: "Lie or Call BS",
    image: "/assets/games/bluff-card-art.svg",
    theme: "gm-bluff-card",
    buttonStyle: "bg-[#FFD43B] text-[#170B2B]"
  },
  {
    id: "teenpatti",
    title: "Teen Patti",
    subtitle: "Blind, Chaal & Trail",
    image: "/assets/games/teenpatti-card-art.jpg",
    theme: "gm-teenpatti-card",
    buttonStyle: "bg-[#FDE047] text-[#3B0764]"
  },
  {
    id: "blackjack",
    title: "Blackjack 21",
    subtitle: "Beat the Dealer",
    image: "/assets/games/blackjack-card-art.jpg",
    theme: "gm-blackjack-card",
    buttonStyle: "bg-[#38BDF8] text-[#020617]"
  },
  {
    id: "chess",
    title: "Chess Blitz",
    subtitle: "Checkmate 1v1",
    image: "/assets/games/chess-card-art.svg",
    theme: "gm-chess-card",
    buttonStyle: "bg-[#FDE68A] text-[#1E1B4B]"
  },
  {
    id: "checkers",
    title: "Checkers",
    subtitle: "Jump & Crown Kings",
    image: "/assets/games/checkers-card-art.svg",
    theme: "gm-checkers-card",
    buttonStyle: "bg-[#FCA5A5] text-[#450A0A]"
  },
  {
    id: "othello",
    title: "Othello",
    subtitle: "Flip Discs 8×8",
    image: "/assets/games/othello-card-art.svg",
    theme: "gm-othello-card",
    buttonStyle: "bg-[#6EE7B7] text-[#022C22]"
  },
  {
    id: "battleship",
    title: "Battleship",
    subtitle: "Seek & Sink Fleet",
    image: "/assets/games/battleship-card-art.svg",
    theme: "gm-battleship-card",
    buttonStyle: "bg-[#38BDF8] text-[#082F49]"
  },
  {
    id: "mancala",
    title: "Mancala",
    subtitle: "Sow & Capture Gems",
    image: "/assets/games/mancala-card-art.svg",
    theme: "gm-mancala-card",
    buttonStyle: "bg-[#FCD34D] text-[#451A03]"
  },
  {
    id: "carrom",
    title: "Carrom Striker",
    subtitle: "Pocket & Queen",
    image: "/assets/games/carrom-card-art.svg",
    theme: "gm-carrom-card",
    buttonStyle: "bg-[#7DD3FC] text-[#1C1917]"
  },
  {
    id: "dominoes",
    title: "Dominoes",
    subtitle: "Match Ends 2–4P",
    image: "/assets/games/dominoes-card-art.svg",
    theme: "gm-dominoes-card",
    buttonStyle: "bg-[#E2E8F0] text-[#0F172A]"
  },
  {
    id: "codenames",
    title: "Codewords",
    subtitle: "5×5 Spymaster Grid",
    image: "/assets/games/codenames-card-art.svg",
    theme: "gm-codenames-card",
    buttonStyle: "bg-[#38BDF8] text-[#042130]"
  },
  {
    id: "gartic",
    title: "Draw Chain",
    subtitle: "Telephone Sketch",
    image: "/assets/games/gartic-card-art.svg",
    theme: "gm-gartic-card",
    buttonStyle: "bg-[#F472B6] text-[#280620]"
  },
  {
    id: "mindsync",
    title: "Mind Sync",
    subtitle: "Spectrum Dial",
    image: "/assets/games/mindsync-card-art.svg",
    theme: "gm-mindsync-card",
    buttonStyle: "bg-[#FDE047] text-[#0F172A]"
  },
  {
    id: "coup",
    title: "Court Bluff",
    subtitle: "Claim, Block & Coup",
    image: "/assets/games/coup-card-art.svg",
    theme: "gm-coup-card",
    buttonStyle: "bg-[#FB7185] text-white"
  },
  {
    id: "callbreak",
    title: "Callbreak",
    subtitle: "♠ Trump Trick-Take",
    image: "/assets/games/callbreak-card-art.svg",
    theme: "gm-callbreak-card",
    buttonStyle: "bg-[#60A5FA] text-[#020617]"
  },
  {
    id: "rummy",
    title: "Gin Rummy",
    subtitle: "Melds & Knock/Gin",
    image: "/assets/games/rummy-card-art.svg",
    theme: "gm-rummy-card",
    buttonStyle: "bg-[#34D399] text-[#022C22]"
  },
  {
    id: "categories",
    title: "Categories",
    subtitle: "Name Place Animal",
    image: "/assets/games/categories-card-art.svg",
    theme: "gm-categories-card",
    buttonStyle: "bg-[#FBBF24] text-[#271406]"
  },
  {
    id: "group4",
    title: "Group 4",
    subtitle: "4×4 Word Links",
    image: "/assets/games/group4-card-art.svg",
    theme: "gm-group4-card",
    buttonStyle: "bg-[#A78BFA] text-[#170B2B]"
  },
  {
    id: "pocket-tanks",
    title: "Tank Blitz",
    subtitle: "Artillery 1v1 Duel",
    image: "/assets/games/pocket-tanks-card-art.svg",
    theme: "gm-pocket-tanks-card",
    buttonStyle: "bg-[#38BDF8] text-[#020617]"
  },
  {
    id: "tank-ultra",
    title: "Tank Ultra",
    subtitle: "HD Next-Gen Artillery",
    image: "/assets/games/tank-ultra.jpg",
    theme: "gm-pocket-tanks-card",
    buttonStyle: "bg-gradient-to-r from-[#22D3EE] to-[#FACC15] text-[#020617]"
  }
];

export const RECOMMENDED_GAMES: {
  id: GameCardConfig["id"];
  badge: string;
}[] = [
  { id: "uno", badge: "MOST PLAYED" },
  { id: "callbreak", badge: "HOT" },
  { id: "tank-ultra", badge: "NEW HD" },
  { id: "pocket-tanks", badge: "TRENDING" },
  { id: "poker", badge: "MOST PLAYED" },
  { id: "imposter", badge: "HOT" },
  { id: "mafia", badge: "HOT" },
  { id: "teenpatti", badge: "POPULAR" },
  { id: "blackjack", badge: "POPULAR" },
  { id: "chess", badge: "POPULAR" },
  { id: "ludo", badge: "POPULAR" }
];

const POPULAR_MOST_PLAYED_FALLBACK: GameCardConfig["id"][] = [
  "uno",
  "callbreak",
  "tank-ultra",
  "pocket-tanks",
  "poker",
  "teenpatti",
  "blackjack",
  "chess",
  "ludo",
  "wordle",
  "rummy",
  "snakes",
  "categories"
];

/**
 * Returns up to 10 Recommended carousel entries:
 * Top played / popular games (excluding imposter/mafia) + pinned Imposter & Mafia.
 */
export function buildRecommendedGames(
  playedByGame?: Record<string, number>
): { game: GameCardConfig; badge: string }[] {
  const byId = new Map(DASHBOARD_GAMES.map((g) => [g.id, g]));
  const pinnedIds = new Set<GameCardConfig["id"]>(["imposter", "mafia"]);

  const candidates = DASHBOARD_GAMES.filter((g) => !pinnedIds.has(g.id)).sort((a, b) => {
    const playedDiff = (playedByGame?.[b.id] ?? 0) - (playedByGame?.[a.id] ?? 0);
    if (playedDiff !== 0) return playedDiff;
    const fbA = POPULAR_MOST_PLAYED_FALLBACK.indexOf(a.id);
    const fbB = POPULAR_MOST_PLAYED_FALLBACK.indexOf(b.id);
    if (fbA !== -1 || fbB !== -1) {
      return (fbA === -1 ? 999 : fbA) - (fbB === -1 ? 999 : fbB);
    }
    return 0;
  });

  const topTwo = candidates.slice(0, 2).map((game) => ({
    game,
    badge: (playedByGame?.[game.id] ?? 0) > 0 ? "MOST PLAYED" : "POPULAR"
  }));

  const imposter = byId.get("imposter");
  const mafia = byId.get("mafia");
  const pinned: { game: GameCardConfig; badge: string }[] = [];
  if (imposter) pinned.push({ game: imposter, badge: "HOT" });
  if (mafia) pinned.push({ game: mafia, badge: "HOT" });

  const rest = candidates.slice(2, 10 - pinned.length).map((game) => ({
    game,
    badge:
      (playedByGame?.[game.id] ?? 0) > 0
        ? "MOST PLAYED"
        : game.id === "tank-ultra"
          ? "NEW HD"
          : game.id === "pocket-tanks" || game.id === "callbreak"
            ? "TRENDING"
            : "POPULAR"
  }));

  return [...topTwo, ...pinned, ...rest].slice(0, 10);
}

export const GAME_COLLECTIONS: GameCollectionDef[] = [
  {
    id: "deduction",
    title: "Social Deduction",
    subtitle: "Bluffing, roles & voting",
    emoji: "🎭",
    accentHex: "#F472B6",
    folderGradient: "from-[#501046]/90 via-[#2D0E4E]/90 to-[#180A2E]/95",
    borderClass: "border-[#F472B6]/40",
    gameIds: ["imposter", "spyfall", "werewolf", "mafia", "codenames"]
  },
  {
    id: "cards",
    title: "Card & Bluff Tables",
    subtitle: "Fast hands & big pots",
    emoji: "🃏",
    accentHex: "#19E58B",
    folderGradient: "from-[#0A4738]/90 via-[#15294A]/90 to-[#120B2B]/95",
    borderClass: "border-[#19E58B]/40",
    gameIds: ["uno", "poker", "bluff", "teenpatti", "blackjack", "coup", "callbreak", "rummy"]
  },
  {
    id: "duels",
    title: "1v1 Strategy",
    subtitle: "Quick head-to-head duels",
    emoji: "⚔️",
    accentHex: "#38BDF8",
    folderGradient: "from-[#1E3A8A]/90 via-[#31105E]/90 to-[#120B2B]/95",
    borderClass: "border-[#38BDF8]/40",
    gameIds: ["connect4", "tictactoe", "dots", "rps", "chess", "checkers", "othello", "battleship", "mancala", "carrom", "pocket-tanks", "tank-ultra"]
  },
  {
    id: "party",
    title: "Board & Party",
    subtitle: "Dice, ladders & drawing",
    emoji: "🎲",
    accentHex: "#38BDF8",
    folderGradient: "from-[#0D3C66]/90 via-[#241657]/90 to-[#160A2D]/95",
    borderClass: "border-[#38BDF8]/40",
    gameIds: ["ludo", "snakes", "scribble", "dominoes", "gartic", "mindsync"]
  },
  {
    id: "word",
    title: "Word & Puzzle",
    subtitle: "Grids, clues & word tiles",
    emoji: "🧩",
    accentHex: "#BD83FF",
    folderGradient: "from-[#3F136B]/90 via-[#22124D]/90 to-[#130829]/95",
    borderClass: "border-[#BD83FF]/40",
    gameIds: ["wordle", "crossword", "crossplay", "categories", "group4"]
  }
];

export function getGamesByIds(ids: GameCardConfig["id"][]): GameCardConfig[] {
  const byId = new Map(DASHBOARD_GAMES.map((g) => [g.id, g]));
  return ids
    .map((id) => byId.get(id))
    .filter((g): g is GameCardConfig => Boolean(g));
}
