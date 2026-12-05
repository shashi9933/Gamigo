// @ts-expect-error node:sqlite is available in Vitest Node runtime without @types/node in tsconfig
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
  getHubChannelFeed,
  getHubClubs,
  getHubLfgPlayers,
  getHubPlayerProfile,
  getOpenPublicRooms,
  handleHubClubAction,
  postHubChannelMessage,
  syncHubPresence,
  upsertHubCareerStats
} from "./hub";

function createTestSqlStorage(): SqlStorage {
  const db = new DatabaseSync(":memory:");
  return {
    exec<T extends Record<string, SqlStorageValue>>(
      query: string,
      ...bindings: unknown[]
    ) {
      const stmt = db.prepare(query);
      const trimmed = query.trimStart().toUpperCase();
      if (trimmed.startsWith("SELECT")) {
        const rows = stmt.all(...(bindings as never[])) as T[];
        return {
          toArray: () => rows
        } as SqlStorageCursor<T>;
      }
      stmt.run(...(bindings as never[]));
      return {
        toArray: () => [] as T[]
      } as SqlStorageCursor<T>;
    }
  } as unknown as SqlStorage;
}

describe("Hub Presence Avatar Persistence", () => {
  it("preserves each player's custom avatarUrl across omitted heartbeat updates", () => {
    const sql = createTestSqlStorage();

    syncHubPresence(sql, {
      playerId: "p_alice",
      name: "Alice",
      avatar: "😎",
      avatarUrl: "/assets/avatars/avatar-girl-01.jpg",
      color: "#ec4899",
      status: "online"
    });

    syncHubPresence(sql, {
      playerId: "p_bob",
      name: "Bob",
      avatar: "🦊",
      avatarUrl: "/api/avatar/db/av_bob123",
      color: "#6366f1",
      status: "online"
    });

    // Simulate routine heartbeats where avatarUrl is omitted
    syncHubPresence(sql, {
      playerId: "p_alice",
      name: "Alice",
      avatar: "😎",
      color: "#ec4899",
      status: "in-room",
      roomCode: "ROOM1",
      friendIds: ["p_bob"]
    });

    const bobFollowup = syncHubPresence(sql, {
      playerId: "p_bob",
      name: "Bob",
      avatar: "🦊",
      color: "#6366f1",
      status: "in-game",
      roomCode: "ROOM1",
      friendIds: ["p_alice"]
    });

    expect(bobFollowup.presences).toHaveLength(1);
    expect(bobFollowup.presences[0]?.avatar).toBe("/assets/avatars/avatar-girl-01.jpg");

    const aliceCheck = syncHubPresence(sql, {
      playerId: "p_alice",
      name: "Alice",
      avatar: "😎",
      color: "#ec4899",
      status: "in-room",
      roomCode: "ROOM1",
      friendIds: ["p_bob"]
    });
    expect(aliceCheck.presences[0]?.avatar).toBe("/api/avatar/db/av_bob123");

    // Profile lookup must retain Bob's distinct avatar
    const bobProfile = getHubPlayerProfile(sql, "p_bob");
    expect(bobProfile?.avatarUrl).toBe("/api/avatar/db/av_bob123");

    // Explicit avatar change updates cleanly and persists across omitted heartbeats
    syncHubPresence(sql, {
      playerId: "p_alice",
      name: "Alice",
      avatar: "😎",
      avatarUrl: "/assets/avatars/avatar-fox.svg",
      color: "#ec4899",
      status: "online"
    });
    const bobAfterAliceChange = syncHubPresence(sql, {
      playerId: "p_bob",
      name: "Bob",
      avatar: "🦊",
      color: "#6366f1",
      status: "online",
      friendIds: ["p_alice"]
    });
    expect(bobAfterAliceChange.presences[0]?.avatar).toBe("/assets/avatars/avatar-fox.svg");
  });

  it("falls back to career stats avatar when presence was created without an avatar", () => {
    const sql = createTestSqlStorage();

    upsertHubCareerStats(sql, {
      playerId: "p_charlie",
      name: "Charlie",
      avatar: "🐼",
      avatarUrl: "/assets/avatars/avatar-panda.svg",
      totalWins: 3,
      totalGames: 5,
      totalPoints: 250,
      bestStreak: 2,
      coins: 1500
    });

    syncHubPresence(sql, {
      playerId: "p_charlie",
      name: "Charlie",
      avatar: "🐼",
      color: "#10b981",
      status: "online"
    });

    const profile = getHubPlayerProfile(sql, "p_charlie");
    expect(profile?.avatarUrl).toBe("/assets/avatars/avatar-panda.svg");
  });

  it("returns only fresh non-full public open lobbies from getOpenPublicRooms", () => {
    const sql = createTestSqlStorage();

    syncHubPresence(sql, {
      playerId: "p_open",
      name: "OpenHost",
      avatar: "😎",
      color: "#ec4899",
      status: "in-room",
      roomCode: "OPEN11",
      game: "uno",
      roomPhase: "lobby",
      isHost: true,
      isPublic: true,
      playerCount: 2,
      maxPlayers: 6
    });

    syncHubPresence(sql, {
      playerId: "p_priv",
      name: "PrivHost",
      avatar: "🔒",
      color: "#6366f1",
      status: "in-room",
      roomCode: "PRIV22",
      game: "poker",
      roomPhase: "lobby",
      isHost: true,
      isPublic: false,
      playerCount: 2,
      maxPlayers: 6
    });

    syncHubPresence(sql, {
      playerId: "p_full",
      name: "FullHost",
      avatar: "🎲",
      color: "#10b981",
      status: "in-room",
      roomCode: "FULL33",
      game: "ludo",
      roomPhase: "lobby",
      isHost: true,
      isPublic: true,
      playerCount: 4,
      maxPlayers: 4
    });

    const rooms = getOpenPublicRooms(sql, "p_viewer");
    expect(rooms).toHaveLength(1);
    expect(rooms[0]?.roomCode).toBe("OPEN11");
    expect(rooms[0]?.game).toBe("uno");
    expect(rooms[0]?.playerCount).toBe(2);
  });

  it("syncs live room seats in community channels, tracks LFG beacons, and manages club approvals", () => {
    const sql = createTestSqlStorage();

    syncHubPresence(sql, {
      playerId: "p_host",
      name: "HostPro",
      avatar: "🎭",
      color: "#ec4899",
      status: "in-room",
      roomCode: "MAF999",
      game: "mafia",
      roomPhase: "lobby",
      isHost: true,
      isPublic: true,
      requireApproval: true,
      playerCount: 5,
      maxPlayers: 8
    });

    syncHubPresence(sql, {
      playerId: "p_lfg",
      name: "ReadySam",
      avatar: "🎮",
      color: "#22d3ee",
      status: "online",
      lfgTag: "Mafia / Imposter · Mic On",
      lfgCategory: "deduction"
    });

    upsertHubCareerStats(sql, {
      playerId: "p_lfg",
      name: "ReadySam",
      avatar: "🎮",
      avatarUrl: "/assets/avatars/avatar-default.jpg",
      totalWins: 14,
      totalGames: 22,
      totalPoints: 1850,
      bestStreak: 4,
      coins: 1500
    });

    const postRes = postHubChannelMessage(sql, {
      channelId: "deduction",
      kind: "lfg_room",
      authorId: "p_host",
      authorName: "HostPro",
      authorAvatar: "/assets/avatars/avatar-default.jpg",
      text: "Need 3 more for Mafia with voice!",
      roomCode: "MAF999",
      game: "mafia",
      maxPlayers: 8,
      requireApproval: true
    });
    expect(postRes.ok).toBe(true);

    const feed = getHubChannelFeed(sql, "deduction");
    expect(feed).toHaveLength(1);
    expect(feed[0]?.liveRoomOpen).toBe(true);
    expect(feed[0]?.livePlayerCount).toBe(5);
    expect(feed[0]?.liveMaxPlayers).toBe(8);
    expect(feed[0]?.requireApproval).toBe(true);

    const lfg = getHubLfgPlayers(sql, "p_host");
    expect(lfg).toHaveLength(1);
    expect(lfg[0]?.lfgTag).toBe("Mafia / Imposter · Mic On");
    expect(lfg[0]?.totalWins).toBe(14);

    // Club request-to-join & approval flow
    const created = handleHubClubAction(sql, {
      action: "create",
      playerId: "p_host",
      name: "HostPro",
      avatar: "/assets/avatars/avatar-default.jpg",
      clubName: "Midnight Mafia",
      emoji: "🕶️",
      description: "Daily 8-player Mafia & Imposter lobbies",
      category: "deduction",
      joinMode: "request"
    });
    expect(created.ok).toBe(true);
    expect(created.clubId).toBeTruthy();

    const joinReq = handleHubClubAction(sql, {
      action: "join",
      clubId: created.clubId!,
      playerId: "p_lfg",
      name: "ReadySam",
      avatar: "/assets/avatars/avatar-default.jpg",
      note: "I have mic!"
    });
    expect(joinReq.status).toBe("pending");

    const ownerClubs = getHubClubs(sql, "p_host");
    expect(ownerClubs[0]?.pendingRequests).toHaveLength(1);
    expect(ownerClubs[0]?.pendingRequests[0]?.note).toBe("I have mic!");

    const approved = handleHubClubAction(sql, {
      action: "respond_request",
      requestId: ownerClubs[0]!.pendingRequests[0]!.id,
      viewerId: "p_host",
      accept: true
    });
    expect(approved.status).toBe("accepted");

    const updatedClubs = getHubClubs(sql, "p_lfg");
    expect(updatedClubs[0]?.isMember).toBe(true);
    expect(updatedClubs[0]?.memberCount).toBe(2);
  });
});
