import type { GameId } from "../shared/engine";
import type { GlobalLeaderboardEntry } from "../shared/stats";
import { cryptoRandomId } from "../shared/random";

export type PresenceStatus = "online" | "offline" | "in-room" | "in-game";

export interface HubPresenceInput {
  playerId: string;
  name: string;
  avatar: string;
  avatarUrl?: string;
  color: string;
  status: "online" | "in-room" | "in-game";
  roomCode?: string | null;
  game?: GameId | null;
  roomPhase?: string | null;
  isHost?: boolean;
  isPublic?: boolean;
  playerCount?: number;
  maxPlayers?: number;
  friendIds?: string[];
}

export interface OpenPublicRoom {
  roomCode: string;
  game: GameId;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  playerCount: number;
  maxPlayers: number;
  updatedAt: number;
}

export interface HubFriendSnapshot {
  id: string;
  username: string;
  avatar: string;
  friendCode: string;
  status: PresenceStatus;
  currentGame?: GameId;
  roomCode?: string;
  roomPhase?: string;
  playerCount?: number;
  maxPlayers?: number;
}

export interface HubRoomSignal {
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

const PRESENCE_TTL_MS = 45_000;
const SIGNAL_TTL_MS = 3 * 60_000;

export function buildFriendCode(playerId: string): string {
  return `GAMIGO-${playerId.replace(/^p_/, "").slice(0, 5).toUpperCase()}`;
}

export function sanitizeAvatarUrl(url?: string): string {
  if (!url || typeof url !== "string") return "/assets/avatars/avatar-default.jpg";
  if (
    url.startsWith("/assets/") ||
    url.startsWith("/api/avatar/") ||
    url.startsWith("data:image/")
  ) {
    return url.slice(0, 35_000);
  }
  return "/assets/avatars/avatar-default.jpg";
}

const initializedSqls = new WeakSet<SqlStorage>();

export function ensureHubSchema(sql: SqlStorage): void {
  if (initializedSqls.has(sql)) return;
  initializedSqls.add(sql);
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_presence (
      player_id TEXT PRIMARY KEY,
      friend_code TEXT NOT NULL,
      name TEXT NOT NULL,
      avatar TEXT NOT NULL,
      avatar_url TEXT NOT NULL,
      color TEXT NOT NULL,
      status TEXT NOT NULL,
      room_code TEXT,
      game TEXT,
      room_phase TEXT,
      is_host INTEGER NOT NULL DEFAULT 0,
      is_public INTEGER NOT NULL DEFAULT 1,
      player_count INTEGER NOT NULL DEFAULT 0,
      max_players INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    )
  `);
  try {
    sql.exec(`ALTER TABLE hub_presence ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1`);
  } catch {
    // Column already exists on newer tables
  }
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_friend_requests (
      id TEXT PRIMARY KEY,
      from_id TEXT NOT NULL,
      from_name TEXT NOT NULL,
      from_avatar TEXT NOT NULL,
      to_id TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )
  `);
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_friendships (
      player_a TEXT NOT NULL,
      player_b TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (player_a, player_b)
    )
  `);
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_room_signals (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      from_id TEXT NOT NULL,
      from_name TEXT NOT NULL,
      from_avatar TEXT NOT NULL,
      to_id TEXT NOT NULL,
      room_code TEXT NOT NULL,
      game TEXT,
      created_at INTEGER NOT NULL,
      consumed INTEGER NOT NULL DEFAULT 0
    )
  `);
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_career_stats (
      player_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar TEXT NOT NULL,
      avatar_url TEXT NOT NULL,
      equipped_frame TEXT NOT NULL DEFAULT 'default',
      total_wins INTEGER NOT NULL DEFAULT 0,
      total_games INTEGER NOT NULL DEFAULT 0,
      total_points INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      coins INTEGER NOT NULL DEFAULT 1250,
      top_game TEXT,
      per_game_json TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL
    )
  `);
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_avatars (
      id TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )
  `);
}

interface PresenceRow {
  [key: string]: SqlStorageValue;
  player_id: string;
  friend_code: string;
  name: string;
  avatar: string;
  avatar_url: string;
  status: string;
  room_code: string | null;
  game: string | null;
  room_phase: string | null;
  player_count: number;
  max_players: number;
  updated_at: number;
}

function rowToFriendSnapshot(row: PresenceRow, now: number): HubFriendSnapshot {
  const isFresh = now - row.updated_at <= PRESENCE_TTL_MS;
  const rawStatus = row.status as PresenceStatus;
  const status: PresenceStatus = isFresh ? rawStatus : "offline";
  const inRoom = status === "in-room" || status === "in-game";
  return {
    id: row.player_id,
    username: row.name,
    avatar: sanitizeAvatarUrl(row.avatar_url),
    friendCode: row.friend_code,
    status,
    ...(inRoom && row.game ? { currentGame: row.game as GameId } : {}),
    ...(inRoom && row.room_code ? { roomCode: row.room_code } : {}),
    ...(inRoom && row.room_phase ? { roomPhase: row.room_phase } : {}),
    ...(inRoom && row.player_count > 0 ? { playerCount: row.player_count } : {}),
    ...(inRoom && row.max_players > 0 ? { maxPlayers: row.max_players } : {})
  };
}

export function syncHubPresence(sql: SqlStorage, input: HubPresenceInput) {
  ensureHubSchema(sql);
  const now = Date.now();
  const hasExplicitAvatar = Boolean(input.avatarUrl && input.avatarUrl.trim().length > 0);
  const incomingAvatarValue = hasExplicitAvatar ? sanitizeAvatarUrl(input.avatarUrl) : "";

  sql.exec(
    `INSERT INTO hub_presence (
       player_id, friend_code, name, avatar, avatar_url, color,
       status, room_code, game, room_phase, is_host, is_public, player_count, max_players, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(player_id) DO UPDATE SET
       friend_code = excluded.friend_code,
       name = excluded.name,
       avatar = excluded.avatar,
       avatar_url = CASE WHEN excluded.avatar_url != '' THEN excluded.avatar_url ELSE hub_presence.avatar_url END,
       color = excluded.color,
       status = excluded.status,
       room_code = excluded.room_code,
       game = excluded.game,
       room_phase = excluded.room_phase,
       is_host = excluded.is_host,
       is_public = excluded.is_public,
       player_count = excluded.player_count,
       max_players = excluded.max_players,
       updated_at = excluded.updated_at`,
    input.playerId.slice(0, 64),
    buildFriendCode(input.playerId),
    input.name.slice(0, 24),
    input.avatar.slice(0, 16),
    incomingAvatarValue,
    input.color.slice(0, 24),
    input.status,
    input.roomCode ?? null,
    input.game ?? null,
    input.roomPhase ?? null,
    input.isHost ? 1 : 0,
    input.isPublic === false ? 0 : 1,
    Math.max(0, Math.floor(input.playerCount ?? 0)),
    Math.max(0, Math.floor(input.maxPlayers ?? 0)),
    now
  );

  // Collect hub-confirmed friend IDs + requested local friend IDs
  const hubFriendRows = sql
    .exec<{ player_b: string }>(
      `SELECT player_b FROM hub_friendships WHERE player_a = ?`,
      input.playerId
    )
    .toArray();
  const allFriendIds = Array.from(
    new Set([...(input.friendIds ?? []), ...hubFriendRows.map((r) => r.player_b)])
  ).filter((id) => id && id !== input.playerId);

  const presences: HubFriendSnapshot[] = [];
  if (allFriendIds.length > 0) {
    const placeholders = allFriendIds.slice(0, 50).map(() => "?").join(", ");
    const rows = sql
      .exec<PresenceRow>(
        `SELECT player_id, friend_code, name, avatar, avatar_url, status, room_code, game, room_phase, player_count, max_players, updated_at
         FROM hub_presence WHERE player_id IN (${placeholders})`,
        ...allFriendIds.slice(0, 50)
      )
      .toArray();
    for (const row of rows) {
      presences.push(rowToFriendSnapshot(row, now));
    }
  }

  const incomingRequests = sql
    .exec<{ id: string; from_id: string; from_name: string; from_avatar: string; created_at: number }>(
      `SELECT id, from_id, from_name, from_avatar, created_at
       FROM hub_friend_requests WHERE to_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 20`,
      input.playerId
    )
    .toArray()
    .map((r) => ({
      id: r.id,
      fromUserId: r.from_id,
      username: r.from_name,
      avatar: r.from_avatar,
      createdAt: r.created_at
    }));

  const outgoingIds = sql
    .exec<{ to_id: string }>(
      `SELECT to_id FROM hub_friend_requests WHERE from_id = ? AND status = 'pending'`,
      input.playerId
    )
    .toArray()
    .map((r) => r.to_id);

  const roomSignals: HubRoomSignal[] = sql
    .exec<{
      id: string;
      kind: string;
      from_id: string;
      from_name: string;
      from_avatar: string;
      to_id: string;
      room_code: string;
      game: string | null;
      created_at: number;
    }>(
      `SELECT id, kind, from_id, from_name, from_avatar, to_id, room_code, game, created_at
       FROM hub_room_signals
       WHERE to_id = ? AND consumed = 0 AND created_at >= ?
       ORDER BY created_at DESC LIMIT 10`,
      input.playerId,
      now - SIGNAL_TTL_MS
    )
    .toArray()
    .map((r) => ({
      id: r.id,
      kind: r.kind as HubRoomSignal["kind"],
      fromId: r.from_id,
      fromName: r.from_name,
      fromAvatar: r.from_avatar,
      toId: r.to_id,
      roomCode: r.room_code,
      ...(r.game ? { game: r.game as GameId } : {}),
      createdAt: r.created_at
    }));

  return {
    ok: true,
    presences,
    hubFriendIds: hubFriendRows.map((r) => r.player_b),
    incomingRequests,
    outgoingIds,
    roomSignals
  };
}

export function searchHubPlayers(sql: SqlStorage, query: string, viewerId: string): HubFriendSnapshot[] {
  ensureHubSchema(sql);
  const now = Date.now();
  const q = query.trim().toLowerCase();
  const rows = q
    ? sql
        .exec<PresenceRow>(
          `SELECT player_id, friend_code, name, avatar, avatar_url, status, room_code, game, room_phase, player_count, max_players, updated_at
           FROM hub_presence
           WHERE player_id != ? AND (LOWER(name) LIKE ? OR LOWER(friend_code) LIKE ?)
           ORDER BY updated_at DESC LIMIT 20`,
          viewerId,
          `%${q}%`,
          `%${q}%`
        )
        .toArray()
    : sql
        .exec<PresenceRow>(
          `SELECT player_id, friend_code, name, avatar, avatar_url, status, room_code, game, room_phase, player_count, max_players, updated_at
           FROM hub_presence
           WHERE player_id != ?
           ORDER BY updated_at DESC LIMIT 12`,
          viewerId
        )
        .toArray();
  return rows.map((r) => rowToFriendSnapshot(r, now));
}

export function getOpenPublicRooms(sql: SqlStorage, viewerId: string): OpenPublicRoom[] {
  ensureHubSchema(sql);
  const now = Date.now();
  const minFresh = now - PRESENCE_TTL_MS;
  const rows = sql
    .exec<{
      player_id: string;
      name: string;
      avatar_url: string;
      room_code: string;
      game: string | null;
      player_count: number;
      max_players: number;
      updated_at: number;
    }>(
      `SELECT player_id, name, avatar_url, room_code, game, player_count, max_players, updated_at
       FROM hub_presence
       WHERE status = 'in-room'
         AND room_phase = 'lobby'
         AND is_host = 1
         AND is_public = 1
         AND room_code IS NOT NULL
         AND max_players > 0
         AND player_count < max_players
         AND updated_at >= ?
         AND player_id != ?
       ORDER BY updated_at DESC
       LIMIT 16`,
      minFresh,
      viewerId
    )
    .toArray();

  // Deduplicate by room_code just in case
  const seenCodes = new Set<string>();
  const rooms: OpenPublicRoom[] = [];
  for (const r of rows) {
    if (!r.room_code || seenCodes.has(r.room_code)) continue;
    seenCodes.add(r.room_code);
    rooms.push({
      roomCode: r.room_code,
      game: (r.game as GameId | null) ?? "uno",
      hostId: r.player_id,
      hostName: r.name,
      hostAvatar: sanitizeAvatarUrl(r.avatar_url),
      playerCount: Math.max(1, r.player_count),
      maxPlayers: r.max_players,
      updatedAt: r.updated_at
    });
  }
  return rooms;
}

export function sendHubFriendRequest(
  sql: SqlStorage,
  from: { playerId: string; name: string; avatarUrl: string },
  toId: string
): { ok: boolean; autoAccepted?: boolean } {
  ensureHubSchema(sql);
  if (!toId || from.playerId === toId) return { ok: false };
  const now = Date.now();

  const alreadyFriends = sql
    .exec<{ player_a: string }>(
      `SELECT player_a FROM hub_friendships WHERE player_a = ? AND player_b = ?`,
      from.playerId,
      toId
    )
    .toArray();
  if (alreadyFriends.length > 0) return { ok: true, autoAccepted: true };

  // If the target already sent us a pending request, accept it mutually!
  const reciprocal = sql
    .exec<{ id: string }>(
      `SELECT id FROM hub_friend_requests WHERE from_id = ? AND to_id = ? AND status = 'pending'`,
      toId,
      from.playerId
    )
    .toArray();
  if (reciprocal.length > 0) {
    respondHubFriendRequest(sql, reciprocal[0]!.id, from.playerId, true);
    return { ok: true, autoAccepted: true };
  }

  const safeAvatar = sanitizeAvatarUrl(from.avatarUrl);

  const existing = sql
    .exec<{ id: string }>(
      `SELECT id FROM hub_friend_requests WHERE from_id = ? AND to_id = ? AND status = 'pending'`,
      from.playerId,
      toId
    )
    .toArray();
  if (existing.length > 0) return { ok: true };

  sql.exec(
    `INSERT INTO hub_friend_requests (id, from_id, from_name, from_avatar, to_id, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
    `frq_${cryptoRandomId(8)}`,
    from.playerId,
    from.name.slice(0, 24),
    safeAvatar,
    toId,
    now
  );
  return { ok: true };
}

export function respondHubFriendRequest(
  sql: SqlStorage,
  requestId: string,
  viewerId: string,
  accept: boolean
): { ok: boolean } {
  ensureHubSchema(sql);
  const rows = sql
    .exec<{ id: string; from_id: string; to_id: string }>(
      `SELECT id, from_id, to_id FROM hub_friend_requests WHERE id = ?`,
      requestId
    )
    .toArray();
  const req = rows[0];
  if (!req || req.to_id !== viewerId) return { ok: false };

  const now = Date.now();
  if (accept) {
    sql.exec(
      `INSERT OR IGNORE INTO hub_friendships (player_a, player_b, created_at) VALUES (?, ?, ?)`,
      req.from_id,
      req.to_id,
      now
    );
    sql.exec(
      `INSERT OR IGNORE INTO hub_friendships (player_a, player_b, created_at) VALUES (?, ?, ?)`,
      req.to_id,
      req.from_id,
      now
    );
    sql.exec(`UPDATE hub_friend_requests SET status = 'accepted' WHERE id = ?`, requestId);
  } else {
    sql.exec(`UPDATE hub_friend_requests SET status = 'rejected' WHERE id = ?`, requestId);
  }
  return { ok: true };
}

export function cancelHubFriendRequest(sql: SqlStorage, fromId: string, toId: string): { ok: boolean } {
  ensureHubSchema(sql);
  sql.exec(
    `DELETE FROM hub_friend_requests WHERE from_id = ? AND to_id = ? AND status = 'pending'`,
    fromId,
    toId
  );
  return { ok: true };
}

export function removeHubFriendship(sql: SqlStorage, a: string, b: string): { ok: boolean } {
  ensureHubSchema(sql);
  sql.exec(
    `DELETE FROM hub_friendships WHERE (player_a = ? AND player_b = ?) OR (player_a = ? AND player_b = ?)`,
    a,
    b,
    b,
    a
  );
  return { ok: true };
}

export function confirmHubFriendship(sql: SqlStorage, a: string, b: string): { ok: boolean } {
  ensureHubSchema(sql);
  if (!a || !b || a === b) return { ok: false };
  const now = Date.now();
  sql.exec(
    `INSERT OR IGNORE INTO hub_friendships (player_a, player_b, created_at) VALUES (?, ?, ?)`,
    a,
    b,
    now
  );
  sql.exec(
    `INSERT OR IGNORE INTO hub_friendships (player_a, player_b, created_at) VALUES (?, ?, ?)`,
    b,
    a,
    now
  );
  sql.exec(
    `UPDATE hub_friend_requests SET status = 'accepted'
     WHERE status = 'pending' AND ((from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?))`,
    a,
    b,
    b,
    a
  );
  return { ok: true };
}

export function pushHubRoomSignal(
  sql: SqlStorage,
  signal: Omit<HubRoomSignal, "id" | "createdAt">
): { ok: boolean; id: string } {
  ensureHubSchema(sql);
  const id = `sig_${cryptoRandomId(8)}`;
  const now = Date.now();
  // Deduplicate active unconsumed identical signals from same sender/room/kind
  sql.exec(
    `UPDATE hub_room_signals SET consumed = 1
     WHERE to_id = ? AND room_code = ? AND kind = ? AND consumed = 0`,
    signal.toId,
    signal.roomCode,
    signal.kind
  );
  sql.exec(
    `INSERT INTO hub_room_signals (id, kind, from_id, from_name, from_avatar, to_id, room_code, game, created_at, consumed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    id,
    signal.kind,
    signal.fromId,
    signal.fromName.slice(0, 24),
    sanitizeAvatarUrl(signal.fromAvatar),
    signal.toId,
    signal.roomCode.toUpperCase(),
    signal.game ?? null,
    now
  );
  return { ok: true, id };
}

export function ackHubSignals(sql: SqlStorage, viewerId: string, signalIds: string[]): { ok: boolean } {
  ensureHubSchema(sql);
  for (const id of signalIds.slice(0, 20)) {
    sql.exec(`UPDATE hub_room_signals SET consumed = 1 WHERE id = ? AND to_id = ?`, id, viewerId);
  }
  return { ok: true };
}

export function upsertHubCareerStats(
  sql: SqlStorage,
  input: {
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
    perGame?: Record<string, unknown>;
  }
): { ok: boolean } {
  ensureHubSchema(sql);
  const safeAvatarUrl = sanitizeAvatarUrl(input.avatarUrl);

  sql.exec(
    `INSERT INTO hub_career_stats (
       player_id, name, avatar, avatar_url, equipped_frame,
       total_wins, total_games, total_points, best_streak, coins, top_game, per_game_json, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(player_id) DO UPDATE SET
       name = excluded.name,
       avatar = excluded.avatar,
       avatar_url = excluded.avatar_url,
       equipped_frame = excluded.equipped_frame,
       total_wins = MAX(hub_career_stats.total_wins, excluded.total_wins),
       total_games = MAX(hub_career_stats.total_games, excluded.total_games),
       total_points = MAX(hub_career_stats.total_points, excluded.total_points),
       best_streak = MAX(hub_career_stats.best_streak, excluded.best_streak),
       coins = excluded.coins,
       top_game = COALESCE(excluded.top_game, hub_career_stats.top_game),
       per_game_json = excluded.per_game_json,
       updated_at = excluded.updated_at`,
    input.playerId.slice(0, 64),
    input.name.slice(0, 24),
    input.avatar.slice(0, 16),
    safeAvatarUrl,
    (input.equippedFrame ?? "default").slice(0, 24),
    Math.max(0, Math.floor(input.totalWins)),
    Math.max(0, Math.floor(input.totalGames)),
    Math.max(0, Math.floor(input.totalPoints)),
    Math.max(0, Math.floor(input.bestStreak)),
    Math.max(0, Math.floor(input.coins)),
    input.topGame ?? null,
    JSON.stringify(input.perGame ?? {}).slice(0, 16_000),
    Date.now()
  );
  return { ok: true };
}

export function getHubLeaderboard(
  sql: SqlStorage,
  sort: "wins" | "points" | "coins" | "streak" = "points"
): GlobalLeaderboardEntry[] {
  ensureHubSchema(sql);
  const orderCol =
    sort === "wins"
      ? "total_wins DESC, total_points DESC"
      : sort === "coins"
        ? "coins DESC, total_points DESC"
        : sort === "streak"
          ? "best_streak DESC, total_wins DESC"
          : "total_points DESC, total_wins DESC";

  const rows = sql
    .exec<{
      player_id: string;
      name: string;
      avatar: string;
      avatar_url: string;
      equipped_frame: string;
      total_wins: number;
      total_games: number;
      total_points: number;
      best_streak: number;
      coins: number;
      top_game: string | null;
      updated_at: number;
    }>(
      `SELECT player_id, name, avatar, avatar_url, equipped_frame,
              total_wins, total_games, total_points, best_streak, coins, top_game, updated_at
       FROM hub_career_stats
       ORDER BY ${orderCol}
       LIMIT 30`
    )
    .toArray();

  return rows.map((r) => ({
    playerId: r.player_id,
    name: r.name,
    avatar: r.avatar,
    avatarUrl: r.avatar_url,
    equippedFrame: r.equipped_frame,
    totalWins: r.total_wins,
    totalGames: r.total_games,
    totalPoints: r.total_points,
    bestStreak: r.best_streak,
    coins: r.coins,
    ...(r.top_game ? { topGame: r.top_game as GameId } : {}),
    updatedAt: r.updated_at
  }));
}

export function getHubPlayerProfile(sql: SqlStorage, playerId: string) {
  ensureHubSchema(sql);
  const now = Date.now();
  const presRow = sql
    .exec<PresenceRow>(
      `SELECT player_id, friend_code, name, avatar, avatar_url, status, room_code, game, room_phase, player_count, max_players, updated_at
       FROM hub_presence WHERE player_id = ?`,
      playerId
    )
    .toArray()[0];

  const statRow = sql
    .exec<{
      player_id: string;
      name: string;
      avatar: string;
      avatar_url: string;
      equipped_frame: string;
      total_wins: number;
      total_games: number;
      total_points: number;
      best_streak: number;
      coins: number;
      top_game: string | null;
      updated_at: number;
    }>(
      `SELECT player_id, name, avatar, avatar_url, equipped_frame,
              total_wins, total_games, total_points, best_streak, coins, top_game, updated_at
       FROM hub_career_stats WHERE player_id = ?`,
      playerId
    )
    .toArray()[0];

  if (!presRow && !statRow) return null;

  const friendSnap = presRow ? rowToFriendSnapshot(presRow, now) : null;
  const rawAvatarUrl =
    presRow?.avatar_url && presRow.avatar_url.trim().length > 0
      ? presRow.avatar_url
      : statRow?.avatar_url;

  return {
    playerId,
    friendCode: presRow?.friend_code ?? buildFriendCode(playerId),
    name: presRow?.name ?? statRow?.name ?? "Player",
    avatar: presRow?.avatar ?? statRow?.avatar ?? "😎",
    avatarUrl: sanitizeAvatarUrl(rawAvatarUrl),
    equippedFrame: statRow?.equipped_frame ?? "default",
    status: friendSnap?.status ?? ("offline" as PresenceStatus),
    currentGame: friendSnap?.currentGame,
    totalWins: statRow?.total_wins ?? 0,
    totalGames: statRow?.total_games ?? 0,
    totalPoints: statRow?.total_points ?? 0,
    bestStreak: statRow?.best_streak ?? 0,
    coins: statRow?.coins ?? 0,
    topGame: (statRow?.top_game as GameId | null) ?? undefined
  };
}

export function saveHubAvatar(
  sql: SqlStorage,
  id: string,
  mime: string,
  data: string
): { ok: true; id: string } {
  ensureHubSchema(sql);
  sql.exec(
    `INSERT INTO hub_avatars (id, mime, data, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       mime = excluded.mime,
       data = excluded.data,
       created_at = excluded.created_at`,
    id.slice(0, 64),
    mime.slice(0, 64),
    data.slice(0, 45_000),
    Date.now()
  );
  return { ok: true, id };
}

export function getHubAvatar(
  sql: SqlStorage,
  id: string
): { mime: string; data: string } | null {
  ensureHubSchema(sql);
  const row = sql
    .exec<{ mime: string; data: string }>(
      `SELECT mime, data FROM hub_avatars WHERE id = ?`,
      id.slice(0, 64)
    )
    .toArray()[0];
  return row ?? null;
}
