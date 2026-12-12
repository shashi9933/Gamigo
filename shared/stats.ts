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

export function emptyGameCareerStat(): GameCareerStat {
  return {
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    points: 0,
    currentStreak: 0,
    bestStreak: 0,
    bestMatchScore: 0,
    totalGameScore: 0,
    lastPlayedAt: null
  };
}

export function createBlankCareerStats(): CareerStatsState {
  const perGame = {} as Record<GameId, GameCareerStat>;
  for (const id of ALL_GAME_IDS) {
    perGame[id] = emptyGameCareerStat();
  }
  return {
    totalGames: 0,
    totalWins: 0,
    totalLosses: 0,
    totalPoints: 0,
    totalCoinsEarned: 0,
    currentStreak: 0,
    bestStreak: 0,
    xp: 0,
    perGame,
    history: [],
    unlockedAchievements: [],
    recordedMatchKeys: []
  };
}

export function normalizeCareerStats(
  input?: Partial<CareerStatsState> | null
): CareerStatsState {
  const base = createBlankCareerStats();
  if (!input) return base;
  if (input.perGame) {
    for (const id of ALL_GAME_IDS) {
      if (input.perGame[id]) {
        base.perGame[id] = { ...emptyGameCareerStat(), ...input.perGame[id] };
      }
    }
  }
  base.totalGames = Math.max(0, Math.floor(input.totalGames ?? 0));
  base.totalWins = Math.max(0, Math.floor(input.totalWins ?? 0));
  base.totalLosses = Math.max(0, Math.floor(input.totalLosses ?? 0));
  base.totalPoints = Math.max(0, Math.floor(input.totalPoints ?? 0));
  base.totalCoinsEarned = Math.max(0, Math.floor(input.totalCoinsEarned ?? 0));
  base.currentStreak = Math.max(0, Math.floor(input.currentStreak ?? 0));
  base.bestStreak = Math.max(0, Math.floor(input.bestStreak ?? 0));
  base.xp = Math.max(0, Math.floor(input.xp ?? 0));
  base.history = Array.isArray(input.history) ? input.history.slice(0, 60) : [];
  base.unlockedAchievements = Array.isArray(input.unlockedAchievements)
    ? Array.from(new Set(input.unlockedAchievements))
    : [];
  base.recordedMatchKeys = Array.isArray(input.recordedMatchKeys)
    ? Array.from(new Set(input.recordedMatchKeys)).slice(-120)
    : [];
  return base;
}

function mergeGameStatMaxOnly(a: GameCareerStat, b: GameCareerStat): GameCareerStat {
  const guessDist: Record<number, number> = { ...(a.guessDistribution ?? {}) };
  if (b.guessDistribution) {
    for (const [k, v] of Object.entries(b.guessDistribution)) {
      const n = Number(k);
      guessDist[n] = Math.max(guessDist[n] ?? 0, v ?? 0);
    }
  }
  const bestWordScore = Math.max(a.bestWordScore ?? 0, b.bestWordScore ?? 0);
  const bestWord =
    (b.bestWordScore ?? 0) > (a.bestWordScore ?? 0)
      ? b.bestWord ?? a.bestWord
      : a.bestWord ?? b.bestWord;
  const bestSolveGuesses =
    a.bestSolveGuesses && b.bestSolveGuesses
      ? Math.min(a.bestSolveGuesses, b.bestSolveGuesses)
      : a.bestSolveGuesses ?? b.bestSolveGuesses;
  const biggestPot = Math.max(a.biggestPot ?? 0, b.biggestPot ?? 0);
  const wordsSolved = Math.max(a.wordsSolved ?? 0, b.wordsSolved ?? 0);
  const lastPlayedAt =
    a.lastPlayedAt && b.lastPlayedAt
      ? Math.max(a.lastPlayedAt, b.lastPlayedAt)
      : a.lastPlayedAt ?? b.lastPlayedAt;

  return {
    gamesPlayed: Math.max(a.gamesPlayed, b.gamesPlayed),
    wins: Math.max(a.wins, b.wins),
    losses: Math.max(a.losses, b.losses),
    points: Math.max(a.points, b.points),
    currentStreak: Math.max(a.currentStreak, b.currentStreak),
    bestStreak: Math.max(a.bestStreak, b.bestStreak),
    bestMatchScore: Math.max(a.bestMatchScore, b.bestMatchScore),
    totalGameScore: Math.max(a.totalGameScore, b.totalGameScore),
    lastPlayedAt,
    ...(bestWord ? { bestWord } : {}),
    ...(bestWordScore > 0 ? { bestWordScore } : {}),
    ...(bestSolveGuesses ? { bestSolveGuesses } : {}),
    ...(Object.keys(guessDist).length > 0 ? { guessDistribution: guessDist } : {}),
    ...(biggestPot > 0 ? { biggestPot } : {}),
    ...(wordsSolved > 0 ? { wordsSolved } : {})
  };
}

function mergeGameStatAdditive(a: GameCareerStat, b: GameCareerStat): GameCareerStat {
  const maxed = mergeGameStatMaxOnly(a, b);
  const guessDist: Record<number, number> = {};
  for (const src of [a.guessDistribution, b.guessDistribution]) {
    if (!src) continue;
    for (const [k, v] of Object.entries(src)) {
      const n = Number(k);
      guessDist[n] = (guessDist[n] ?? 0) + (v ?? 0);
    }
  }
  const wordsSolved = (a.wordsSolved ?? 0) + (b.wordsSolved ?? 0);
  return {
    ...maxed,
    gamesPlayed: a.gamesPlayed + b.gamesPlayed,
    wins: a.wins + b.wins,
    losses: a.losses + b.losses,
    points: a.points + b.points,
    totalGameScore: a.totalGameScore + b.totalGameScore,
    ...(Object.keys(guessDist).length > 0 ? { guessDistribution: guessDist } : {}),
    ...(wordsSolved > 0 ? { wordsSolved } : {})
  };
}

/**
 * Losslessly merges cloud career stats (`base`) with local/guest stats (`incoming`) so no played
 * matches, achievements, XP, or high scores are ever lost or double-counted across logins/devices.
 */
export function mergeCareerStats(
  baseInput?: Partial<CareerStatsState> | null,
  incomingInput?: Partial<CareerStatsState> | null
): CareerStatsState {
  const base = normalizeCareerStats(baseInput);
  const incoming = normalizeCareerStats(incomingInput);

  if (base.totalGames === 0 && base.history.length === 0) return incoming;
  if (incoming.totalGames === 0 && incoming.history.length === 0) return base;

  const baseKeySet = new Set(base.recordedMatchKeys);
  const incomingKeySet = new Set(incoming.recordedMatchKeys);
  const overlapCount = incoming.recordedMatchKeys.filter((k) => baseKeySet.has(k)).length;
  const disjointHistCount = incoming.history.filter(
    (h) => !base.history.some((bh) => bh.id === h.id)
  ).length;
  const isDistinctUnsyncedSource =
    overlapCount === 0 &&
    (incoming.recordedMatchKeys.length > 0 || disjointHistCount > 0 || incoming.totalGames > 0);

  const perGame = {} as Record<GameId, GameCareerStat>;
  if (isDistinctUnsyncedSource) {
    for (const id of ALL_GAME_IDS) {
      perGame[id] = mergeGameStatAdditive(base.perGame[id], incoming.perGame[id]);
    }
  } else {
    // Partially overlapping snapshots: max per-game safely avoids double counting,
    // plus add any truly new recent history matches not present in base
    for (const id of ALL_GAME_IDS) {
      perGame[id] = mergeGameStatMaxOnly(base.perGame[id], incoming.perGame[id]);
    }
  }

  const historyMap = new Map<string, MatchHistoryEntry>();
  for (const h of [...base.history, ...incoming.history]) {
    if (!historyMap.has(h.id)) historyMap.set(h.id, h);
  }
  const mergedHistory = Array.from(historyMap.values())
    .sort((a, b) => b.endedAt - a.endedAt)
    .slice(0, 60);

  const mergedKeys = Array.from(
    new Set([...base.recordedMatchKeys, ...incoming.recordedMatchKeys])
  ).slice(-120);
  const mergedAchievements = Array.from(
    new Set([...base.unlockedAchievements, ...incoming.unlockedAchievements])
  );

  // If partially overlapping keys exist alongside new matches not in base, capture delta only from disjoint entries
  const extraMatches = !isDistinctUnsyncedSource
    ? incoming.history.filter(
        (h) =>
          !base.history.some((bh) => bh.id === h.id) &&
          !baseKeySet.has(`${h.roomCode}_${h.game}_${h.endedAt}`)
      )
    : [];

  if (!isDistinctUnsyncedSource && incoming.recordedMatchKeys.some((k) => !baseKeySet.has(k)) && extraMatches.length > 0) {
    // When some keys are genuinely unseen and present in history, fold unseen match counters in if base has fewer games
    for (const m of extraMatches) {
      const g = perGame[m.game];
      if (g && base.totalGames >= incoming.totalGames) {
        g.gamesPlayed += 1;
        g.wins += m.won ? 1 : 0;
        g.losses += m.won ? 0 : 1;
        g.points += m.pointsEarned;
        g.totalGameScore += Math.max(0, m.gameScore);
        g.bestMatchScore = Math.max(g.bestMatchScore, m.gameScore);
      }
    }
  }

  const extraWins = extraMatches.filter((m) => m.won).length;
  const extraLosses = extraMatches.length - extraWins;
  const extraPoints = extraMatches.reduce((s, m) => s + (m.pointsEarned || 0), 0);
  const extraCoins = extraMatches.reduce((s, m) => s + (m.coinsEarned || 0), 0);
  const extraXp = extraMatches.reduce((s, m) => s + (m.won ? 60 : 20), 0);

  const totalGames = isDistinctUnsyncedSource
    ? base.totalGames + incoming.totalGames
    : Math.max(base.totalGames + (incomingKeySet.size > 0 && base.totalGames >= incoming.totalGames ? extraMatches.length : 0), incoming.totalGames);
  const totalWins = isDistinctUnsyncedSource
    ? base.totalWins + incoming.totalWins
    : Math.max(base.totalWins + (base.totalWins >= incoming.totalWins ? extraWins : 0), incoming.totalWins);
  const totalLosses = isDistinctUnsyncedSource
    ? base.totalLosses + incoming.totalLosses
    : Math.max(base.totalLosses + (base.totalLosses >= incoming.totalLosses ? extraLosses : 0), incoming.totalLosses);
  const totalPoints = isDistinctUnsyncedSource
    ? base.totalPoints + incoming.totalPoints
    : Math.max(base.totalPoints + (base.totalPoints >= incoming.totalPoints ? extraPoints : 0), incoming.totalPoints);
  const totalCoinsEarned = isDistinctUnsyncedSource
    ? base.totalCoinsEarned + incoming.totalCoinsEarned
    : Math.max(base.totalCoinsEarned + (base.totalCoinsEarned >= incoming.totalCoinsEarned ? extraCoins : 0), incoming.totalCoinsEarned);
  const xp = isDistinctUnsyncedSource
    ? base.xp + incoming.xp
    : Math.max(base.xp + (base.xp >= incoming.xp ? extraXp : 0), incoming.xp);

  return {
    totalGames,
    totalWins,
    totalLosses,
    totalPoints,
    totalCoinsEarned,
    currentStreak: Math.max(base.currentStreak, incoming.currentStreak),
    bestStreak: Math.max(base.bestStreak, incoming.bestStreak),
    xp,
    perGame,
    history: mergedHistory,
    unlockedAchievements: mergedAchievements,
    recordedMatchKeys: mergedKeys
  };
}

export function mergeCoinBalances(
  cloudCoins: number,
  localCoins: number,
  distinctIdentities: boolean
): number {
  const safeCloud = Math.max(0, Math.floor(cloudCoins));
  const safeLocal = Math.max(0, Math.floor(localCoins));
  if (!distinctIdentities) {
    return Math.max(safeCloud, safeLocal);
  }
  // When merging a guest session into an already-established cloud account, add earned guest surplus over default 1250
  const guestSurplus = Math.max(0, safeLocal - 1250);
  return Math.max(safeCloud + guestSurplus, safeLocal);
}

