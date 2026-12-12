import type { GameId } from "@shared/engine";
import {
  ACHIEVEMENT_DEFS,
  ALL_GAME_IDS,
  mergeCareerStats,
  type CareerStatsState,
  type GameCareerStat,
  type MatchHistoryEntry
} from "@shared/stats";

const STORAGE_KEY = "gamigo_career_stats_v1";
export const CAREER_STATS_EVENT = "gamigo:career-stats-updated";

export interface RecordedMatchReward {
  matchKey: string;
  game: GameId;
  won: boolean;
  pointsEarned: number;
  coinsEarned: number;
  xpEarned: number;
  mvpBadge?: { title: string; emoji: string; bonusXp: number; bonusCoins: number };
  newStreak: number;
  newlyUnlockedAchievements: { id: string; title: string; badge: string; rewardCoins: number }[];
  recordedAt: number;
}

let latestMatchReward: RecordedMatchReward | null = null;
const rewardListeners = new Set<() => void>();

export function getLatestMatchReward(): RecordedMatchReward | null {
  return latestMatchReward;
}

export function subscribeLatestMatchReward(listener: () => void): () => void {
  rewardListeners.add(listener);
  return () => rewardListeners.delete(listener);
}

function emptyGameStat(): GameCareerStat {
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

export function createEmptyCareerStats(): CareerStatsState {
  const perGame = {} as Record<GameId, GameCareerStat>;
  for (const id of ALL_GAME_IDS) {
    perGame[id] = emptyGameStat();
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

export function loadCareerStats(): CareerStatsState {
  const base = createEmptyCareerStats();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<CareerStatsState>;
    const perGame = { ...base.perGame };
    if (parsed.perGame) {
      for (const id of ALL_GAME_IDS) {
        if (parsed.perGame[id]) {
          perGame[id] = { ...emptyGameStat(), ...parsed.perGame[id] };
        }
      }
    }
    return {
      totalGames: parsed.totalGames ?? 0,
      totalWins: parsed.totalWins ?? 0,
      totalLosses: parsed.totalLosses ?? 0,
      totalPoints: parsed.totalPoints ?? 0,
      totalCoinsEarned: parsed.totalCoinsEarned ?? 0,
      currentStreak: parsed.currentStreak ?? 0,
      bestStreak: parsed.bestStreak ?? 0,
      xp: parsed.xp ?? 0,
      perGame,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 60) : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      recordedMatchKeys: Array.isArray(parsed.recordedMatchKeys)
        ? parsed.recordedMatchKeys.slice(-120)
        : []
    };
  } catch {
    return base;
  }
}

export function saveCareerStats(stats: CareerStatsState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    window.dispatchEvent(new CustomEvent(CAREER_STATS_EVENT));
  } catch {
    // Ignore quota errors
  }
}

export function getAchievementMetricValue(
  stats: CareerStatsState,
  metric: (typeof ACHIEVEMENT_DEFS)[number]["metric"]
): number {
  switch (metric) {
    case "totalWins":
      return stats.totalWins;
    case "totalGames":
      return stats.totalGames;
    case "bestStreak":
      return stats.bestStreak;
    case "totalPoints":
      return stats.totalPoints;
    case "uniqueGamesWon":
      return ALL_GAME_IDS.filter((id) => (stats.perGame[id]?.wins ?? 0) > 0).length;
    case "crossplayWordScore":
      return stats.perGame.crossplay?.bestWordScore ?? 0;
    case "wordleQuickSolve": {
      const best = stats.perGame.wordle?.bestSolveGuesses;
      return best !== undefined && best > 0 && best <= 3 ? 1 : 0;
    }
    case "pokerWins":
      return stats.perGame.poker?.wins ?? 0;
    case "unoWins":
      return stats.perGame.uno?.wins ?? 0;
    case "ludoWins":
      return stats.perGame.ludo?.wins ?? 0;
    case "imposterWins":
      return stats.perGame.imposter?.wins ?? 0;
    case "spyfallWins":
      return stats.perGame.spyfall?.wins ?? 0;
    case "werewolfWins":
      return stats.perGame.werewolf?.wins ?? 0;
    case "mafiaWins":
      return stats.perGame.mafia?.wins ?? 0;
    case "deductionWins":
      return (
        (stats.perGame.imposter?.wins ?? 0) +
        (stats.perGame.spyfall?.wins ?? 0) +
        (stats.perGame.werewolf?.wins ?? 0) +
        (stats.perGame.mafia?.wins ?? 0)
      );
    default:
      return 0;
  }
}

export interface RecordMatchInput {
  matchKey: string;
  roomCode: string;
  game: GameId;
  won: boolean;
  gameScore: number;
  pointsEarned: number;
  baseCoinsEarned: number;
  xpEarned?: number;
  mvpBadge?: { title: string; emoji: string; bonusXp: number; bonusCoins: number };
  playersCount: number;
  opponentNames: string[];
  winnerNames: string[];
  highlight?: string;
  bestWord?: string;
  bestWordScore?: number;
  solveGuesses?: number;
  biggestPot?: number;
  wordsSolved?: number;
}

export function recordMatchIntoCareer(
  input: RecordMatchInput
): { stats: CareerStatsState; reward: RecordedMatchReward | null } {
  const prev = loadCareerStats();
  if (prev.recordedMatchKeys.includes(input.matchKey)) {
    return { stats: prev, reward: null };
  }

  const nextStreak = input.won ? prev.currentStreak + 1 : 0;
  const nextBestStreak = Math.max(prev.bestStreak, nextStreak);
  const streakBonusCoins = input.won ? Math.min(nextStreak - 1, 5) * 15 : 0;

  const prevGame = prev.perGame[input.game] ?? emptyGameStat();
  const nextGameStreak = input.won ? prevGame.currentStreak + 1 : 0;
  const nextGameBestStreak = Math.max(prevGame.bestStreak, nextGameStreak);

  const nextGuessDist = { ...(prevGame.guessDistribution ?? {}) };
  if (input.game === "wordle" && input.won && input.solveGuesses && input.solveGuesses >= 1) {
    nextGuessDist[input.solveGuesses] = (nextGuessDist[input.solveGuesses] ?? 0) + 1;
  }

  const nextBestWordScore =
    input.bestWordScore && input.bestWordScore > (prevGame.bestWordScore ?? 0)
      ? input.bestWordScore
      : prevGame.bestWordScore;
  const nextBestWord =
    input.bestWordScore && input.bestWordScore > (prevGame.bestWordScore ?? 0) && input.bestWord
      ? input.bestWord
      : prevGame.bestWord;

  const updatedGame: GameCareerStat = {
    ...prevGame,
    gamesPlayed: prevGame.gamesPlayed + 1,
    wins: prevGame.wins + (input.won ? 1 : 0),
    losses: prevGame.losses + (input.won ? 0 : 1),
    points: prevGame.points + input.pointsEarned,
    currentStreak: nextGameStreak,
    bestStreak: nextGameBestStreak,
    bestMatchScore: Math.max(prevGame.bestMatchScore, input.gameScore),
    totalGameScore: prevGame.totalGameScore + Math.max(0, input.gameScore),
    lastPlayedAt: Date.now(),
    ...(nextBestWord ? { bestWord: nextBestWord } : {}),
    ...(nextBestWordScore ? { bestWordScore: nextBestWordScore } : {}),
    ...(input.solveGuesses && input.won
      ? {
          bestSolveGuesses: prevGame.bestSolveGuesses
            ? Math.min(prevGame.bestSolveGuesses, input.solveGuesses)
            : input.solveGuesses,
          guessDistribution: nextGuessDist
        }
      : prevGame.guessDistribution
        ? { guessDistribution: nextGuessDist }
        : {}),
    ...(input.biggestPot
      ? { biggestPot: Math.max(prevGame.biggestPot ?? 0, input.biggestPot) }
      : {}),
    ...(input.wordsSolved
      ? { wordsSolved: (prevGame.wordsSolved ?? 0) + input.wordsSolved }
      : {})
  };

  const xpEarned =
    (input.xpEarned ?? (input.won ? 60 : 20)) + (input.mvpBadge?.bonusXp ?? 0);

  const provisionalStats: CareerStatsState = {
    totalGames: prev.totalGames + 1,
    totalWins: prev.totalWins + (input.won ? 1 : 0),
    totalLosses: prev.totalLosses + (input.won ? 0 : 1),
    totalPoints: prev.totalPoints + input.pointsEarned,
    totalCoinsEarned: prev.totalCoinsEarned,
    currentStreak: nextStreak,
    bestStreak: nextBestStreak,
    xp: prev.xp + xpEarned,
    perGame: {
      ...prev.perGame,
      [input.game]: updatedGame
    },
    history: prev.history,
    unlockedAchievements: prev.unlockedAchievements,
    recordedMatchKeys: [...prev.recordedMatchKeys.slice(-119), input.matchKey]
  };

  // Evaluate newly unlocked achievements
  const newlyUnlocked: RecordedMatchReward["newlyUnlockedAchievements"] = [];
  const nextUnlocked = new Set(prev.unlockedAchievements);
  let achievementCoins = 0;

  for (const def of ACHIEVEMENT_DEFS) {
    if (nextUnlocked.has(def.id)) continue;
    const val = getAchievementMetricValue(provisionalStats, def.metric);
    if (val >= def.target) {
      nextUnlocked.add(def.id);
      achievementCoins += def.rewardCoins;
      newlyUnlocked.push({
        id: def.id,
        title: def.title,
        badge: def.badge,
        rewardCoins: def.rewardCoins
      });
    }
  }

  const totalCoinsEarned =
    input.baseCoinsEarned +
    streakBonusCoins +
    achievementCoins +
    (input.mvpBadge?.bonusCoins ?? 0);

  const historyEntry: MatchHistoryEntry = {
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    roomCode: input.roomCode,
    game: input.game,
    won: input.won,
    pointsEarned: input.pointsEarned,
    gameScore: input.gameScore,
    coinsEarned: totalCoinsEarned,
    playersCount: input.playersCount,
    opponentNames: input.opponentNames,
    winnerNames: input.winnerNames,
    ...(input.highlight ? { highlight: input.highlight } : {}),
    endedAt: Date.now()
  };

  const finalStats: CareerStatsState = {
    ...provisionalStats,
    totalCoinsEarned: prev.totalCoinsEarned + totalCoinsEarned,
    unlockedAchievements: Array.from(nextUnlocked),
    history: [historyEntry, ...prev.history].slice(0, 60)
  };

  saveCareerStats(finalStats);

  const reward: RecordedMatchReward = {
    matchKey: input.matchKey,
    game: input.game,
    won: input.won,
    pointsEarned: input.pointsEarned,
    coinsEarned: totalCoinsEarned,
    xpEarned,
    ...(input.mvpBadge ? { mvpBadge: input.mvpBadge } : {}),
    newStreak: nextStreak,
    newlyUnlockedAchievements: newlyUnlocked,
    recordedAt: Date.now()
  };
  latestMatchReward = reward;
  for (const l of rewardListeners) l();

  return { stats: finalStats, reward };
}

export function getTopPlayedGame(stats: CareerStatsState): GameId | undefined {
  let best: GameId | undefined;
  let bestScore = -1;
  for (const id of ALL_GAME_IDS) {
    const g = stats.perGame[id];
    if (!g || g.gamesPlayed === 0) continue;
    const rankWeight = g.wins * 10 + g.gamesPlayed;
    if (rankWeight > bestScore) {
      bestScore = rankWeight;
      best = id;
    }
  }
  return best;
}

/** Applies a cloud-merged CareerStatsState locally without dropping any un-synced device matches. */
export function applyMergedCareerStats(cloudMerged: CareerStatsState): CareerStatsState {
  const localCurrent = loadCareerStats();
  const safeCombined = mergeCareerStats(cloudMerged, localCurrent);
  saveCareerStats(safeCombined);
  return safeCombined;
}
