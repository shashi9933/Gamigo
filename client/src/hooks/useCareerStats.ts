import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { getCareerRankTier, type CareerStatsState } from "@shared/stats";
import {
  CAREER_STATS_EVENT,
  getLatestMatchReward,
  getTopPlayedGame,
  loadCareerStats,
  recordMatchIntoCareer,
  subscribeLatestMatchReward,
  type RecordedMatchReward
} from "../utils/careerStats";
import { extractMatchTelemetry } from "../utils/matchStatExtractor";
import type { RoomSnapshot } from "@shared/protocol";
import type { GuestProfile } from "../utils/profile";

export async function syncCareerStatsToCloud(
  profile: GuestProfile,
  stats: CareerStatsState,
  coins: number
): Promise<void> {
  if (typeof fetch === "undefined") return;
  try {
    await fetch("/api/stats/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        playerId: profile.playerId,
        name: profile.name,
        avatar: profile.avatar,
        avatarUrl: profile.avatarUrl.startsWith("data:")
          ? "/assets/avatars/avatar-default.jpg"
          : profile.avatarUrl,
        equippedFrame: profile.equippedFrame ?? "default",
        totalWins: stats.totalWins,
        totalGames: stats.totalGames,
        totalPoints: stats.totalPoints,
        bestStreak: stats.bestStreak,
        coins,
        topGame: getTopPlayedGame(stats),
        perGame: stats.perGame
      })
    });
  } catch {
    // Offline fallback
  }
}

export function useCareerStats() {
  const [stats, setStats] = useState<CareerStatsState>(loadCareerStats);

  useEffect(() => {
    const refresh = () => setStats(loadCareerStats());
    window.addEventListener(CAREER_STATS_EVENT, refresh);
    return () => window.removeEventListener(CAREER_STATS_EVENT, refresh);
  }, []);

  const recordFinishedMatch = useCallback(
    (snapshot: RoomSnapshot): { stats: CareerStatsState; reward: RecordedMatchReward | null } => {
      const telemetry = extractMatchTelemetry(snapshot);
      if (!telemetry) {
        return { stats: loadCareerStats(), reward: null };
      }
      const res = recordMatchIntoCareer(telemetry);
      setStats(res.stats);
      return res;
    },
    []
  );

  const rank = getCareerRankTier(stats.xp);

  return {
    stats,
    rank,
    topGame: getTopPlayedGame(stats),
    recordFinishedMatch
  };
}

export function useLastMatchReward(): RecordedMatchReward | null {
  return useSyncExternalStore(
    subscribeLatestMatchReward,
    getLatestMatchReward,
    () => null
  );
}
