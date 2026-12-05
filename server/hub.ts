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
  requireApproval?: boolean;
  lfgTag?: string | null;
  lfgCategory?: string | null;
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
  requireApproval?: boolean;
  updatedAt: number;
}

export interface CommunityChannelDef {
  id: "general" | "deduction" | "cards" | "duels" | "party";
  slug: string;
  title: string;
  emoji: string;
  description: string;
}

export const COMMUNITY_CHANNELS: CommunityChannelDef[] = [
  {
    id: "general",
    slug: "#general-lounge",
    title: "General Lounge",
    emoji: "🌐",
    description: "All games, chill chat & open lobbies"
  },
  {
    id: "deduction",
    slug: "#social-deduction",
    title: "Deduction",
    emoji: "🎭",
    description: "Imposter, Mafia, Werewolf & Spyfall squads"
  },
  {
    id: "cards",
    slug: "#card-tables",
    title: "Card Tables",
    emoji: "🃏",
    description: "Poker, Teen Patti, Bluff, UNO & Blackjack"
  },
  {
    id: "duels",
    slug: "#1v1-arena",
    title: "1v1 Arena",
    emoji: "⚔️",
    description: "Chess, Checkers, Carrom, Battleship & Othello"
  },
  {
    id: "party",
    slug: "#party-word",
    title: "Party & Word",
    emoji: "🎲",
    description: "Scribble, Ludo, Dominoes, Wordle & Crossplay"
  }
];

export interface ChannelMessageRecord {
  id: string;
  channelId: CommunityChannelDef["id"];
  kind: "text" | "lfg_room";
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  roomCode?: string;
  game?: GameId;
  maxPlayers?: number;
  livePlayerCount?: number;
  liveMaxPlayers?: number;
  liveRoomOpen?: boolean;
  requireApproval?: boolean;
  createdAt: number;
}

export interface HubLfgPlayer {
  playerId: string;
  name: string;
  avatar: string;
  lfgTag: string;
  lfgCategory: string;
  totalWins: number;
  totalGames: number;
  bestStreak: number;
  updatedAt: number;
}

export interface ClubJoinRequestRecord {
  id: string;
  clubId: string;
  playerId: string;
  name: string;
  avatar: string;
  note: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: number;
}

export interface ClubRecord {
  id: string;
  name: string;
  emoji: string;
  description: string;
  category: string;
  joinMode: "open" | "request";
  ownerId: string;
  ownerName: string;
  memberCount: number;
  isMember: boolean;
  isOwner: boolean;
  hasPendingRequest: boolean;
  pendingRequests: ClubJoinRequestRecord[];
  createdAt: number;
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
  try {
    sql.exec(`ALTER TABLE hub_presence ADD COLUMN require_approval INTEGER NOT NULL DEFAULT 0`);
  } catch {
    // Column already exists
  }
  try {
    sql.exec(`ALTER TABLE hub_presence ADD COLUMN lfg_tag TEXT`);
  } catch {
    // Column already exists
  }
  try {
    sql.exec(`ALTER TABLE hub_presence ADD COLUMN lfg_category TEXT`);
  } catch {
    // Column already exists
  }
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_channel_messages (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_avatar TEXT NOT NULL,
      text TEXT NOT NULL,
      room_code TEXT,
      game TEXT,
      max_players INTEGER,
      require_approval INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    )
  `);
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_clubs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      emoji TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      join_mode TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )
  `);
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_club_members (
      club_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      name TEXT NOT NULL,
      avatar_url TEXT NOT NULL,
      role TEXT NOT NULL,
      joined_at INTEGER NOT NULL,
      PRIMARY KEY (club_id, player_id)
    )
  `);
  sql.exec(`
    CREATE TABLE IF NOT EXISTS hub_club_requests (
      id TEXT PRIMARY KEY,
      club_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      name TEXT NOT NULL,
      avatar_url TEXT NOT NULL,
      note TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )
  `);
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
       status, room_code, game, room_phase, is_host, is_public, require_approval, lfg_tag, lfg_category, player_count, max_players, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
       require_approval = excluded.require_approval,
       lfg_tag = excluded.lfg_tag,
       lfg_category = excluded.lfg_category,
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
    input.requireApproval ? 1 : 0,
    input.lfgTag ? input.lfgTag.slice(0, 48) : null,
    input.lfgCategory ? input.lfgCategory.slice(0, 24) : null,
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
      require_approval: number;
      updated_at: number;
    }>(
      `SELECT player_id, name, avatar_url, room_code, game, player_count, max_players, require_approval, updated_at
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
       LIMIT 24`,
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
      requireApproval: Boolean(r.require_approval),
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

// --- Community Channels, LFG Beacons & Clubs ---

export function getHubLfgPlayers(sql: SqlStorage, viewerId: string): HubLfgPlayer[] {
  ensureHubSchema(sql);
  const now = Date.now();
  const minFresh = now - PRESENCE_TTL_MS;
  const rows = sql
    .exec<{
      player_id: string;
      name: string;
      avatar_url: string;
      lfg_tag: string;
      lfg_category: string | null;
      updated_at: number;
      total_wins: number | null;
      total_games: number | null;
      best_streak: number | null;
    }>(
      `SELECT p.player_id, p.name, p.avatar_url, p.lfg_tag, p.lfg_category, p.updated_at,
              s.total_wins, s.total_games, s.best_streak
       FROM hub_presence p
       LEFT JOIN hub_career_stats s ON s.player_id = p.player_id
       WHERE p.lfg_tag IS NOT NULL
         AND p.lfg_tag != ''
         AND p.updated_at >= ?
         AND p.player_id != ?
       ORDER BY p.updated_at DESC
       LIMIT 30`,
      minFresh,
      viewerId
    )
    .toArray();

  return rows.map((r) => ({
    playerId: r.player_id,
    name: r.name,
    avatar: sanitizeAvatarUrl(r.avatar_url),
    lfgTag: r.lfg_tag,
    lfgCategory: r.lfg_category ?? "general",
    totalWins: r.total_wins ?? 0,
    totalGames: r.total_games ?? 0,
    bestStreak: r.best_streak ?? 0,
    updatedAt: r.updated_at
  }));
}

export function getHubChannelFeed(
  sql: SqlStorage,
  channelId: CommunityChannelDef["id"]
): ChannelMessageRecord[] {
  ensureHubSchema(sql);
  const now = Date.now();
  const minFresh = now - PRESENCE_TTL_MS;

  const liveRoomRows = sql
    .exec<{
      room_code: string;
      player_count: number;
      max_players: number;
      room_phase: string | null;
      require_approval: number;
    }>(
      `SELECT room_code, player_count, max_players, room_phase, require_approval
       FROM hub_presence
       WHERE is_host = 1 AND room_code IS NOT NULL AND updated_at >= ?`,
      minFresh
    )
    .toArray();

  const liveRoomMap = new Map(
    liveRoomRows.map((r) => [
      r.room_code.toUpperCase(),
      {
        playerCount: Math.max(1, r.player_count),
        maxPlayers: r.max_players,
        isOpen: r.room_phase === "lobby" && r.player_count < r.max_players,
        requireApproval: Boolean(r.require_approval)
      }
    ])
  );

  const rows = sql
    .exec<{
      id: string;
      channel_id: string;
      kind: string;
      author_id: string;
      author_name: string;
      author_avatar: string;
      text: string;
      room_code: string | null;
      game: string | null;
      max_players: number | null;
      require_approval: number;
      created_at: number;
    }>(
      `SELECT id, channel_id, kind, author_id, author_name, author_avatar,
              text, room_code, game, max_players, require_approval, created_at
       FROM hub_channel_messages
       WHERE channel_id = ?
       ORDER BY created_at DESC
       LIMIT 60`,
      channelId
    )
    .toArray()
    .reverse();

  return rows.map((r) => {
    const code = r.room_code ? r.room_code.toUpperCase() : undefined;
    const live = code ? liveRoomMap.get(code) : undefined;
    return {
      id: r.id,
      channelId: r.channel_id as CommunityChannelDef["id"],
      kind: r.kind === "lfg_room" ? "lfg_room" : "text",
      authorId: r.author_id,
      authorName: r.author_name,
      authorAvatar: sanitizeAvatarUrl(r.author_avatar),
      text: r.text,
      ...(code ? { roomCode: code } : {}),
      ...(r.game ? { game: r.game as GameId } : {}),
      ...(r.max_players ? { maxPlayers: r.max_players } : {}),
      ...(live
        ? {
            livePlayerCount: live.playerCount,
            liveMaxPlayers: live.maxPlayers,
            liveRoomOpen: live.isOpen,
            requireApproval: live.requireApproval
          }
        : r.kind === "lfg_room"
          ? { liveRoomOpen: false, requireApproval: Boolean(r.require_approval) }
          : {}),
      createdAt: r.created_at
    };
  });
}

export function postHubChannelMessage(
  sql: SqlStorage,
  input: {
    channelId: CommunityChannelDef["id"];
    kind: "text" | "lfg_room";
    authorId: string;
    authorName: string;
    authorAvatar: string;
    text: string;
    roomCode?: string;
    game?: GameId;
    maxPlayers?: number;
    requireApproval?: boolean;
  }
): { ok: boolean; id?: string; error?: string } {
  ensureHubSchema(sql);
  const now = Date.now();
  const cleanText = input.text.trim().slice(0, 220);
  if (!cleanText && input.kind === "text") {
    return { ok: false, error: "Message cannot be empty." };
  }

  // Anti-spam cooldown (1.2s between messages from the same player)
  const lastRow = sql
    .exec<{ created_at: number }>(
      `SELECT created_at FROM hub_channel_messages WHERE author_id = ? ORDER BY created_at DESC LIMIT 1`,
      input.authorId
    )
    .toArray()[0];
  if (lastRow && now - lastRow.created_at < 1200) {
    return { ok: false, error: "Wait a moment before sending another message." };
  }

  const id = `cmsg_${cryptoRandomId(8)}`;
  sql.exec(
    `INSERT INTO hub_channel_messages (
       id, channel_id, kind, author_id, author_name, author_avatar,
       text, room_code, game, max_players, require_approval, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.channelId,
    input.kind,
    input.authorId.slice(0, 64),
    input.authorName.slice(0, 24),
    sanitizeAvatarUrl(input.authorAvatar),
    cleanText || `Looking for players!`,
    input.roomCode ? input.roomCode.trim().toUpperCase().slice(0, 12) : null,
    input.game ?? null,
    input.maxPlayers ? Math.max(2, Math.min(20, Math.floor(input.maxPlayers))) : null,
    input.requireApproval ? 1 : 0,
    now
  );

  // Keep latest 80 messages per channel
  sql.exec(
    `DELETE FROM hub_channel_messages
     WHERE channel_id = ? AND id NOT IN (
       SELECT id FROM hub_channel_messages WHERE channel_id = ? ORDER BY created_at DESC LIMIT 80
     )`,
    input.channelId,
    input.channelId
  );

  return { ok: true, id };
}

export function getHubClubs(sql: SqlStorage, viewerId: string): ClubRecord[] {
  ensureHubSchema(sql);
  const clubRows = sql
    .exec<{
      id: string;
      name: string;
      emoji: string;
      description: string;
      category: string;
      join_mode: string;
      owner_id: string;
      owner_name: string;
      created_at: number;
    }>(`SELECT id, name, emoji, description, category, join_mode, owner_id, owner_name, created_at FROM hub_clubs ORDER BY created_at DESC LIMIT 40`)
    .toArray();

  const memberCounts = new Map<string, number>();
  const myClubIds = new Set<string>();
  const memberRows = sql
    .exec<{ club_id: string; player_id: string }>(`SELECT club_id, player_id FROM hub_club_members`)
    .toArray();
  for (const m of memberRows) {
    memberCounts.set(m.club_id, (memberCounts.get(m.club_id) ?? 0) + 1);
    if (m.player_id === viewerId) myClubIds.add(m.club_id);
  }

  const pendingReqRows = sql
    .exec<{
      id: string;
      club_id: string;
      player_id: string;
      name: string;
      avatar_url: string;
      note: string;
      status: string;
      created_at: number;
    }>(`SELECT id, club_id, player_id, name, avatar_url, note, status, created_at FROM hub_club_requests WHERE status = 'pending' ORDER BY created_at DESC`)
    .toArray();

  return clubRows.map((c) => {
    const isOwner = c.owner_id === viewerId;
    const clubPending = pendingReqRows.filter((r) => r.club_id === c.id);
    return {
      id: c.id,
      name: c.name,
      emoji: c.emoji,
      description: c.description,
      category: c.category,
      joinMode: c.join_mode === "request" ? "request" : "open",
      ownerId: c.owner_id,
      ownerName: c.owner_name,
      memberCount: memberCounts.get(c.id) ?? 1,
      isMember: myClubIds.has(c.id),
      isOwner,
      hasPendingRequest: clubPending.some((r) => r.player_id === viewerId),
      pendingRequests: isOwner
        ? clubPending.map((r) => ({
            id: r.id,
            clubId: r.club_id,
            playerId: r.player_id,
            name: r.name,
            avatar: sanitizeAvatarUrl(r.avatar_url),
            note: r.note,
            status: "pending",
            createdAt: r.created_at
          }))
        : [],
      createdAt: c.created_at
    };
  });
}

export function handleHubClubAction(
  sql: SqlStorage,
  input:
    | {
        action: "create";
        playerId: string;
        name: string;
        avatar: string;
        clubName: string;
        emoji: string;
        description: string;
        category: string;
        joinMode: "open" | "request";
      }
    | {
        action: "join";
        clubId: string;
        playerId: string;
        name: string;
        avatar: string;
        note?: string;
      }
    | {
        action: "leave";
        clubId: string;
        playerId: string;
      }
    | {
        action: "respond_request";
        requestId: string;
        viewerId: string;
        accept: boolean;
      }
): { ok: boolean; status?: string; clubId?: string; error?: string } {
  ensureHubSchema(sql);
  const now = Date.now();

  if (input.action === "create") {
    const cleanClubName = input.clubName.trim().slice(0, 32);
    if (cleanClubName.length < 2) {
      return { ok: false, error: "Club name needs at least 2 characters." };
    }
    const clubId = `club_${cryptoRandomId(6)}`;
    sql.exec(
      `INSERT INTO hub_clubs (id, name, emoji, description, category, join_mode, owner_id, owner_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      clubId,
      cleanClubName,
      (input.emoji || "🎮").slice(0, 8),
      (input.description || "Community game squad").trim().slice(0, 100),
      (input.category || "general").slice(0, 24),
      input.joinMode === "request" ? "request" : "open",
      input.playerId.slice(0, 64),
      input.name.slice(0, 24),
      now
    );
    sql.exec(
      `INSERT OR IGNORE INTO hub_club_members (club_id, player_id, name, avatar_url, role, joined_at)
       VALUES (?, ?, ?, ?, 'owner', ?)`,
      clubId,
      input.playerId.slice(0, 64),
      input.name.slice(0, 24),
      sanitizeAvatarUrl(input.avatar),
      now
    );
    return { ok: true, status: "created", clubId };
  }

  if (input.action === "join") {
    const club = sql
      .exec<{ id: string; join_mode: string }>(`SELECT id, join_mode FROM hub_clubs WHERE id = ?`, input.clubId)
      .toArray()[0];
    if (!club) return { ok: false, error: "Club not found." };

    const existingMember = sql
      .exec<{ player_id: string }>(
        `SELECT player_id FROM hub_club_members WHERE club_id = ? AND player_id = ?`,
        input.clubId,
        input.playerId
      )
      .toArray()[0];
    if (existingMember) return { ok: true, status: "joined", clubId: input.clubId };

    if (club.join_mode === "open") {
      sql.exec(
        `INSERT OR IGNORE INTO hub_club_members (club_id, player_id, name, avatar_url, role, joined_at)
         VALUES (?, ?, ?, ?, 'member', ?)`,
        input.clubId,
        input.playerId.slice(0, 64),
        input.name.slice(0, 24),
        sanitizeAvatarUrl(input.avatar),
        now
      );
      return { ok: true, status: "joined", clubId: input.clubId };
    }

    const existingReq = sql
      .exec<{ id: string }>(
        `SELECT id FROM hub_club_requests WHERE club_id = ? AND player_id = ? AND status = 'pending'`,
        input.clubId,
        input.playerId
      )
      .toArray()[0];
    if (existingReq) return { ok: true, status: "pending", clubId: input.clubId };

    sql.exec(
      `INSERT INTO hub_club_requests (id, club_id, player_id, name, avatar_url, note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
      `creq_${cryptoRandomId(8)}`,
      input.clubId,
      input.playerId.slice(0, 64),
      input.name.slice(0, 24),
      sanitizeAvatarUrl(input.avatar),
      (input.note ?? "").trim().slice(0, 80),
      now
    );
    return { ok: true, status: "pending", clubId: input.clubId };
  }

  if (input.action === "leave") {
    sql.exec(
      `DELETE FROM hub_club_members WHERE club_id = ? AND player_id = ? AND role != 'owner'`,
      input.clubId,
      input.playerId
    );
    return { ok: true, status: "left" };
  }

  if (input.action === "respond_request") {
    const req = sql
      .exec<{
        id: string;
        club_id: string;
        player_id: string;
        name: string;
        avatar_url: string;
      }>(
        `SELECT id, club_id, player_id, name, avatar_url FROM hub_club_requests WHERE id = ? AND status = 'pending'`,
        input.requestId
      )
      .toArray()[0];
    if (!req) return { ok: false, error: "Request not found." };

    const club = sql
      .exec<{ owner_id: string }>(`SELECT owner_id FROM hub_clubs WHERE id = ?`, req.club_id)
      .toArray()[0];
    if (!club || club.owner_id !== input.viewerId) {
      return { ok: false, error: "Only the club owner can review requests." };
    }

    sql.exec(
      `UPDATE hub_club_requests SET status = ? WHERE id = ?`,
      input.accept ? "accepted" : "rejected",
      input.requestId
    );
    if (input.accept) {
      sql.exec(
        `INSERT OR IGNORE INTO hub_club_members (club_id, player_id, name, avatar_url, role, joined_at)
         VALUES (?, ?, ?, ?, 'member', ?)`,
        req.club_id,
        req.player_id,
        req.name,
        req.avatar_url,
        now
      );
    }
    return { ok: true, status: input.accept ? "accepted" : "rejected", clubId: req.club_id };
  }

  return { ok: false, error: "Unknown club action." };
}
