import { useCallback, useEffect, useMemo, useState } from "react";
import type { GameId } from "@shared/engine";
import {
  FRIENDS_UPDATED_EVENT,
  localFriendService,
  type ActivityType,
  type FriendActivity,
  type FriendRequest
} from "../services/friendService";
import { CAREER_STATS_EVENT, loadCareerStats } from "../utils/careerStats";

export interface DashboardNotification {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  actionType: "friends" | "games" | "room";
}

const WALLET_KEY = "gamigo_coins_v1";
const COINS_UPDATED_EVENT = "gamigo:coins-updated";
const ACTIVITY_KEY = "gamigo_activity_v1";
const ACTIVITY_UPDATED_EVENT = "gamigo:activity-updated";
const SPIN_DATE_KEY = "gamigo_daily_spin_date_v1";
const MISSIONS_KEY = "gamigo_daily_missions_v1";

export const SPIN_PRIZES = [100, 150, 250, 400, 500, 750] as const;

export interface DailyMission {
  id: string;
  title: string;
  reward: number;
  progress: number;
  target: number;
  claimed: boolean;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function startOfTodayMs(dayKey: string): number {
  return new Date(`${dayKey}T00:00:00`).getTime();
}

function loadClaimedMissions(): string[] {
  try {
    const raw = localStorage.getItem(MISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { date?: string; ids?: string[] };
    return parsed.date === todayKey() && Array.isArray(parsed.ids) ? parsed.ids : [];
  } catch {
    return [];
  }
}

const LEGACY_MOCK_ACTIVITY_IDS = new Set(["act_1", "act_2", "act_3"]);

function loadCoins(): number {
  try {
    const raw = localStorage.getItem(WALLET_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0) return n;
    }
  } catch {
    // Ignore
  }
  return 1250;
}

export function applySyncedCoins(coins: number): void {
  const safe = Math.max(0, Math.floor(coins));
  try {
    localStorage.setItem(WALLET_KEY, String(safe));
    window.dispatchEvent(new CustomEvent(COINS_UPDATED_EVENT));
  } catch {
    // Ignore storage issues
  }
}

function loadActivities(): FriendActivity[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FriendActivity[];
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => !LEGACY_MOCK_ACTIVITY_IDS.has(item.id));
      }
    }
  } catch {
    // Ignore
  }
  return [];
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function useDashboard() {
  const [coins, setCoins] = useState<number>(loadCoins);
  const [activities, setActivities] = useState<FriendActivity[]>(loadActivities);
  const [lastSpinDate, setLastSpinDate] = useState<string>(() => {
    try {
      return localStorage.getItem(SPIN_DATE_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [claimedMissionIds, setClaimedMissionIds] = useState<string[]>(loadClaimedMissions);
  const [todayMatchWins, setTodayMatchWins] = useState<number>(() => {
    const startOfDay = new Date(`${todayKey()}T00:00:00`).getTime();
    return loadCareerStats().history.filter((m) => m.won && m.endedAt >= startOfDay).length;
  });
  const [todayDeductionGames, setTodayDeductionGames] = useState<number>(() => {
    const startOfDay = new Date(`${todayKey()}T00:00:00`).getTime();
    return loadCareerStats().history.filter(
      (m) =>
        m.endedAt >= startOfDay &&
        (m.game === "imposter" ||
          m.game === "spyfall" ||
          m.game === "werewolf" ||
          m.game === "mafia")
    ).length;
  });

  useEffect(() => {
    const syncCoins = () => setCoins(loadCoins());
    const syncAct = () => setActivities(loadActivities());
    const syncWins = () => {
      const startOfDay = new Date(`${todayKey()}T00:00:00`).getTime();
      const hist = loadCareerStats().history;
      setTodayMatchWins(hist.filter((m) => m.won && m.endedAt >= startOfDay).length);
      setTodayDeductionGames(
        hist.filter(
          (m) =>
            m.endedAt >= startOfDay &&
            (m.game === "imposter" ||
              m.game === "spyfall" ||
              m.game === "werewolf" ||
              m.game === "mafia")
        ).length
      );
    };
    window.addEventListener(COINS_UPDATED_EVENT, syncCoins);
    window.addEventListener(ACTIVITY_UPDATED_EVENT, syncAct);
    window.addEventListener(CAREER_STATS_EVENT, syncWins);
    return () => {
      window.removeEventListener(COINS_UPDATED_EVENT, syncCoins);
      window.removeEventListener(ACTIVITY_UPDATED_EVENT, syncAct);
      window.removeEventListener(CAREER_STATS_EVENT, syncWins);
    };
  }, []);
  const [pendingRequests, setPendingRequests] = useState<FriendRequest[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);

  useEffect(() => {
    let mounted = true;
    const refreshRequests = () => {
      void localFriendService.getRequests().then((reqs) => {
        if (mounted) setPendingRequests(reqs);
      });
    };
    refreshRequests();
    window.addEventListener(FRIENDS_UPDATED_EVENT, refreshRequests);
    return () => {
      mounted = false;
      window.removeEventListener(FRIENDS_UPDATED_EVENT, refreshRequests);
    };
  }, []);

  const canSpinToday = lastSpinDate !== todayKey();

  const notifications = useMemo<DashboardNotification[]>(() => {
    const items: DashboardNotification[] = [];
    for (const req of pendingRequests) {
      const id = `freq_${req.id}`;
      items.push({
        id,
        title: "Friend Request",
        body: `${req.username} wants to connect with you on Gamigo.`,
        createdAt: req.createdAt,
        read: readNotifIds.includes(id),
        actionType: "friends"
      });
    }
    if (canSpinToday) {
      const id = `daily_spin_${todayKey()}`;
      items.push({
        id,
        title: "Daily Spin Available",
        body: "Spin the Daily Wheel in your Wallet to claim free coins.",
        createdAt: startOfTodayMs(todayKey()),
        read: readNotifIds.includes(id),
        actionType: "room"
      });
    }
    return items;
  }, [pendingRequests, canSpinToday, readNotifIds]);

  const addCoins = useCallback((delta: number) => {
    setCoins((prev) => {
      const next = Math.max(0, prev + delta);
      try {
        localStorage.setItem(WALLET_KEY, String(next));
        window.dispatchEvent(new CustomEvent(COINS_UPDATED_EVENT));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const logActivity = useCallback(
    (entry: {
      userId: string;
      username: string;
      avatar: string;
      type: ActivityType;
      game?: GameId;
      description: string;
    }) => {
      setActivities((prev) => {
        const next: FriendActivity[] = [
          {
            id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            ...entry,
            createdAt: Date.now()
          },
          ...prev.slice(0, 19)
        ];
        try {
          localStorage.setItem(ACTIVITY_KEY, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent(ACTIVITY_UPDATED_EVENT));
        } catch {
          // Ignore
        }
        return next;
      });
    },
    []
  );

  const markAllRead = useCallback(() => {
    setReadNotifIds((prev) => Array.from(new Set([...prev, ...notifications.map((n) => n.id)])));
  }, [notifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const spinDailyWheel = useCallback((): { index: number; prize: number } | null => {
    const today = todayKey();
    if (lastSpinDate === today) return null;
    const index = Math.floor(Math.random() * SPIN_PRIZES.length);
    const prize = SPIN_PRIZES[index]!;
    setLastSpinDate(today);
    try {
      localStorage.setItem(SPIN_DATE_KEY, today);
    } catch {
      // Ignore
    }
    addCoins(prize);
    return { index, prize };
  }, [lastSpinDate, addCoins]);

  const startOfDay = new Date(`${todayKey()}T00:00:00`).getTime();
  const todayRoomsPlayed = activities.filter(
    (a) => a.createdAt >= startOfDay && a.type === "room_join"
  ).length;

  const missions: DailyMission[] = [
    {
      id: "play_1",
      title: "Create or Join 1 Room",
      reward: 150,
      progress: Math.min(1, todayRoomsPlayed),
      target: 1,
      claimed: claimedMissionIds.includes("play_1")
    },
    {
      id: "play_3",
      title: "Play 3 Sessions Today",
      reward: 350,
      progress: Math.min(3, todayRoomsPlayed),
      target: 3,
      claimed: claimedMissionIds.includes("play_3")
    },
    {
      id: "win_1",
      title: "Win 1 Match Today",
      reward: 200,
      progress: Math.min(1, todayMatchWins),
      target: 1,
      claimed: claimedMissionIds.includes("win_1")
    },
    {
      id: "deduction_1",
      title: "Play 1 Social Deduction Round",
      reward: 250,
      progress: Math.min(1, todayDeductionGames),
      target: 1,
      claimed: claimedMissionIds.includes("deduction_1")
    },
    {
      id: "daily_spin",
      title: "Spin the Daily Wheel",
      reward: 100,
      progress: canSpinToday ? 0 : 1,
      target: 1,
      claimed: claimedMissionIds.includes("daily_spin")
    }
  ];

  const claimMission = useCallback(
    (id: string) => {
      const m = missions.find((item) => item.id === id);
      if (!m || m.claimed || m.progress < m.target) return;
      const next = [...claimedMissionIds, id];
      setClaimedMissionIds(next);
      try {
        localStorage.setItem(
          MISSIONS_KEY,
          JSON.stringify({ date: todayKey(), ids: next })
        );
      } catch {
        // Ignore
      }
      addCoins(m.reward);
    },
    [missions, claimedMissionIds, addCoins]
  );

  return {
    coins,
    addCoins,
    activities,
    logActivity,
    notifications,
    unreadCount,
    markAllRead,
    canSpinToday,
    spinDailyWheel,
    missions,
    claimMission
  };
}
