// @ts-expect-error node:sqlite is available in Vitest Node runtime without @types/node in tsconfig
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
  getHubPlayerProfile,
  getOpenPublicRooms,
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
});
