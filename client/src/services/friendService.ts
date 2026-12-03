import type { GameId } from "@shared/engine";
import { loadProfile, type GuestProfile } from "../utils/profile";

export type FriendStatus = "online" | "offline" | "in-room" | "in-game";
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
  roomCode?: string;
  roomPhase?: string;
  playerCount?: number;
  maxPlayers?: number;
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

export interface IncomingRoomSignal {
  id: string;
  kind: "room_invite" | "join_accepted" | "join_rejected";
  fromId: string;
  fromName: string;
  fromAvatar: string;
  toId: string;
  roomCode: string;
  game?: GameId;
  createdAt: number;
}

export interface FriendService {
  getFriends(): Promise<Friend[]>;
  getRequests(): Promise<FriendRequest[]>;
  getSuggestedPlayers(): Promise<Friend[]>;
  searchFriends(query: string, viewerId?: string): Promise<Friend[]>;
  sendRequest(userId: string, viewer?: GuestProfile): Promise<void>;
  cancelOutgoingRequest(userId: string, viewerId?: string): Promise<void>;
  acceptRequest(requestId: string, viewerId?: string): Promise<void>;
  rejectRequest(requestId: string, viewerId?: string): Promise<void>;
  removeFriend(userId: string, viewerId?: string): Promise<void>;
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

export function applyServerSocialSnapshot(payload: {
  presences?: Friend[];
  hubFriendIds?: string[];
  incomingRequests?: FriendRequest[];
  outgoingIds?: string[];
}): void {
  const store = loadStore();
  let changed = false;

  const presenceMap = new Map<string, Friend>();
  for (const p of payload.presences ?? []) {
    presenceMap.set(p.id, p);
  }

  // Merge live presence updates for existing friends & add any confirmed hub friends
  const nextFriendsMap = new Map<string, Friend>();
  for (const f of store.friends) {
    const live = presenceMap.get(f.id);
    if (live) {
      const merged: Friend = {
        ...f,
        username: live.username || f.username,
        avatar: live.avatar || f.avatar,
        friendCode: live.friendCode || f.friendCode,
        status: live.status,
        currentGame: live.currentGame,
        roomCode: live.roomCode,
        roomPhase: live.roomPhase,
        playerCount: live.playerCount,
        maxPlayers: live.maxPlayers
      };
      if (JSON.stringify(merged) !== JSON.stringify(f)) changed = true;
      nextFriendsMap.set(f.id, merged);
    } else {
      nextFriendsMap.set(f.id, f);
    }
  }

  for (const hubId of payload.hubFriendIds ?? []) {
    if (!nextFriendsMap.has(hubId)) {
      const live = presenceMap.get(hubId);
      nextFriendsMap.set(
        hubId,
        live ?? {
          id: hubId,
          username: hubId.slice(0, 12),
          avatar: "/assets/avatars/avatar-default.jpg",
          friendCode: `GAMIGO-${hubId.replace(/^p_/, "").slice(0, 5).toUpperCase()}`,
          status: "offline"
        }
      );
      changed = true;
    }
  }

  // Merge incoming friend requests from server (keeping local demo requests)
  const nextReqMap = new Map<string, FriendRequest>();
  for (const r of store.requests) {
    if (!r.id.startsWith("frq_")) {
      nextReqMap.set(r.id, r);
    }
  }
  for (const srvReq of payload.incomingRequests ?? []) {
    if (!nextFriendsMap.has(srvReq.fromUserId)) {
      nextReqMap.set(srvReq.id, srvReq);
    }
  }
  const nextReqs = Array.from(nextReqMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  if (JSON.stringify(nextReqs) !== JSON.stringify(store.requests)) {
    changed = true;
  }

  const nextOutgoing = Array.from(
    new Set([...store.outgoingIds.filter((id) => id.startsWith("sug_") || id.startsWith("fr_")), ...(payload.outgoingIds ?? [])])
  ).filter((id) => !nextFriendsMap.has(id));
  if (JSON.stringify(nextOutgoing) !== JSON.stringify(store.outgoingIds)) {
    changed = true;
  }

  if (changed) {
    saveStore({
      friends: Array.from(nextFriendsMap.values()),
      requests: nextReqs,
      outgoingIds: nextOutgoing
    });
  }
}

export async function askToJoinFriendRoom(
  roomCode: string,
  profile: GuestProfile
): Promise<{
  ok: boolean;
  status?: "pending" | "accepted" | "already_in_room" | "empty_room";
  game?: GameId;
}> {
  try {
    const res = await fetch("/api/social/join-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomCode,
        playerId: profile.playerId,
        name: profile.name,
        avatar: profile.avatar,
        avatarUrl: profile.avatarUrl.startsWith("data:")
          ? "/assets/avatars/avatar-default.jpg"
          : profile.avatarUrl,
        color: profile.color
      })
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as {
      ok: boolean;
      status?: "pending" | "accepted" | "already_in_room" | "empty_room";
      game?: GameId;
    };
  } catch {
    return { ok: false };
  }
}

export async function sendRoomInviteToFriend(
  profile: GuestProfile,
  toFriendId: string,
  roomCode: string,
  game?: GameId
): Promise<boolean> {
  try {
    const res = await fetch("/api/social/room-invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromId: profile.playerId,
        fromName: profile.name,
        fromAvatar: profile.avatarUrl.slice(0, 35_000),
        toId: toFriendId,
        roomCode,
        game
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function ackRoomSignals(viewerId: string, signalIds: string[]): Promise<void> {
  if (signalIds.length === 0) return;
  try {
    await fetch("/api/social/signal-ack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ viewerId, signalIds })
    });
  } catch {
    // Ignore offline errors
  }
}

export const localFriendService: FriendService & {
  getOutgoingIds(): string[];
  getLocalFriendIds(): string[];
} = {
  getOutgoingIds() {
    return loadStore().outgoingIds;
  },

  getLocalFriendIds() {
    return loadStore().friends.map((f) => f.id);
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
    try {
      const res = await fetch("/api/social/search?q=");
      if (res.ok) {
        const data = (await res.json()) as { players?: Friend[] };
        if (Array.isArray(data.players) && data.players.length > 0) {
          const merged = new Map<string, Friend>();
          for (const p of data.players) {
            if (!existingIds.has(p.id)) merged.set(p.id, p);
          }
          for (const s of SUGGESTED_DIRECTORY) {
            if (!existingIds.has(s.id) && !merged.has(s.id)) merged.set(s.id, s);
          }
          return Array.from(merged.values());
        }
      }
    } catch {
      // Offline fallback
    }
    return SUGGESTED_DIRECTORY.filter((p) => !existingIds.has(p.id));
  },

  async searchFriends(query: string, viewerId = "") {
    const q = query.trim().toLowerCase();
    const store = loadStore();
    const map = new Map<string, Friend>();
    try {
      const res = await fetch(
        `/api/social/search?q=${encodeURIComponent(query)}&viewerId=${encodeURIComponent(viewerId)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { players?: Friend[] };
        for (const p of data.players ?? []) {
          map.set(p.id, p);
        }
      }
    } catch {
      // Offline fallback
    }
    for (const s of SUGGESTED_DIRECTORY) {
      if (!q || s.username.toLowerCase().includes(q) || s.friendCode.toLowerCase().includes(q)) {
        if (!map.has(s.id)) map.set(s.id, s);
      }
    }
    for (const f of store.friends) {
      if (!q || f.username.toLowerCase().includes(q) || f.friendCode.toLowerCase().includes(q)) {
        if (!map.has(f.id)) map.set(f.id, f);
      }
    }
    return Array.from(map.values());
  },

  async sendRequest(userId: string, viewer?: GuestProfile) {
    const store = loadStore();
    if (!store.outgoingIds.includes(userId)) {
      store.outgoingIds = [...store.outgoingIds, userId];
      saveStore(store);
    }
    if (viewer && !userId.startsWith("sug_") && !userId.startsWith("fr_")) {
      try {
        await fetch("/api/social/friend-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send",
            fromId: viewer.playerId,
            fromName: viewer.name,
            fromAvatar: viewer.avatarUrl.slice(0, 35_000),
            toId: userId
          })
        });
      } catch {
        // Offline fallback
      }
    }
  },

  async cancelOutgoingRequest(userId: string, viewerId?: string) {
    const store = loadStore();
    store.outgoingIds = store.outgoingIds.filter((id) => id !== userId);
    saveStore(store);
    if (viewerId) {
      try {
        await fetch("/api/social/friend-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "cancel", fromId: viewerId, toId: userId })
        });
      } catch {
        // Ignore
      }
    }
  },

  async acceptRequest(requestId: string, viewerId?: string) {
    const store = loadStore();
    const req = store.requests.find((r) => r.id === requestId);
    if (req) {
      store.requests = store.requests.filter((r) => r.id !== requestId);
      if (!store.friends.some((f) => f.id === req.fromUserId)) {
        store.friends = [
          {
            id: req.fromUserId,
            username: req.username,
            avatar: req.avatar,
            friendCode: `GAMIGO-${req.fromUserId.replace(/^p_/, "").slice(0, 5).toUpperCase()}`,
            status: "online"
          },
          ...store.friends
        ];
      }
      saveStore(store);
    }
    if (viewerId && req && !req.fromUserId.startsWith("fr_")) {
      try {
        await fetch("/api/social/friend-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            requestId.startsWith("frq_")
              ? { action: "accept", requestId, viewerId }
              : { action: "confirm_pair", fromId: viewerId, toId: req.fromUserId }
          )
        });
      } catch {
        // Ignore
      }
    }
  },

  async rejectRequest(requestId: string, viewerId?: string) {
    const store = loadStore();
    store.requests = store.requests.filter((r) => r.id !== requestId);
    saveStore(store);
    if (viewerId && requestId.startsWith("frq_")) {
      try {
        await fetch("/api/social/friend-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reject", requestId, viewerId })
        });
      } catch {
        // Ignore
      }
    }
  },

  async removeFriend(userId: string, viewerId?: string) {
    const store = loadStore();
    store.friends = store.friends.filter((f) => f.id !== userId);
    saveStore(store);
    if (viewerId) {
      try {
        await fetch("/api/social/friend-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove", fromId: viewerId, toId: userId })
        });
      } catch {
        // Ignore
      }
    }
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
          friendCode: `GAMIGO-${player.id.replace(/^p_/, "").slice(0, 5).toUpperCase()}`,
          status: "online"
        },
        ...store.friends
      ];
    }
    saveStore(store);
    const viewerId = loadProfile().playerId;
    if (viewerId && !player.id.startsWith("fr_") && !player.id.startsWith("bot_")) {
      try {
        await fetch("/api/social/friend-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "confirm_pair",
            fromId: viewerId,
            toId: player.id
          })
        });
      } catch {
        // Ignore offline fallback
      }
    }
  }
};
