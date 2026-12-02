import type { GameId } from "@shared/engine";

export type FriendStatus = "online" | "offline" | "in-game";
export type FriendRequestStatus = "pending" | "accepted" | "rejected" | "cancelled";
export type ActivityType =
  | "uno_win"
  | "poker_join"
  | "wordle_solve"
  | "friend_request"
  | "room_join"
  | "game_invitation";

export interface Friend {
  id: string;
  username: string;
  avatar: string;
  friendCode: string;
  status: FriendStatus;
  currentGame?: GameId;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  username: string;
  avatar: string;
  createdAt: number;
}

export interface FriendActivity {
  id: string;
  userId: string;
  username: string;
  avatar: string;
  type: ActivityType;
  game?: GameId;
  description: string;
  createdAt: number;
}

export interface FriendService {
  getFriends(): Promise<Friend[]>;
  getRequests(): Promise<FriendRequest[]>;
  getSuggestedPlayers(): Promise<Friend[]>;
  searchFriends(query: string): Promise<Friend[]>;
  sendRequest(userId: string): Promise<void>;
  cancelOutgoingRequest(userId: string): Promise<void>;
  acceptRequest(requestId: string): Promise<void>;
  rejectRequest(requestId: string): Promise<void>;
  removeFriend(userId: string): Promise<void>;
  receiveRoomFriendRequest(player: { id: string; username: string; avatar: string }): Promise<void>;
  upsertRoomFriend(player: { id: string; username: string; avatar: string }): Promise<void>;
}

const STORAGE_KEY = "gamigo_social_demo_v1";

interface SocialStore {
  friends: Friend[];
  requests: FriendRequest[];
  outgoingIds: string[];
}

const INITIAL_FRIENDS: Friend[] = [
  {
    id: "fr_rohan",
    username: "Rohan",
    avatar: "/assets/avatars/avatar-boy-01.jpg",
    friendCode: "GAMIGO-4821",
    status: "online"
  },
  {
    id: "fr_priya",
    username: "Priya",
    avatar: "/assets/avatars/avatar-girl-01.jpg",
    friendCode: "GAMIGO-7392",
    status: "in-game",
    currentGame: "poker"
  },
  {
    id: "fr_aman",
    username: "Aman",
    avatar: "/assets/avatars/avatar-boy-02.jpg",
    friendCode: "GAMIGO-1954",
    status: "online"
  }
];

const INITIAL_REQUESTS: FriendRequest[] = [
  {
    id: "req_1",
    fromUserId: "fr_kavya",
    username: "Kavya",
    avatar: "/assets/avatars/avatar-girl-01.jpg",
    createdAt: Date.now() - 4 * 60_000
  },
  {
    id: "req_2",
    fromUserId: "fr_dev",
    username: "DevX",
    avatar: "/assets/avatars/avatar-boy-02.jpg",
    createdAt: Date.now() - 18 * 60_000
  }
];

const SUGGESTED_DIRECTORY: Friend[] = [
  {
    id: "sug_1",
    username: "PlayerOne",
    avatar: "/assets/avatars/avatar-boy-01.jpg",
    friendCode: "GAMIGO-8810",
    status: "online"
  },
  {
    id: "sug_2",
    username: "GamerX",
    avatar: "/assets/avatars/avatar-boy-02.jpg",
    friendCode: "GAMIGO-5509",
    status: "in-game",
    currentGame: "uno"
  },
  {
    id: "sug_3",
    username: "ZaraPlay",
    avatar: "/assets/avatars/avatar-girl-01.jpg",
    friendCode: "GAMIGO-3142",
    status: "offline"
  }
];

function loadStore(): SocialStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SocialStore;
      if (Array.isArray(parsed.friends) && Array.isArray(parsed.requests)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  return {
    friends: INITIAL_FRIENDS,
    requests: INITIAL_REQUESTS,
    outgoingIds: []
  };
}

export const FRIENDS_UPDATED_EVENT = "gamigo:friends-updated";

function saveStore(store: SocialStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent(FRIENDS_UPDATED_EVENT));
  } catch {
    // Ignore storage failures
  }
}

/**
 * Local client-side friend service preview.
 * Real cross-device presence & friendships require a persistent backend service.
 */
export const localFriendService: FriendService & {
  getOutgoingIds(): string[];
} = {
  getOutgoingIds() {
    return loadStore().outgoingIds;
  },

  async getFriends() {
    return loadStore().friends;
  },

  async getRequests() {
    return loadStore().requests;
  },

  async getSuggestedPlayers() {
    const store = loadStore();
    const existingIds = new Set(store.friends.map((f) => f.id));
    return SUGGESTED_DIRECTORY.filter((p) => !existingIds.has(p.id));
  },

  async searchFriends(query: string) {
    const q = query.trim().toLowerCase();
    const store = loadStore();
    const all = [...SUGGESTED_DIRECTORY, ...store.friends];
    if (!q) return SUGGESTED_DIRECTORY;
    return all.filter(
      (f) =>
        f.username.toLowerCase().includes(q) ||
        f.friendCode.toLowerCase().includes(q)
    );
  },

  async sendRequest(userId: string) {
    const store = loadStore();
    if (!store.outgoingIds.includes(userId)) {
      store.outgoingIds = [...store.outgoingIds, userId];
      saveStore(store);
    }
  },

  async cancelOutgoingRequest(userId: string) {
    const store = loadStore();
    store.outgoingIds = store.outgoingIds.filter((id) => id !== userId);
    saveStore(store);
  },

  async acceptRequest(requestId: string) {
    const store = loadStore();
    const req = store.requests.find((r) => r.id === requestId);
    if (!req) return;
    store.requests = store.requests.filter((r) => r.id !== requestId);
    if (!store.friends.some((f) => f.id === req.fromUserId)) {
      store.friends = [
        {
          id: req.fromUserId,
          username: req.username,
          avatar: req.avatar,
          friendCode: `GAMIGO-${Math.floor(1000 + Math.random() * 8999)}`,
          status: "online"
        },
        ...store.friends
      ];
    }
    saveStore(store);
  },

  async rejectRequest(requestId: string) {
    const store = loadStore();
    store.requests = store.requests.filter((r) => r.id !== requestId);
    saveStore(store);
  },

  async removeFriend(userId: string) {
    const store = loadStore();
    store.friends = store.friends.filter((f) => f.id !== userId);
    saveStore(store);
  },

  async receiveRoomFriendRequest(player: { id: string; username: string; avatar: string }) {
    const store = loadStore();
    if (store.friends.some((f) => f.id === player.id)) return;
    if (store.requests.some((r) => r.fromUserId === player.id)) return;
    store.requests = [
      {
        id: `room_req_${player.id}`,
        fromUserId: player.id,
        username: player.username,
        avatar: player.avatar,
        createdAt: Date.now()
      },
      ...store.requests
    ];
    saveStore(store);
  },

  async upsertRoomFriend(player: { id: string; username: string; avatar: string }) {
    const store = loadStore();
    store.requests = store.requests.filter((r) => r.fromUserId !== player.id);
    store.outgoingIds = store.outgoingIds.filter((id) => id !== player.id);
    const existing = store.friends.find((f) => f.id === player.id);
    if (existing) {
      store.friends = store.friends.map((f) =>
        f.id === player.id
          ? { ...f, username: player.username, avatar: player.avatar, status: "online" }
          : f
      );
    } else {
      store.friends = [
        {
          id: player.id,
          username: player.username,
          avatar: player.avatar,
          friendCode: `GAMIGO-${Math.floor(1000 + Math.random() * 8999)}`,
          status: "online"
        },
        ...store.friends
      ];
    }
    saveStore(store);
  }
};
