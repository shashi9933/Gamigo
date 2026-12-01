import { useCallback, useState } from "react";
import type { GameId } from "@shared/engine";
import type { ActivityType, FriendActivity } from "../services/friendService";

export interface DashboardNotification {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  actionType: "friends" | "games" | "room";
}

const WALLET_KEY = "gamigo_coins_v1";
const ACTIVITY_KEY = "gamigo_activity_v1";

const DEFAULT_ACTIVITIES: FriendActivity[] = [
  {
    id: "act_1",
    userId: "fr_rohan",
    username: "Rohan",
    avatar: "/assets/avatars/avatar-boy-01.jpg",
    type: "uno_win",
    game: "uno",
    description: "won a UNO match!",
    createdAt: Date.now() - 2 * 60_000
  },
  {
    id: "act_2",
    userId: "fr_priya",
    username: "Priya",
    avatar: "/assets/avatars/avatar-girl-01.jpg",
    type: "poker_join",
    game: "poker",
    description: "joined a Poker room",
    createdAt: Date.now() - 5 * 60_000
  },
  {
    id: "act_3",
    userId: "fr_aman",
    username: "Aman",
    avatar: "/assets/avatars/avatar-boy-02.jpg",
    type: "wordle_solve",
    game: "wordle",
    description: "solved the Wordle!",
    createdAt: Date.now() - 8 * 60_000
  }
];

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

function loadActivities(): FriendActivity[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FriendActivity[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore
  }
  return DEFAULT_ACTIVITIES;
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
  const [notifications, setNotifications] = useState<DashboardNotification[]>([
    {
      id: "n_1",
      title: "New Friend Request",
      body: "Kavya wants to play UNO & Poker with you.",
      createdAt: Date.now() - 4 * 60_000,
      read: false,
      actionType: "friends"
    },
    {
      id: "n_2",
      title: "Room Invite",
      body: "Priya opened a Texas Hold'em table.",
      createdAt: Date.now() - 9 * 60_000,
      read: false,
      actionType: "games"
    },
    {
      id: "n_3",
      title: "Daily Bonus Ready",
      body: "Claim +250 Gamigo Coins in your wallet!",
      createdAt: Date.now() - 25 * 60_000,
      read: false,
      actionType: "room"
    }
  ]);

  const addCoins = useCallback((delta: number) => {
    setCoins((prev) => {
      const next = Math.max(0, prev + delta);
      try {
        localStorage.setItem(WALLET_KEY, String(next));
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
        } catch {
          // Ignore
        }
        return next;
      });
    },
    []
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return {
    coins,
    addCoins,
    activities,
    logActivity,
    notifications,
    unreadCount,
    markAllRead
  };
}
