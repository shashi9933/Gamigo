import type { GameId } from "./engine";

export const ALL_GAME_IDS: GameId[] = [
  "uno",
  "poker",
  "ludo",
  "snakes",
  "wordle",
  "scribble",
  "crossword",
  "crossplay",
  "imposter",
  "spyfall",
  "werewolf",
  "mafia",
  "connect4",
  "tictactoe",
  "dots",
  "rps",
  "bluff",
  "teenpatti",
  "blackjack",
  "chess",
  "checkers",
  "othello",
  "battleship",
  "mancala",
  "carrom",
  "dominoes",
  "codenames",
  "gartic",
  "mindsync",
  "coup",
  "callbreak",
  "rummy",
  "categories",
  "group4",
  "pocket-tanks",
  "tank-ultra",
  "divyastra"
];

export interface GameCareerStat {
  gamesPlayed: number;
  wins: number;
  losses: number;
  points: number;
  currentStreak: number;
  bestStreak: number;
  bestMatchScore: number;
  totalGameScore: number;
  lastPlayedAt: number | null;
  bestWord?: string;
  bestWordScore?: number;
  bestSolveGuesses?: number;
  guessDistribution?: Record<number, number>;
  biggestPot?: number;
  wordsSolved?: number;
}

export interface MatchHistoryEntry {
  id: string;
  roomCode: string;
  game: GameId;
  won: boolean;
  pointsEarned: number;
  gameScore: number;
  coinsEarned: number;
  playersCount: number;
  opponentNames: string[];
  winnerNames: string[];
  highlight?: string;
  endedAt: number;
}

export interface CareerStatsState {
  totalGames: number;
  totalWins: number;
  totalLosses: number;
  totalPoints: number;
  totalCoinsEarned: number;
  currentStreak: number;
  bestStreak: number;
  xp: number;
  perGame: Record<GameId, GameCareerStat>;
  history: MatchHistoryEntry[];
  unlockedAchievements: string[];
  recordedMatchKeys: string[];
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  badge: string;
  rewardCoins: number;
  target: number;
  metric:
    | "totalWins"
    | "totalGames"
    | "bestStreak"
    | "totalPoints"
    | "uniqueGamesWon"
    | "crossplayWordScore"
    | "wordleQuickSolve"
    | "pokerWins"
    | "unoWins"
    | "ludoWins"
    | "imposterWins"
    | "spyfallWins"
    | "werewolfWins"
    | "mafiaWins"
    | "deductionWins";
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: "first_win",
    title: "First Victory",
    description: "Win your very first multiplayer match",
    badge: "🏆",
    rewardCoins: 100,
    target: 1,
    metric: "totalWins"
  },
  {
    id: "ten_matches",
    title: "Arcade Regular",
    description: "Complete 10 full matches across any game",
    badge: "🎮",
    rewardCoins: 150,
    target: 10,
    metric: "totalGames"
  },
  {
    id: "streak_3",
    title: "Hot Streak",
    description: "Reach a 3-match win streak",
    badge: "🔥",
    rewardCoins: 175,
    target: 3,
    metric: "bestStreak"
  },
  {
    id: "streak_5",
    title: "Unstoppable",
    description: "Reach a 5-match win streak",
    badge: "⚡",
    rewardCoins: 300,
    target: 5,
    metric: "bestStreak"
  },
  {
    id: "points_1000",
    title: "Point Collector",
    description: "Earn 1,000 career points across games",
    badge: "⭐",
    rewardCoins: 200,
    target: 1000,
    metric: "totalPoints"
  },
  {
    id: "all_rounder",
    title: "All-Rounder",
    description: "Win matches in 4 different games",
    badge: "🌈",
    rewardCoins: 250,
    target: 4,
    metric: "uniqueGamesWon"
  },
  {
    id: "crossplay_wordsmith",
    title: "Wordsmith 30+",
    description: "Score 30+ points on a single Crossplay word",
    badge: "🔡",
    rewardCoins: 200,
    target: 30,
    metric: "crossplayWordScore"
  },
  {
    id: "wordle_genius",
    title: "Wordle Sniper",
    description: "Solve a Wordle round in 3 guesses or fewer",
    badge: "🟩",
    rewardCoins: 175,
    target: 1,
    metric: "wordleQuickSolve"
  },
  {
    id: "poker_shark",
    title: "High Roller",
    description: "Win 3 Poker tables",
    badge: "♠️",
    rewardCoins: 200,
    target: 3,
    metric: "pokerWins"
  },
  {
    id: "uno_master",
    title: "UNO Legend",
    description: "Win 3 UNO matches",
    badge: "🃏",
    rewardCoins: 175,
    target: 3,
    metric: "unoWins"
  },
  {
    id: "ludo_champ",
    title: "Ludo Sovereign",
    description: "Win 3 Ludo matches",
    badge: "🎲",
    rewardCoins: 175,
    target: 3,
    metric: "ludoWins"
  },
  {
    id: "imposter_wins",
    title: "Master of Deception",
    description: "Win 3 matches of Imposter",
    badge: "🎭",
    rewardCoins: 175,
    target: 3,
    metric: "imposterWins"
  },
  {
    id: "spyfall_wins",
    title: "Undercover Ace",
    description: "Win 3 matches of Spyfall",
    badge: "🕵️",
    rewardCoins: 175,
    target: 3,
    metric: "spyfallWins"
  },
  {
    id: "werewolf_wins",
    title: "Moonlit Survivor",
    description: "Win 3 matches of Werewolf",
    badge: "🐺",
    rewardCoins: 200,
    target: 3,
    metric: "werewolfWins"
  },
  {
    id: "mafia_wins",
    title: "Syndicate Legend",
    description: "Win 3 matches of Mafia",
    badge: "🕶️",
    rewardCoins: 200,
    target: 3,
    metric: "mafiaWins"
  },
  {
    id: "deduction_master",
    title: "Social Deduction Pro",
    description: "Win 5 matches across Imposter, Spyfall, Werewolf, or Mafia",
    badge: "🧠",
    rewardCoins: 275,
    target: 5,
    metric: "deductionWins"
  }
];

export interface CareerRankTier {
  level: number;
  title: string;
  badge: string;
  minXp: number;
  nextXp: number;
  accentColor: string;
}

const RANK_TIERS: { title: string; badge: string; minXp: number; accentColor: string }[] = [
  { title: "Rookie Spark", badge: "🌱", minXp: 0, accentColor: "#94A3B8" },
  { title: "Bronze Challenger", badge: "🥉", minXp: 150, accentColor: "#F59E0B" },
  { title: "Silver Ace", badge: "🥈", minXp: 450, accentColor: "#CBD5E1" },
  { title: "Gold Champion", badge: "🥇", minXp: 900, accentColor: "#FFD43B" },
  { title: "Emerald Tactician", badge: "💎", minXp: 1600, accentColor: "#19E58B" },
  { title: "Violet Grandmaster", badge: "👑", minXp: 2600, accentColor: "#BD83FF" },
  { title: "Mythic Legend", badge: "🔥", minXp: 4000, accentColor: "#FF9E24" }
];

export function getCareerRankTier(xp: number): CareerRankTier {
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i]!.minXp) idx = i;
  }
  const current = RANK_TIERS[idx]!;
  const next = RANK_TIERS[idx + 1];
  const level = Math.max(1, Math.floor(xp / 100) + 1);
  return {
    level,
    title: current.title,
    badge: current.badge,
    minXp: current.minXp,
    nextXp: next ? next.minXp : current.minXp + 1500,
    accentColor: current.accentColor
  };
}

export interface GlobalLeaderboardEntry {
  playerId: string;
  name: string;
  avatar: string;
  avatarUrl: string;
  equippedFrame?: string;
  totalWins: number;
  totalGames: number;
  totalPoints: number;
  bestStreak: number;
  coins: number;
  topGame?: GameId;
  updatedAt: number;
}
