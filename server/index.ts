import {
  getServerByName,
  routePartykitRequest,
  Server,
  type Connection,
  type ConnectionContext,
  type WSMessage
} from "partyserver";
import * as v from "valibot";
import type { GameId, Player, RoomSettings } from "../shared/engine";
import { GAME_REGISTRY, createDefaultGameConfigs } from "../shared/games/registry";
import {
  injectPokerPlayer,
  removePokerPlayer,
  type PokerMasterState
} from "../shared/games/poker/engine";
import {
  ClientMessageSchema,
  type ChatMessage,
  type ClientMessage,
  type GameConfigs,
  type PostMatchVotes,
  type PublicGameState,
  type RoomJoinRequest,
  type RoomSnapshot,
  type ServerMessage,
  type SessionPlayerStat,
  type SpectatorWager
} from "../shared/protocol";
import { cryptoRandomId } from "../shared/random";
import {
  ackHubSignals,
  cancelHubFriendRequest,
  COMMUNITY_CHANNELS,
  confirmHubFriendship,
  getHubAvatar,
  getHubChannelFeed,
  getHubClubs,
  getHubLeaderboard,
  getHubLfgPlayers,
  getHubPlayerProfile,
  getOpenPublicRooms,
  handleHubClubAction,
  postHubChannelMessage,
  pushHubRoomSignal,
  removeHubFriendship,
  respondHubFriendRequest,
  sanitizeAvatarUrl,
  saveHubAvatar,
  searchHubPlayers,
  sendHubFriendRequest,
  syncHubPresence,
  upsertHubCareerStats,
  consumeOtpChallenge,
  getFullAccountSnapshot,
  getOrCreateHubHmacSecret,
  recordOtpChallenge,
  resolveOrLinkAuthAccount,
  saveFullAccountSnapshot,
  unlinkAuthProvider,
  type CommunityChannelDef,
  type HubPresenceInput
} from "./hub";
import {
  dispatchSmsOtp,
  exchangeGoogleAuthCode,
  normalizePhoneE164,
  randomSixDigitOtp,
  sha256Hex,
  signAuthSessionToken,
  verifyAuthSessionToken,
  verifyGoogleIdToken,
  type AuthEnv
} from "./auth";
import type { SyncableProfileSnapshot, AuthProviderKind } from "../shared/auth";
import type { CareerStatsState } from "../shared/stats";

interface Env extends AuthEnv {
  ArcadeRoom: DurableObjectNamespace<ArcadeRoom>;
  ASSETS: Fetcher;
  DB?: D1Database;
  AVATARS?: R2Bucket;
}

interface ConnectionAttachment {
  playerId: string;
  voiceJoined?: boolean;
  voiceMuted?: boolean;
}

interface PersistedRoomState {
  roomCode: string;
  phase: "lobby" | "playing" | "paused" | "finished";
  selectedGame: GameId;
  settings: RoomSettings;
  gameConfigs: GameConfigs;
  players: Player[];
  chat: ChatMessage[];
  turnDeadline: number | null;
  pausedRemainingMs: number | null;
  tutorialPausedByIds?: string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  gameMasterState: any | null;
  sessionStats: Record<string, SessionPlayerStat>;
  wagers?: SpectatorWager[];
  postMatchVotes?: PostMatchVotes;
  joinRequests?: RoomJoinRequest[];
  approvedPlayerIds?: string[];
  roomBoardThemes?: Partial<Record<GameId, string>>;
  /** Rolling per-game history of used secret words/locations/puzzles so rematches don't repeat */
  usedContentHistory?: Partial<Record<GameId, string[]>>;
  matchStatsRecorded: boolean;
  /** Tracks timestamp when a player's socket closed (e.g. mobile minimize) before marking offline */
  backgroundedAt: Record<string, number>;
}

/** 60s grace period before a minimized mobile client is marked disconnected / bot-taken-over */
const BACKGROUND_GRACE_MS = 60_000;

const BOT_AVATARS = ["🤖", "🦊", "🐼", "🐸", "🐙", "🦁", "🦉", "🐲"];
const BOT_AVATAR_URLS = [
  "/assets/avatars/avatar-robot.svg",
  "/assets/avatars/avatar-fox.svg",
  "/assets/avatars/avatar-panda.svg",
  "/assets/avatars/avatar-ninja.svg",
  "/assets/avatars/avatar-cat.svg",
  "/assets/avatars/avatar-wizard.svg",
  "/assets/avatars/avatar-alien.svg",
  "/assets/avatars/avatar-astronaut.svg"
];
const BOT_COLORS = ["#6366f1", "#ec4899", "#10b981", "#f59e0b", "#06b6d4", "#8b5cf6"];

function defaultSettings(): RoomSettings {
  return {
    maxPlayers: 8,
    turnTimerSeconds: 60,
    allowSpectators: true,
    autoBotOnDisconnect: true,
    isPublic: false
  };
}

export class ArcadeRoom extends Server<Env> {
  static options = { hibernate: true };

  private state: PersistedRoomState | null = null;

  override async onStart(): Promise<void> {
    this.ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS room_state (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)"
    );
    const rows = this.sql<{ json: string }>`SELECT json FROM room_state WHERE id = 1`;
    if (rows.length > 0 && rows[0]?.json) {
      try {
        this.state = JSON.parse(rows[0].json) as PersistedRoomState;
        if (this.state) {
          this.state.gameConfigs = {
            ...createDefaultGameConfigs(),
            ...this.state.gameConfigs
          };
          this.state.backgroundedAt = this.state.backgroundedAt ?? {};
          this.state.wagers = this.state.wagers ?? [];
          this.state.postMatchVotes = this.state.postMatchVotes ?? {
            rematchPlayerIds: [],
            nextGameVotes: {}
          };
          this.state.joinRequests = this.state.joinRequests ?? [];
          this.state.approvedPlayerIds = this.state.approvedPlayerIds ?? [];
          this.state.roomBoardThemes = this.state.roomBoardThemes ?? {};
          this.state.usedContentHistory = this.state.usedContentHistory ?? {};
        }
      } catch {
        this.state = null;
      }
    }
    if (!this.state) {
      this.state = {
        roomCode: this.name.toUpperCase(),
        phase: "lobby",
        selectedGame: "uno",
        settings: defaultSettings(),
        gameConfigs: createDefaultGameConfigs(),
        players: [],
        chat: [],
        turnDeadline: null,
        pausedRemainingMs: null,
        gameMasterState: null,
        sessionStats: {},
        wagers: [],
        postMatchVotes: { rematchPlayerIds: [], nextGameVotes: {} },
        joinRequests: [],
        approvedPlayerIds: [],
        roomBoardThemes: {},
        usedContentHistory: {},
        matchStatsRecorded: false,
        backgroundedAt: {}
      };
      this.persistState();
    }
  }

  private getRoom(): PersistedRoomState {
    if (!this.state) {
      throw new Error("Room state not initialized");
    }
    return this.state;
  }

  private persistState(): void {
    if (!this.state) return;
    const serialized = JSON.stringify(this.state);
    this.sql`INSERT INTO room_state (id, json) VALUES (1, ${serialized})
      ON CONFLICT(id) DO UPDATE SET json = excluded.json`;
  }

  private sendTo(connection: Connection, msg: ServerMessage): void {
    try {
      connection.send(JSON.stringify(msg));
    } catch {
      // Ignore closed sockets
    }
  }

  private buildSnapshotFor(viewerId: string, includeMedia = true): RoomSnapshot {
    const room = this.getRoom();
    let projected: PublicGameState | null = null;
    if (room.gameMasterState) {
      const mod = GAME_REGISTRY[room.selectedGame];
      const sanitized = mod.sanitizeForPlayer(room.gameMasterState, viewerId);
      projected = {
        game: room.selectedGame,
        state: sanitized
      } as PublicGameState;
    }

    const playersOut = includeMedia
      ? room.players
      : room.players.map((p) => {
          if (!p.avatarUrl || !p.avatarUrl.startsWith("data:")) return p;
          const { avatarUrl: _omitted, ...rest } = p;
          return rest;
        });

    const midMatchLite = !includeMedia && room.phase === "playing";
    const sourceChat = midMatchLite ? room.chat.slice(-12) : room.chat;
    const chatOut = includeMedia
      ? sourceChat
      : sourceChat.map((m) => {
          if (!m.audioData) return m;
          const { audioData: _omitted, ...rest } = m;
          return rest;
        });

    const configsOut = midMatchLite
      ? ({ [room.selectedGame]: room.gameConfigs[room.selectedGame] } as unknown as GameConfigs)
      : room.gameConfigs;

    return {
      roomCode: room.roomCode,
      phase: room.phase,
      selectedGame: room.selectedGame,
      settings: room.settings,
      gameConfigs: configsOut,
      players: playersOut,
      chat: chatOut,
      turnDeadline: room.turnDeadline,
      pausedRemainingMs: room.pausedRemainingMs,
      tutorialPaused: (room.tutorialPausedByIds?.length ?? 0) > 0,
      gameState: projected,
      sessionStats: room.sessionStats,
      wagers: room.wagers ?? [],
      postMatchVotes: room.postMatchVotes ?? { rematchPlayerIds: [], nextGameVotes: {} },
      joinRequests: (room.joinRequests ?? []).filter((r) => r.status === "pending"),
      roomBoardThemes: room.roomBoardThemes ?? {},
      viewerId
    };
  }

  // --- Social Hub RPC helpers (invoked on __SOCIAL_HUB__ singleton DO) ---

  async hubSyncPresence(input: HubPresenceInput) {
    return syncHubPresence(this.ctx.storage.sql, input);
  }

  async hubSearchPlayers(query: string, viewerId: string) {
    return searchHubPlayers(this.ctx.storage.sql, query, viewerId);
  }

  async hubGetOpenRooms(viewerId: string) {
    return getOpenPublicRooms(this.ctx.storage.sql, viewerId);
  }

  async hubSendFriendRequest(
    from: { playerId: string; name: string; avatarUrl: string },
    toId: string
  ) {
    return sendHubFriendRequest(this.ctx.storage.sql, from, toId);
  }

  async hubRespondFriendRequest(requestId: string, viewerId: string, accept: boolean) {
    return respondHubFriendRequest(this.ctx.storage.sql, requestId, viewerId, accept);
  }

  async hubCancelFriendRequest(fromId: string, toId: string) {
    return cancelHubFriendRequest(this.ctx.storage.sql, fromId, toId);
  }

  async hubRemoveFriendship(a: string, b: string) {
    return removeHubFriendship(this.ctx.storage.sql, a, b);
  }

  async hubConfirmFriendship(a: string, b: string) {
    return confirmHubFriendship(this.ctx.storage.sql, a, b);
  }

  async hubPushRoomSignal(signal: {
    kind: "room_invite" | "join_accepted" | "join_rejected";
    fromId: string;
    fromName: string;
    fromAvatar: string;
    toId: string;
    roomCode: string;
    game?: GameId;
  }) {
    return pushHubRoomSignal(this.ctx.storage.sql, signal);
  }

  async hubAckSignals(viewerId: string, signalIds: string[]) {
    return ackHubSignals(this.ctx.storage.sql, viewerId, signalIds);
  }

  async hubUpsertCareerStats(input: Parameters<typeof upsertHubCareerStats>[1]) {
    return upsertHubCareerStats(this.ctx.storage.sql, input);
  }

  async hubGetLeaderboard(sort: "wins" | "points" | "coins" | "streak" = "points") {
    return getHubLeaderboard(this.ctx.storage.sql, sort);
  }

  async hubGetPlayerProfile(playerId: string) {
    return getHubPlayerProfile(this.ctx.storage.sql, playerId);
  }

  async hubSaveAvatar(id: string, mime: string, data: string) {
    return saveHubAvatar(this.ctx.storage.sql, id, mime, data);
  }

  async hubGetAvatar(id: string) {
    return getHubAvatar(this.ctx.storage.sql, id);
  }

  async hubGetLfgPlayers(viewerId: string) {
    return getHubLfgPlayers(this.ctx.storage.sql, viewerId);
  }

  async hubGetChannelFeed(channelId: CommunityChannelDef["id"]) {
    return getHubChannelFeed(this.ctx.storage.sql, channelId);
  }

  async hubPostChannelMessage(input: Parameters<typeof postHubChannelMessage>[1]) {
    return postHubChannelMessage(this.ctx.storage.sql, input);
  }

  async hubGetClubs(viewerId: string) {
    return getHubClubs(this.ctx.storage.sql, viewerId);
  }

  async hubClubAction(input: Parameters<typeof handleHubClubAction>[1]) {
    return handleHubClubAction(this.ctx.storage.sql, input);
  }

  async hubGetHmacSecret(envSecret?: string) {
    return getOrCreateHubHmacSecret(this.ctx.storage.sql, envSecret);
  }

  async hubRecordOtpChallenge(phone: string, codeHash: string) {
    return recordOtpChallenge(this.ctx.storage.sql, phone, codeHash);
  }

  async hubConsumeOtpChallenge(phone: string, codeHash: string) {
    return consumeOtpChallenge(this.ctx.storage.sql, phone, codeHash);
  }

  async hubResolveOrLinkAuthAccount(input: Parameters<typeof resolveOrLinkAuthAccount>[1]) {
    return resolveOrLinkAuthAccount(this.ctx.storage.sql, input);
  }

  async hubSaveFullAccountSnapshot(input: Parameters<typeof saveFullAccountSnapshot>[1]) {
    return saveFullAccountSnapshot(this.ctx.storage.sql, input);
  }

  async hubGetFullAccountSnapshot(playerId: string) {
    return getFullAccountSnapshot(this.ctx.storage.sql, playerId);
  }

  async hubUnlinkAuthProvider(playerId: string, provider: AuthProviderKind) {
    return unlinkAuthProvider(this.ctx.storage.sql, playerId, provider);
  }

  // --- Room-level Join Request RPC ---

  async submitJoinRequest(requester: {
    playerId: string;
    name: string;
    avatar: string;
    avatarUrl?: string;
    color: string;
    note?: string;
    statsSummary?: {
      wins: number;
      gamesPlayed: number;
      bestStreak: number;
    };
  }): Promise<{
    ok: boolean;
    status: "pending" | "accepted" | "already_in_room" | "empty_room";
    roomCode: string;
    game: GameId;
  }> {
    const room = this.getRoom();
    if (room.players.length === 0) {
      return {
        ok: false,
        status: "empty_room",
        roomCode: room.roomCode,
        game: room.selectedGame
      };
    }
    if (room.players.some((p) => p.id === requester.playerId)) {
      return {
        ok: true,
        status: "already_in_room",
        roomCode: room.roomCode,
        game: room.selectedGame
      };
    }
    const approved = room.approvedPlayerIds ?? [];
    if (approved.includes(requester.playerId)) {
      return {
        ok: true,
        status: "accepted",
        roomCode: room.roomCode,
        game: room.selectedGame
      };
    }

    // If room is Open Instant Join (requireJoinApproval !== true) and in lobby with open seats, accept automatically!
    const seatedCount = room.players.filter((p) => !p.isSpectator).length;
    if (
      !room.settings.requireJoinApproval &&
      room.phase === "lobby" &&
      seatedCount < room.settings.maxPlayers &&
      room.settings.isPublic !== false
    ) {
      const nextApproved = new Set(approved);
      nextApproved.add(requester.playerId);
      room.approvedPlayerIds = Array.from(nextApproved);
      this.persistState();
      return {
        ok: true,
        status: "accepted",
        roomCode: room.roomCode,
        game: room.selectedGame
      };
    }

    const current = (room.joinRequests ?? []).filter(
      (r) => r.status === "pending" && r.playerId !== requester.playerId
    );
    const req: RoomJoinRequest = {
      id: `jr_${cryptoRandomId(6)}`,
      playerId: requester.playerId.slice(0, 64),
      name: requester.name.slice(0, 24),
      avatar: requester.avatar.slice(0, 16),
      avatarUrl: requester.avatarUrl?.slice(0, 256),
      color: requester.color.slice(0, 24),
      requestedAt: Date.now(),
      status: "pending",
      ...(requester.note?.trim() ? { note: requester.note.trim().slice(0, 80) } : {}),
      ...(requester.statsSummary ? { statsSummary: requester.statsSummary } : {})
    };
    room.joinRequests = [...current.slice(-14), req];
    this.pushSystemChat(
      `${requester.name} requested to join${req.note ? `: "${req.note}"` : " the room"}.`
    );
    this.persistState();
    this.broadcastSync();
    return {
      ok: true,
      status: "pending",
      roomCode: room.roomCode,
      game: room.selectedGame
    };
  }

  private pushContentHistory(room: PersistedRoomState, game: GameId, key?: string | null): void {
    if (!key) return;
    const cleanKey = key.trim();
    if (!cleanKey) return;
    const prev = room.usedContentHistory?.[game] ?? [];
    if (prev[prev.length - 1] === cleanKey) return;
    const deduped = prev.filter((x) => x !== cleanKey);
    room.usedContentHistory = {
      ...(room.usedContentHistory ?? {}),
      [game]: [...deduped, cleanKey].slice(-80)
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private recordMasterStateContent(room: PersistedRoomState, game: GameId, ms: any): void {
    if (!ms || typeof ms !== "object") return;
    if (game === "imposter") {
      if (ms.secretWord && ms.secretWord !== "QUESTION_MODE") {
        this.pushContentHistory(room, "imposter", String(ms.secretWord));
      }
      if (ms.crewQuestion) {
        this.pushContentHistory(room, "imposter", String(ms.crewQuestion));
      }
      if (ms.secretImageId) {
        this.pushContentHistory(room, "imposter", String(ms.secretImageId));
      }
    } else if (game === "wordle" && ms.secretWord) {
      this.pushContentHistory(room, "wordle", String(ms.secretWord));
    } else if (game === "scribble" && ms.secretWord) {
      this.pushContentHistory(room, "scribble", String(ms.secretWord));
    } else if (game === "spyfall" && ms.secretLocationId) {
      this.pushContentHistory(room, "spyfall", String(ms.secretLocationId));
    } else if (game === "crossword" && ms.puzzle?.id) {
      this.pushContentHistory(room, "crossword", String(ms.puzzle.id));
    } else if (game === "codenames" && Array.isArray(ms.cards)) {
      for (const c of ms.cards.slice(0, 25)) {
        if (c?.word) this.pushContentHistory(room, "codenames", String(c.word));
      }
    } else if (game === "mindsync" && ms.spectrum?.left && ms.spectrum?.right) {
      this.pushContentHistory(room, "mindsync", `${ms.spectrum.left}|${ms.spectrum.right}`);
    } else if (game === "categories" && ms.letter) {
      this.pushContentHistory(room, "categories", String(ms.letter));
    } else if (game === "group4" && ms.puzzle?.id) {
      this.pushContentHistory(room, "group4", String(ms.puzzle.id));
    }
  }

  private initGameWithNoRepeat(
    room: PersistedRoomState,
    game: GameId,
    seated: Player[]
  ): unknown {
    const mod = GAME_REGISTRY[game];
    const exclude = room.usedContentHistory?.[game] ?? [];
    const cfg = room.gameConfigs[game] as unknown as Record<string, unknown>;
    const ms = mod.init(seated, { ...cfg, _exclude: exclude } as never);
    this.recordMasterStateContent(room, game, ms);
    return ms;
  }

  private broadcastSync(includeMedia = false): void {
    for (const conn of this.getConnections<ConnectionAttachment>()) {
      const viewerId = conn.state?.playerId ?? `anon_${conn.id}`;
      this.sendTo(conn, {
        type: "state_sync",
        snapshot: this.buildSnapshotFor(viewerId, includeMedia)
      });
    }
  }

  private getVoicePeersMessage(excludeConnId?: string): ServerMessage {
    const peerIds = new Set<string>();
    const mutedIds = new Set<string>();
    for (const c of this.getConnections<ConnectionAttachment>()) {
      if (excludeConnId && c.id === excludeConnId) continue;
      const pid = c.state?.playerId;
      if (pid && c.state?.voiceJoined) {
        peerIds.add(pid);
        if (c.state.voiceMuted) mutedIds.add(pid);
      }
    }
    return {
      type: "voice_peers",
      peerIds: [...peerIds],
      mutedIds: [...mutedIds]
    };
  }

  private broadcastVoicePeers(excludeConnId?: string): void {
    const msg = this.getVoicePeersMessage(excludeConnId);
    this.broadcast(JSON.stringify(msg));
  }

  private sendToPlayer(playerId: string, msg: ServerMessage): boolean {
    let delivered = false;
    for (const c of this.getConnections<ConnectionAttachment>()) {
      if (c.state?.playerId === playerId) {
        this.sendTo(c, msg);
        delivered = true;
      }
    }
    return delivered;
  }

  private pushSystemChat(text: string): void {
    const room = this.getRoom();
    const msg: ChatMessage = {
      id: cryptoRandomId(8),
      playerId: "system",
      playerName: "Arcade",
      avatar: "🎮",
      text,
      timestamp: Date.now(),
      isSystem: true
    };
    room.chat = [...room.chat.slice(-39), msg];
    this.broadcast(JSON.stringify({ type: "chat_message", message: msg } satisfies ServerMessage));
  }

  private promoteQueuedSpectators(room: PersistedRoomState): void {
    let seatedCount = room.players.filter((p) => !p.isSpectator).length;
    const promotedNames: string[] = [];
    room.players = room.players.map((p) => {
      if (p.isSpectator && p.queuedForNextRound && seatedCount < room.settings.maxPlayers) {
        seatedCount += 1;
        promotedNames.push(p.name);
        return {
          ...p,
          isSpectator: false,
          queuedForNextRound: false,
          isReady: false
        };
      }
      return p;
    });
    for (const name of promotedNames) {
      this.pushSystemChat(`${name} hot-joined a seat for the next round!`);
    }
  }

  private maybeRecordMatchStats(): void {
    const room = this.getRoom();
    if (!room.gameMasterState || room.matchStatsRecorded) return;
    const mod = GAME_REGISTRY[room.selectedGame];
    if (!mod.isMatchOver?.(room.gameMasterState)) return;

    room.matchStatsRecorded = true;
    room.phase = "finished";
    room.turnDeadline = null;
    room.postMatchVotes = { rematchPlayerIds: [], nextGameVotes: {} };
    const winners = new Set(mod.getMatchWinners?.(room.gameMasterState) ?? []);

    room.players = room.players.map((p) => {
      if (p.isSpectator) return p;
      const isWinner = winners.has(p.id);
      const nextScore = p.score + (isWinner ? 100 : 25);
      const nextWins = p.wins + (isWinner ? 1 : 0);
      const nextGames = p.gamesPlayed + 1;
      const nextStreak = isWinner ? (p.winStreak ?? 0) + 1 : 0;
      const nextBestStreak = Math.max(p.bestStreak ?? 0, nextStreak);
      room.sessionStats[p.id] = {
        score: nextScore,
        wins: nextWins,
        gamesPlayed: nextGames,
        winStreak: nextStreak,
        bestStreak: nextBestStreak
      };
      return {
        ...p,
        score: nextScore,
        wins: nextWins,
        gamesPlayed: nextGames,
        winStreak: nextStreak,
        bestStreak: nextBestStreak
      };
    });

    if (room.wagers && room.wagers.length > 0) {
      room.wagers = room.wagers.map((w) => ({
        ...w,
        settledWon: winners.has(w.targetPlayerId)
      }));
    }
  }

  private hasOpenSocketFor(playerId: string, excludeConnId?: string): boolean {
    for (const c of this.getConnections<ConnectionAttachment>()) {
      if (c.id !== excludeConnId && c.state?.playerId === playerId) {
        return true;
      }
    }
    return false;
  }

  private async scheduleNextAlarm(): Promise<void> {
    const room = this.getRoom();
    const now = Date.now();
    const pendingGraceDeadlines = Object.values(room.backgroundedAt).map(
      (ts) => ts + BACKGROUND_GRACE_MS
    );
    const earliestGraceDeadline =
      pendingGraceDeadlines.length > 0 ? Math.min(...pendingGraceDeadlines) : null;

    if (room.phase !== "playing" || !room.gameMasterState) {
      room.turnDeadline = null;
      if (earliestGraceDeadline !== null) {
        await this.ctx.storage.setAlarm(earliestGraceDeadline);
      } else {
        await this.ctx.storage.deleteAlarm();
      }
      return;
    }

    const mod = GAME_REGISTRY[room.selectedGame];
    if (mod.isMatchOver?.(room.gameMasterState)) {
      room.turnDeadline = null;
      if (earliestGraceDeadline !== null) {
        await this.ctx.storage.setAlarm(earliestGraceDeadline);
      } else {
        await this.ctx.storage.deleteAlarm();
      }
      return;
    }

    // Poker hand_over: automatically show winner briefly then deal the next hand
    if (
      room.selectedGame === "poker" &&
      (room.gameMasterState as { phase?: string }).phase === "hand_over"
    ) {
      room.turnDeadline = now + 3800;
      const nextAlarm =
        earliestGraceDeadline !== null
          ? Math.min(room.turnDeadline, earliestGraceDeadline)
          : room.turnDeadline;
      await this.ctx.storage.setAlarm(nextAlarm);
      return;
    }

    const activeIds = mod.getActiveTurnPlayerIds?.(room.gameMasterState) ?? [];
    const hasBotTurn = activeIds.some((pid) => {
      const p = room.players.find((pl) => pl.id === pid);
      return Boolean(p && (p.isBot || (p.botTakeover && !p.connected)));
    });

    const gameDeadline = mod.getDeadlineMs?.(room.gameMasterState) ?? null;
    if (gameDeadline !== null) {
      room.turnDeadline = gameDeadline;
    } else if (room.settings.turnTimerSeconds > 0 && activeIds.length > 0) {
      room.turnDeadline = now + room.settings.turnTimerSeconds * 1000;
    } else {
      room.turnDeadline = null;
    }

    let nextAlarm: number | null = null;
    if (hasBotTurn) {
      const botDelayMs = Math.max(1750, mod.getBotDelayMs?.(room.gameMasterState) ?? 1850);
      nextAlarm = now + botDelayMs;
    } else if (room.turnDeadline !== null) {
      nextAlarm = room.turnDeadline;
    }

    if (earliestGraceDeadline !== null) {
      nextAlarm =
        nextAlarm === null ? earliestGraceDeadline : Math.min(nextAlarm, earliestGraceDeadline);
    }

    if (nextAlarm !== null) {
      await this.ctx.storage.setAlarm(nextAlarm);
    } else {
      await this.ctx.storage.deleteAlarm();
    }
  }

  override async onConnect(connection: Connection, _ctx: ConnectionContext): Promise<void> {
    this.sendTo(connection, {
      type: "state_sync",
      snapshot: this.buildSnapshotFor(`anon_${connection.id}`)
    });
    this.sendTo(connection, this.getVoicePeersMessage());
  }

  override async onClose(connection: Connection<ConnectionAttachment>): Promise<void> {
    const room = this.getRoom();
    const pid = connection.state?.playerId;
    const wasInVoice = Boolean(connection.state?.voiceJoined);
    if (!pid) return;

    if (wasInVoice) {
      this.broadcastVoicePeers(connection.id);
    }

    if (this.hasOpenSocketFor(pid, connection.id)) return;

    const existing = room.players.find((p) => p.id === pid);
    if (!existing || existing.isBot) return;

    // Enter mobile-friendly grace period instead of immediately marking offline/bot-takeover
    room.backgroundedAt[pid] = Date.now();
    await this.scheduleNextAlarm();
    this.persistState();
  }

  override async onAlarm(): Promise<void> {
    const room = this.getRoom();
    const now = Date.now();
    let mutated = false;

    // 0. Transition players whose background grace period (60s) actually expired
    for (const [pid, closedAt] of Object.entries(room.backgroundedAt)) {
      if (this.hasOpenSocketFor(pid)) {
        delete room.backgroundedAt[pid];
        continue;
      }
      if (now - closedAt >= BACKGROUND_GRACE_MS) {
        delete room.backgroundedAt[pid];
        let lostHost = false;
        room.players = room.players.map((p) => {
          if (p.id !== pid) return p;
          if (p.isHost) lostHost = true;
          const takeover =
            room.settings.autoBotOnDisconnect && room.phase === "playing" && !p.isSpectator;
          return { ...p, isHost: false, connected: false, botTakeover: takeover };
        });
        if (lostHost) {
          const nextHost = room.players.find((p) => !p.isBot && p.connected);
          if (nextHost) {
            room.players = room.players.map((p) =>
              p.id === nextHost.id ? { ...p, isHost: true } : p
            );
            this.pushSystemChat(`${nextHost.name} became the room host.`);
          }
        }
        if ((room.tutorialPausedByIds ?? []).includes(pid)) {
          room.tutorialPausedByIds = (room.tutorialPausedByIds ?? []).filter((id) => id !== pid);
          if (room.tutorialPausedByIds.length === 0 && room.phase === "paused") {
            room.phase = "playing";
            if (room.pausedRemainingMs !== null && room.pausedRemainingMs > 0) {
              room.turnDeadline = Date.now() + room.pausedRemainingMs;
            }
            room.pausedRemainingMs = null;
          }
        }
        mutated = true;
      }
    }

    if (room.phase === "playing" && room.gameMasterState) {
      const mod = GAME_REGISTRY[room.selectedGame];

      // 1. Check if any active turn player is a bot or botTakeover
      const activeIds = mod.getActiveTurnPlayerIds?.(room.gameMasterState) ?? [];
      for (const pid of activeIds) {
        const p = room.players.find((pl) => pl.id === pid);
        if (p && (p.isBot || (p.botTakeover && !p.connected))) {
          const botAction = mod.getBotAction?.(room.gameMasterState, pid);
          if (botAction && mod.validateAction(room.gameMasterState, pid, botAction) === null) {
            room.gameMasterState = mod.applyAction(room.gameMasterState, pid, botAction);
            this.recordMasterStateContent(room, room.selectedGame, room.gameMasterState);
            mutated = true;
            break; // Execute 1 bot move per alarm tick so players can watch
          }
        }
      }

      // 2. If no bot moved and turnDeadline passed, run authoritative timeout
      if (!mutated && room.turnDeadline !== null && now >= room.turnDeadline) {
        room.gameMasterState = mod.onTimeout(room.gameMasterState);
        mutated = true;
      }
    }

    if (mutated) {
      this.maybeRecordMatchStats();
      await this.scheduleNextAlarm();
      this.persistState();
      this.broadcastSync();
    } else {
      await this.scheduleNextAlarm();
    }
  }

  override async onMessage(
    connection: Connection<ConnectionAttachment>,
    message: WSMessage
  ): Promise<void> {
    if (typeof message !== "string") return;

    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(message);
    } catch {
      this.sendTo(connection, { type: "error", message: "Invalid JSON payload." });
      return;
    }

    const result = v.safeParse(ClientMessageSchema, parsedRaw);
    if (!result.success) {
      this.sendTo(connection, { type: "error", message: "Malformed client command." });
      return;
    }

    const cmd: ClientMessage = result.output;
    if (cmd.type === "ping") {
      this.sendTo(connection, { type: "pong", t: cmd.t });
      return;
    }

    const room = this.getRoom();

    if (cmd.type === "request_sync") {
      const pid = connection.state?.playerId ?? `anon_${connection.id}`;
      if (pid && room.backgroundedAt[pid]) {
        delete room.backgroundedAt[pid];
        room.players = room.players.map((p) =>
          p.id === pid ? { ...p, connected: true, botTakeover: false } : p
        );
        this.persistState();
      }
      this.sendTo(connection, { type: "state_sync", snapshot: this.buildSnapshotFor(pid) });
      return;
    }

    if (cmd.type === "join") {
      connection.setState({
        playerId: cmd.playerId,
        voiceJoined: Boolean(connection.state?.voiceJoined),
        voiceMuted: Boolean(connection.state?.voiceMuted)
      });
      delete room.backgroundedAt[cmd.playerId];
      const existing = room.players.find((p) => p.id === cmd.playerId);
      const cleanAvatarUrl = sanitizeAvatarUrl(cmd.avatarUrl);
      if (existing) {
        room.players = room.players.map((p) =>
          p.id === cmd.playerId
            ? {
                ...p,
                name: cmd.name,
                avatar: cmd.avatar,
                avatarUrl: cmd.avatarUrl ? cleanAvatarUrl : p.avatarUrl,
                color: cmd.color,
                connected: true,
                botTakeover: false
              }
            : p
        );
      } else {
        const seatedCount = room.players.filter((p) => !p.isSpectator).length;
        const isApproved = (room.approvedPlayerIds ?? []).includes(cmd.playerId);
        const shouldSpectate =
          Boolean(cmd.spectator) ||
          room.phase !== "lobby" ||
          seatedCount >= room.settings.maxPlayers;

        if (shouldSpectate && !room.settings.allowSpectators && !isApproved) {
          this.sendTo(connection, {
            type: "error",
            message: "Room is full or in progress and spectators are disabled."
          });
          return;
        }
        room.joinRequests = (room.joinRequests ?? []).filter((r) => r.playerId !== cmd.playerId);

        const hasHumanHost = room.players.some((p) => p.isHost && !p.isBot);
        if (!hasHumanHost && room.phase === "lobby" && room.players.length === 0 && cmd.preferredGame) {
          room.selectedGame = cmd.preferredGame;
        }
        const priorStat = room.sessionStats[cmd.playerId];
        const newPlayer: Player = {
          id: cmd.playerId,
          name: cmd.name,
          avatar: cmd.avatar,
          avatarUrl: cleanAvatarUrl,
          color: cmd.color,
          isHost: !hasHumanHost,
          isBot: false,
          isSpectator: shouldSpectate,
          connected: true,
          botTakeover: false,
          score: priorStat?.score ?? 0,
          wins: priorStat?.wins ?? 0,
          gamesPlayed: priorStat?.gamesPlayed ?? 0,
          winStreak: priorStat?.winStreak ?? 0,
          bestStreak: priorStat?.bestStreak ?? 0
        };
        room.players = [...room.players, newPlayer];
        this.pushSystemChat(
          `${cmd.name} joined${shouldSpectate ? " as spectator" : ""}.`
        );
      }
      this.persistState();
      this.broadcastSync(true);
      return;
    }

    const senderId = connection.state?.playerId;
    if (!senderId) {
      this.sendTo(connection, { type: "error", message: "Join the room first." });
      return;
    }

    const sender = room.players.find((p) => p.id === senderId);
    if (!sender) {
      this.sendTo(connection, { type: "error", message: "You are no longer in this room." });
      return;
    }

    if (cmd.type === "update_profile") {
      const nextUrl = cmd.avatarUrl ? sanitizeAvatarUrl(cmd.avatarUrl) : undefined;
      room.players = room.players.map((p) =>
        p.id === senderId
          ? {
              ...p,
              name: cmd.name,
              avatar: cmd.avatar,
              ...(nextUrl ? { avatarUrl: nextUrl } : {}),
              color: cmd.color
            }
          : p
      );
      this.persistState();
      this.broadcastSync(true);
      return;
    }

    if (cmd.type === "toggle_spectator") {
      if (room.phase !== "lobby" && room.phase !== "finished" && !cmd.spectator) {
        this.sendTo(connection, { type: "error", message: "Can only take a seat between games." });
        return;
      }
      if (!cmd.spectator) {
        const seated = room.players.filter((p) => !p.isSpectator).length;
        if (seated >= room.settings.maxPlayers) {
          this.sendTo(connection, { type: "error", message: "All seats are full." });
          return;
        }
      }
      room.players = room.players.map((p) =>
        p.id === senderId
          ? {
              ...p,
              isSpectator: cmd.spectator,
              queuedForNextRound: false,
              isReady: false
            }
          : p
      );
      this.persistState();
      this.broadcastSync();
      return;
    }

    if (cmd.type === "queue_next_round") {
      if (!sender.isSpectator) return;
      if (room.phase === "lobby" && cmd.queued) {
        const seated = room.players.filter((p) => !p.isSpectator).length;
        if (seated < room.settings.maxPlayers) {
          room.players = room.players.map((p) =>
            p.id === senderId
              ? { ...p, isSpectator: false, queuedForNextRound: false, isReady: false }
              : p
          );
          this.pushSystemChat(`${sender.name} took an open seat!`);
          this.persistState();
          this.broadcastSync();
          return;
        }
      }
      room.players = room.players.map((p) =>
        p.id === senderId ? { ...p, queuedForNextRound: cmd.queued } : p
      );
      this.pushSystemChat(
        cmd.queued
          ? `${sender.name} queued to join the next round!`
          : `${sender.name} left the next-round queue.`
      );
      this.persistState();
      this.broadcastSync();
      return;
    }

    if (cmd.type === "vote_post_match") {
      const current = room.postMatchVotes ?? { rematchPlayerIds: [], nextGameVotes: {} };
      const wasRematch = current.rematchPlayerIds.includes(senderId);
      const wasGame = cmd.game ? (current.nextGameVotes[cmd.game] ?? []).includes(senderId) : false;

      const nextRematch = current.rematchPlayerIds.filter((id) => id !== senderId);
      const nextGames: Partial<Record<GameId, string[]>> = {};
      for (const [gId, voters] of Object.entries(current.nextGameVotes) as [GameId, string[] | undefined][]) {
        const filtered = (voters ?? []).filter((id) => id !== senderId);
        if (filtered.length > 0) nextGames[gId] = filtered;
      }

      if (cmd.kind === "rematch") {
        if (!wasRematch) nextRematch.push(senderId);
      } else if (cmd.kind === "next_game" && cmd.game) {
        if (!wasGame) {
          nextGames[cmd.game] = [...(nextGames[cmd.game] ?? []), senderId];
        }
      }

      room.postMatchVotes = {
        rematchPlayerIds: nextRematch,
        nextGameVotes: nextGames
      };
      this.persistState();
      this.broadcastSync();
      return;
    }

    if (cmd.type === "toggle_ready") {
      if (room.phase !== "lobby") return;
      room.players = room.players.map((p) =>
        p.id === senderId ? { ...p, isReady: !p.isReady } : p
      );
      this.persistState();
      this.broadcastSync();
      return;
    }

    if (cmd.type === "suggest_game") {
      if (room.phase !== "lobby") return;
      this.pushSystemChat(`${sender.name} suggested playing ${cmd.game.toUpperCase()}!`);
      this.persistState();
      this.broadcastSync();
      return;
    }

    if (cmd.type === "chat") {
      const cleanText = cmd.text.trim();
      const hasAudio = Boolean(cmd.audioData && cmd.audioData.startsWith("data:audio/"));
      if (!cleanText && !hasAudio) {
        this.sendTo(connection, { type: "error", message: "Message cannot be empty." });
        return;
      }
      const msg: ChatMessage = {
        id: cryptoRandomId(8),
        playerId: sender.id,
        playerName: sender.name,
        avatar: sender.avatar,
        text: cleanText || "Voice message",
        timestamp: Date.now(),
        ...(hasAudio
          ? {
              audioData: cmd.audioData,
              audioDurationSec: cmd.audioDurationSec
            }
          : {})
      };
      room.chat = [...room.chat.slice(-39), msg];
      this.persistState();
      this.broadcast(JSON.stringify({ type: "chat_message", message: msg } satisfies ServerMessage));
      return;
    }

    if (cmd.type === "voice_state") {
      connection.setState({
        playerId: senderId,
        voiceJoined: cmd.joined,
        voiceMuted: cmd.joined ? Boolean(cmd.muted) : false
      });
      this.broadcastVoicePeers();
      return;
    }

    if (cmd.type === "voice_signal") {
      if (cmd.targetId === senderId) return;
      this.sendToPlayer(cmd.targetId, {
        type: "voice_signal",
        fromId: sender.id,
        fromName: sender.name,
        signal: cmd.signal
      });
      return;
    }

    if (cmd.type === "friend_invite") {
      if (cmd.targetId === senderId) return;
      const delivered = this.sendToPlayer(cmd.targetId, {
        type: "friend_invite",
        fromPlayer: {
          id: sender.id,
          name: sender.name,
          avatar: sender.avatar,
          avatarUrl: sender.avatarUrl
        }
      });
      if (!delivered) {
        this.sendTo(connection, { type: "error", message: "Player is offline right now." });
      }
      return;
    }

    if (cmd.type === "friend_accept") {
      if (cmd.targetId === senderId) return;
      this.sendToPlayer(cmd.targetId, {
        type: "friend_accept",
        fromPlayer: {
          id: sender.id,
          name: sender.name,
          avatar: sender.avatar,
          avatarUrl: sender.avatarUrl
        }
      });
      return;
    }

    if (cmd.type === "reaction") {
      const reaction = {
        id: cryptoRandomId(8),
        playerId: sender.id,
        playerName: sender.name,
        emoji: cmd.emoji,
        ...(cmd.soundId ? { soundId: cmd.soundId } : {}),
        ...(cmd.label ? { label: cmd.label } : {}),
        timestamp: Date.now()
      };
      this.broadcast(JSON.stringify({ type: "reaction", reaction } satisfies ServerMessage));
      return;
    }

    if (cmd.type === "game_action") {
      if (room.phase === "paused") {
        this.sendTo(connection, { type: "error", message: "Game is paused by host." });
        return;
      }
      if (!room.gameMasterState) {
        this.sendTo(connection, { type: "error", message: "No active game." });
        return;
      }
      const mod = GAME_REGISTRY[room.selectedGame];
      const err = mod.validateAction(room.gameMasterState, senderId, cmd.action);
      if (err) {
        this.sendTo(connection, { type: "error", message: err });
        return;
      }
      room.gameMasterState = mod.applyAction(room.gameMasterState, senderId, cmd.action);
      this.recordMasterStateContent(room, room.selectedGame, room.gameMasterState);
      this.maybeRecordMatchStats();
      await this.scheduleNextAlarm();

      // Extend deadline if Poker Time Bank was triggered
      if (
        room.selectedGame === "poker" &&
        cmd.action.type === "use_time_bank" &&
        room.turnDeadline !== null
      ) {
        room.turnDeadline += room.gameConfigs.poker.timeBankSeconds * 1000;
        await this.ctx.storage.setAlarm(room.turnDeadline);
      }

      this.persistState();
      this.broadcastSync();
      return;
    }

    if (cmd.type === "place_wager") {
      if (!sender.isSpectator) {
        this.sendTo(connection, {
          type: "error",
          message: "Only spectators can place friendly coin wagers."
        });
        return;
      }
      if (room.phase !== "playing") {
        this.sendTo(connection, {
          type: "error",
          message: "Wagers can only be placed while a match is live."
        });
        return;
      }
      const target = room.players.find((p) => p.id === cmd.targetPlayerId && !p.isSpectator);
      if (!target) {
        this.sendTo(connection, { type: "error", message: "Choose a seated player to back." });
        return;
      }
      const existing = room.wagers ?? [];
      const alreadyPlaced = existing.some((w) => w.spectatorId === sender.id);
      if (alreadyPlaced) {
        this.sendTo(connection, {
          type: "error",
          message: "You already placed a friendly wager on this match."
        });
        return;
      }
      room.wagers = [
        ...existing,
        {
          spectatorId: sender.id,
          targetPlayerId: target.id,
          amount: cmd.amount
        }
      ];
      this.pushSystemChat(`${sender.name} backed ${target.name} with ${cmd.amount} coins!`);
      this.persistState();
      this.broadcastSync();
      return;
    }

    if (cmd.type === "tutorial_pause") {
      if (cmd.active) {
        if (room.phase !== "playing" && room.phase !== "paused") return;
        const readers = new Set(room.tutorialPausedByIds ?? []);
        readers.add(sender.id);
        room.tutorialPausedByIds = Array.from(readers);
        if (room.phase === "playing") {
          room.phase = "paused";
          room.pausedRemainingMs =
            room.turnDeadline !== null ? Math.max(0, room.turnDeadline - Date.now()) : null;
          room.turnDeadline = null;
          await this.ctx.storage.deleteAlarm();
        }
      } else {
        room.tutorialPausedByIds = (room.tutorialPausedByIds ?? []).filter(
          (id) => id !== sender.id
        );
        if (room.tutorialPausedByIds.length === 0 && room.phase === "paused") {
          room.phase = "playing";
          if (room.pausedRemainingMs !== null && room.pausedRemainingMs > 0) {
            room.turnDeadline = Date.now() + room.pausedRemainingMs;
            await this.ctx.storage.setAlarm(room.turnDeadline);
          } else {
            await this.scheduleNextAlarm();
          }
          room.pausedRemainingMs = null;
        }
      }
      this.persistState();
      this.broadcastSync();
      return;
    }

    // Allow any seated player to trigger 1-Tap Rematch once the current match has finished
    if (cmd.type === "rematch") {
      const mod = GAME_REGISTRY[room.selectedGame];
      const matchFinished = Boolean(
        room.gameMasterState && mod.isMatchOver?.(room.gameMasterState)
      );
      if (!sender.isHost && (sender.isSpectator || !matchFinished)) {
        this.sendTo(connection, {
          type: "error",
          message: "Only the host can restart before the match ends."
        });
        return;
      }
      this.promoteQueuedSpectators(room);
      const seated = room.players.filter((p) => !p.isSpectator);
      if (seated.length < mod.minPlayers) {
        this.sendTo(connection, {
          type: "error",
          message: `${room.selectedGame.toUpperCase()} needs at least ${mod.minPlayers} seated players.`
        });
        return;
      }
      if (seated.length > mod.maxPlayers) {
        this.sendTo(connection, {
          type: "error",
          message: `${room.selectedGame.toUpperCase()} supports at most ${mod.maxPlayers} players.`
        });
        return;
      }
      room.phase = "playing";
      room.pausedRemainingMs = null;
      room.tutorialPausedByIds = [];
      room.matchStatsRecorded = false;
      room.wagers = [];
      room.postMatchVotes = { rematchPlayerIds: [], nextGameVotes: {} };
      room.players = room.players.map((p) => ({ ...p, botTakeover: false, isReady: false }));
      room.gameMasterState = this.initGameWithNoRepeat(room, room.selectedGame, seated);
      this.pushSystemChat(
        `${sender.name} started a 1-Tap Rematch (${room.selectedGame.toUpperCase()})!`
      );
      await this.scheduleNextAlarm();
      this.persistState();
      this.broadcastSync();
      return;
    }

    // Host-only controls below
    if (!sender.isHost) {
      this.sendTo(connection, { type: "error", message: "Only the host can do that." });
      return;
    }

    if (cmd.type === "respond_join_request") {
      const targetReq = (room.joinRequests ?? []).find((r) => r.id === cmd.requestId);
      if (!targetReq) return;
      room.joinRequests = (room.joinRequests ?? []).filter((r) => r.id !== cmd.requestId);
      if (cmd.accept) {
        const nextApproved = new Set(room.approvedPlayerIds ?? []);
        nextApproved.add(targetReq.playerId);
        room.approvedPlayerIds = Array.from(nextApproved);
        this.pushSystemChat(`${sender.name} accepted ${targetReq.name} to join.`);
      }
      this.persistState();
      this.broadcastSync();

      try {
        const hub = await getServerByName(this.env.ArcadeRoom, "__SOCIAL_HUB__");
        await hub.hubPushRoomSignal({
          kind: cmd.accept ? "join_accepted" : "join_rejected",
          fromId: sender.id,
          fromName: sender.name,
          fromAvatar: targetReq.avatarUrl ?? "/assets/avatars/avatar-default.jpg",
          toId: targetReq.playerId,
          roomCode: room.roomCode,
          game: room.selectedGame
        });
      } catch {
        // Ignore cross-DO transient failures
      }
      return;
    }

    switch (cmd.type) {
      case "select_game": {
        if (room.phase === "playing" || room.phase === "paused") {
          this.sendTo(connection, {
            type: "error",
            message: "Return to lobby before switching games."
          });
          return;
        }
        room.selectedGame = cmd.game;
        room.phase = "lobby";
        room.gameMasterState = null;
        room.postMatchVotes = { rematchPlayerIds: [], nextGameVotes: {} };
        room.players = room.players.map((p) => ({ ...p, isReady: false }));
        this.pushSystemChat(`Host switched game to ${cmd.game.toUpperCase()}.`);
        break;
      }
      case "set_room_theme": {
        room.roomBoardThemes = {
          ...(room.roomBoardThemes ?? {}),
          [cmd.game]: cmd.boardThemeId
        };
        this.pushSystemChat("Host changed the room theme for everyone.");
        break;
      }
      case "update_room_settings": {
        room.settings = { ...room.settings, ...cmd.settings };
        break;
      }
      case "update_game_config": {
        room.gameConfigs = {
          ...room.gameConfigs,
          [cmd.game]: {
            ...room.gameConfigs[cmd.game],
            ...cmd.config
          }
        } as GameConfigs;
        break;
      }
      case "add_bot": {
        const seated = room.players.filter((p) => !p.isSpectator).length;
        if (seated >= room.settings.maxPlayers) {
          this.sendTo(connection, { type: "error", message: "Max player limit reached." });
          return;
        }
        const botNum = room.players.filter((p) => p.isBot).length + 1;
        const botId = `bot_${cryptoRandomId(6)}`;
        const bot: Player = {
          id: botId,
          name: cmd.name?.trim() || `Bot ${botNum}`,
          avatar: BOT_AVATARS[botNum % BOT_AVATARS.length]!,
          avatarUrl: BOT_AVATAR_URLS[botNum % BOT_AVATAR_URLS.length]!,
          color: BOT_COLORS[botNum % BOT_COLORS.length]!,
          isHost: false,
          isBot: true,
          isSpectator: false,
          connected: true,
          botTakeover: false,
          score: 0,
          wins: 0,
          gamesPlayed: 0
        };
        room.players = [...room.players, bot];
        if (
          room.selectedGame === "poker" &&
          (room.phase === "playing" || room.phase === "paused") &&
          room.gameMasterState
        ) {
          room.gameMasterState = injectPokerPlayer(
            room.gameMasterState as PokerMasterState,
            botId
          );
          this.pushSystemChat(`${bot.name} joined the Poker table (dealt next hand).`);
        } else {
          this.pushSystemChat(`${bot.name} joined the table.`);
        }
        break;
      }
      case "seat_poker_player": {
        if (room.selectedGame !== "poker") return;
        const target = room.players.find((p) => p.id === cmd.playerId);
        if (!target || !target.isSpectator) return;
        const seated = room.players.filter((p) => !p.isSpectator).length;
        if (seated >= room.settings.maxPlayers) {
          this.sendTo(connection, { type: "error", message: "Max player limit reached." });
          return;
        }
        room.players = room.players.map((p) =>
          p.id === cmd.playerId ? { ...p, isSpectator: false, queuedForNextRound: false } : p
        );
        if ((room.phase === "playing" || room.phase === "paused") && room.gameMasterState) {
          room.gameMasterState = injectPokerPlayer(
            room.gameMasterState as PokerMasterState,
            cmd.playerId
          );
          this.pushSystemChat(`${target.name} took a seat at the Poker table (dealt next hand).`);
        } else {
          this.pushSystemChat(`${target.name} took a seat at the table.`);
        }
        break;
      }
      case "remove_bot": {
        const target = room.players.find((p) => p.id === cmd.botId && p.isBot);
        if (!target) break;
        room.players = room.players.filter((p) => !(p.id === cmd.botId && p.isBot));
        if (
          room.selectedGame === "poker" &&
          (room.phase === "playing" || room.phase === "paused") &&
          room.gameMasterState
        ) {
          room.gameMasterState = removePokerPlayer(
            room.gameMasterState as PokerMasterState,
            cmd.botId
          );
          this.maybeRecordMatchStats();
          await this.scheduleNextAlarm();
        }
        this.pushSystemChat(`${target.name} left the table.`);
        break;
      }
      case "kick_player": {
        if (cmd.targetId === senderId) return;
        room.players = room.players.filter((p) => p.id !== cmd.targetId);
        for (const c of this.getConnections<ConnectionAttachment>()) {
          if (c.state?.playerId === cmd.targetId) {
            this.sendTo(c, { type: "kicked", reason: "Removed by host." });
            c.close(4000, "Kicked");
          }
        }
        this.pushSystemChat("A player was removed by the host.");
        break;
      }
      case "transfer_host": {
        const target = room.players.find((p) => p.id === cmd.targetId && !p.isBot);
        if (!target) return;
        room.players = room.players.map((p) => ({
          ...p,
          isHost: p.id === target.id
        }));
        this.pushSystemChat(`${target.name} is now the host.`);
        break;
      }
      case "switch_next_game": {
        const mod = GAME_REGISTRY[cmd.game];
        room.selectedGame = cmd.game;
        this.promoteQueuedSpectators(room);
        room.postMatchVotes = { rematchPlayerIds: [], nextGameVotes: {} };
        room.wagers = [];
        room.matchStatsRecorded = false;
        room.pausedRemainingMs = null;
        room.tutorialPausedByIds = [];
        room.turnDeadline = null;
        const seated = room.players.filter((p) => !p.isSpectator);
        if (seated.length >= mod.minPlayers && seated.length <= mod.maxPlayers) {
          room.phase = "playing";
          room.players = room.players.map((p) => ({ ...p, botTakeover: false, isReady: false }));
          room.gameMasterState = this.initGameWithNoRepeat(room, cmd.game, seated);
          this.pushSystemChat(`Host switched to ${cmd.game.toUpperCase()} — match started!`);
          await this.scheduleNextAlarm();
        } else {
          room.phase = "lobby";
          room.gameMasterState = null;
          room.players = room.players.map((p) => ({ ...p, botTakeover: false, isReady: false }));
          await this.ctx.storage.deleteAlarm();
          this.pushSystemChat(
            `Host switched next game to ${cmd.game.toUpperCase()} (${mod.minPlayers}–${mod.maxPlayers} players needed).`
          );
        }
        break;
      }
      case "start_game": {
        const mod = GAME_REGISTRY[room.selectedGame];
        const seated = room.players.filter((p) => !p.isSpectator);
        if (seated.length < mod.minPlayers) {
          this.sendTo(connection, {
            type: "error",
            message: `${room.selectedGame.toUpperCase()} needs at least ${mod.minPlayers} seated players.`
          });
          return;
        }
        if (seated.length > mod.maxPlayers) {
          this.sendTo(connection, {
            type: "error",
            message: `${room.selectedGame.toUpperCase()} supports at most ${mod.maxPlayers} players.`
          });
          return;
        }
        room.phase = "playing";
        room.pausedRemainingMs = null;
        room.tutorialPausedByIds = [];
        room.matchStatsRecorded = false;
        room.wagers = [];
        room.postMatchVotes = { rematchPlayerIds: [], nextGameVotes: {} };
        room.players = room.players.map((p) => ({ ...p, botTakeover: false, isReady: false }));
        room.gameMasterState = this.initGameWithNoRepeat(room, room.selectedGame, seated);
        this.pushSystemChat(`Started ${room.selectedGame.toUpperCase()}!`);
        await this.scheduleNextAlarm();
        break;
      }
      case "pause_game": {
        if (room.phase !== "playing") return;
        room.phase = "paused";
        room.pausedRemainingMs =
          room.turnDeadline !== null ? Math.max(0, room.turnDeadline - Date.now()) : null;
        room.turnDeadline = null;
        await this.ctx.storage.deleteAlarm();
        this.pushSystemChat("Game paused by host.");
        break;
      }
      case "resume_game": {
        if (room.phase !== "paused") return;
        room.phase = "playing";
        if (room.pausedRemainingMs !== null && room.pausedRemainingMs > 0) {
          room.turnDeadline = Date.now() + room.pausedRemainingMs;
          await this.ctx.storage.setAlarm(room.turnDeadline);
        } else {
          await this.scheduleNextAlarm();
        }
        room.pausedRemainingMs = null;
        this.pushSystemChat("Game resumed.");
        break;
      }
      case "return_to_lobby": {
        room.phase = "lobby";
        room.gameMasterState = null;
        room.turnDeadline = null;
        room.pausedRemainingMs = null;
        room.tutorialPausedByIds = [];
        room.matchStatsRecorded = false;
        room.wagers = [];
        room.postMatchVotes = { rematchPlayerIds: [], nextGameVotes: {} };
        this.promoteQueuedSpectators(room);
        room.players = room.players.map((p) => ({ ...p, botTakeover: false, isReady: false }));
        await this.ctx.storage.deleteAlarm();
        this.pushSystemChat("Returned to lobby.");
        break;
      }
    }

    this.persistState();
    this.broadcastSync();
  }
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({
        ok: true,
        service: "gamito-arcade-hub",
        d1Configured: Boolean(env.DB),
        r2Configured: Boolean(env.AVATARS)
      });
    }

    if (url.pathname === "/api/profile" && request.method === "GET") {
      const playerId = url.searchParams.get("playerId")?.trim();
      if (!playerId) {
        return Response.json({ error: "playerId required" }, { status: 400 });
      }
      if (!env.DB) {
        return Response.json({ ok: true, mode: "local", profile: null });
      }
      const row = await env.DB.prepare(
        "SELECT player_id, name, avatar, avatar_url, color, theme, coins, equipped_frame, unlocked_cosmetics FROM profiles WHERE player_id = ?"
      )
        .bind(playerId)
        .first();
      return Response.json({ ok: true, mode: "d1", profile: row ?? null });
    }

    if (url.pathname === "/api/profile" && request.method === "POST") {
      if (!env.DB) {
        return Response.json({ ok: true, mode: "local" });
      }
      try {
        const body = (await request.json()) as {
          playerId?: string;
          name?: string;
          avatar?: string;
          avatarUrl?: string;
          color?: string;
          theme?: string;
          coins?: number;
          equippedFrame?: string;
          unlockedCosmetics?: string[];
        };
        if (!body.playerId || !body.name) {
          return Response.json({ error: "Invalid profile" }, { status: 400 });
        }
        await env.DB.prepare(
          `INSERT INTO profiles (player_id, name, avatar, avatar_url, color, theme, coins, equipped_frame, unlocked_cosmetics, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(player_id) DO UPDATE SET
             name = excluded.name,
             avatar = excluded.avatar,
             avatar_url = excluded.avatar_url,
             color = excluded.color,
             theme = excluded.theme,
             coins = excluded.coins,
             equipped_frame = excluded.equipped_frame,
             unlocked_cosmetics = excluded.unlocked_cosmetics,
             updated_at = excluded.updated_at`
        )
          .bind(
            body.playerId.slice(0, 64),
            body.name.slice(0, 24),
            (body.avatar ?? "😎").slice(0, 16),
            (body.avatarUrl ?? "/assets/avatars/avatar-default.jpg").slice(0, 256),
            (body.color ?? "#6366f1").slice(0, 24),
            (body.theme ?? "obsidian").slice(0, 24),
            Math.max(0, Math.floor(body.coins ?? 1250)),
            (body.equippedFrame ?? "default").slice(0, 24),
            JSON.stringify(body.unlockedCosmetics ?? ["frame:default"]),
            Date.now()
          )
          .run();
        return Response.json({ ok: true, mode: "d1" });
      } catch {
        return Response.json({ error: "Failed to persist profile" }, { status: 500 });
      }
    }

    if (url.pathname === "/api/leaderboard" && request.method === "GET") {
      try {
        const sortParam = url.searchParams.get("sort");
        const sort =
          sortParam === "wins" || sortParam === "coins" || sortParam === "streak"
            ? sortParam
            : "points";
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const entries = await hub.hubGetLeaderboard(sort);
        return Response.json({ ok: true, mode: "hub", entries });
      } catch {
        return Response.json({ ok: true, mode: "local", entries: [] });
      }
    }

    if (url.pathname === "/api/social/player-profile" && request.method === "GET") {
      const playerId = url.searchParams.get("playerId")?.trim();
      if (!playerId) {
        return Response.json({ ok: false, profile: null }, { status: 400 });
      }
      try {
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const profile = await hub.hubGetPlayerProfile(playerId);
        return Response.json({ ok: true, profile });
      } catch {
        return Response.json({ ok: false, profile: null });
      }
    }

    if (url.pathname === "/api/stats/sync" && request.method === "POST") {
      try {
        const body = (await request.json()) as Parameters<typeof upsertHubCareerStats>[1];
        if (!body?.playerId || !body?.name) {
          return Response.json({ error: "Invalid stats payload" }, { status: 400 });
        }
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const result = await hub.hubUpsertCareerStats(body);
        return Response.json(result);
      } catch {
        return Response.json({ error: "Failed to sync stats" }, { status: 500 });
      }
    }

    if (url.pathname === "/api/social/presence" && request.method === "POST") {
      try {
        const body = (await request.json()) as HubPresenceInput;
        if (!body?.playerId || !body?.name) {
          return Response.json({ error: "Invalid presence payload" }, { status: 400 });
        }
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const data = await hub.hubSyncPresence(body);
        return Response.json(data);
      } catch {
        return Response.json({ ok: false, presences: [], hubFriendIds: [], incomingRequests: [], outgoingIds: [], roomSignals: [] });
      }
    }

    if (url.pathname === "/api/social/search" && request.method === "GET") {
      const q = url.searchParams.get("q") ?? "";
      const viewerId = url.searchParams.get("viewerId") ?? "";
      try {
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const players = await hub.hubSearchPlayers(q, viewerId);
        return Response.json({ ok: true, players });
      } catch {
        return Response.json({ ok: false, players: [] });
      }
    }

    if (url.pathname === "/api/social/open-rooms" && request.method === "GET") {
      const viewerId = url.searchParams.get("viewerId") ?? "";
      try {
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const rooms = await hub.hubGetOpenRooms(viewerId);
        return Response.json({ ok: true, rooms });
      } catch {
        return Response.json({ ok: false, rooms: [] });
      }
    }

    if (url.pathname === "/api/social/friend-request" && request.method === "POST") {
      try {
        const body = (await request.json()) as {
          action?: "send" | "cancel" | "accept" | "reject" | "remove" | "confirm_pair";
          fromId?: string;
          fromName?: string;
          fromAvatar?: string;
          toId?: string;
          requestId?: string;
          viewerId?: string;
        };
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        if (body.action === "cancel" && body.fromId && body.toId) {
          return Response.json(await hub.hubCancelFriendRequest(body.fromId, body.toId));
        }
        if ((body.action === "accept" || body.action === "reject") && body.requestId && body.viewerId) {
          return Response.json(
            await hub.hubRespondFriendRequest(body.requestId, body.viewerId, body.action === "accept")
          );
        }
        if (body.action === "remove" && body.fromId && body.toId) {
          return Response.json(await hub.hubRemoveFriendship(body.fromId, body.toId));
        }
        if (body.action === "confirm_pair" && body.fromId && body.toId) {
          return Response.json(await hub.hubConfirmFriendship(body.fromId, body.toId));
        }
        if (body.fromId && body.fromName && body.toId) {
          return Response.json(
            await hub.hubSendFriendRequest(
              {
                playerId: body.fromId,
                name: body.fromName,
                avatarUrl: body.fromAvatar ?? "/assets/avatars/avatar-default.jpg"
              },
              body.toId
            )
          );
        }
        return Response.json({ error: "Invalid friend request payload" }, { status: 400 });
      } catch {
        return Response.json({ ok: false }, { status: 500 });
      }
    }

    if (url.pathname === "/api/social/join-request" && request.method === "POST") {
      try {
        const body = (await request.json()) as {
          roomCode?: string;
          playerId?: string;
          name?: string;
          avatar?: string;
          avatarUrl?: string;
          color?: string;
          note?: string;
          statsSummary?: { wins: number; gamesPlayed: number; bestStreak: number };
        };
        const code = body.roomCode?.trim().toUpperCase();
        if (!code || !body.playerId || !body.name) {
          return Response.json({ error: "Missing roomCode or requester" }, { status: 400 });
        }
        // Enrich requester stats from Hub if client didn't supply them
        let statsSummary = body.statsSummary;
        if (!statsSummary) {
          try {
            const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
            const prof = await hub.hubGetPlayerProfile(body.playerId);
            if (prof) {
              statsSummary = {
                wins: prof.totalWins,
                gamesPlayed: prof.totalGames,
                bestStreak: prof.bestStreak
              };
            }
          } catch {
            // Optional enrichment
          }
        }
        const roomStub = await getServerByName(env.ArcadeRoom, code);
        const res = await roomStub.submitJoinRequest({
          playerId: body.playerId,
          name: body.name,
          avatar: body.avatar ?? "😎",
          avatarUrl: body.avatarUrl,
          color: body.color ?? "#6366f1",
          note: body.note,
          statsSummary
        });
        return Response.json(res);
      } catch {
        return Response.json({ ok: false, error: "Could not reach room" }, { status: 500 });
      }
    }

    if (url.pathname === "/api/community/channels" && request.method === "GET") {
      const ch = (url.searchParams.get("channel") ?? "general") as CommunityChannelDef["id"];
      const validCh = COMMUNITY_CHANNELS.some((c) => c.id === ch) ? ch : "general";
      try {
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const messages = await hub.hubGetChannelFeed(validCh);
        return Response.json({ ok: true, channels: COMMUNITY_CHANNELS, activeChannel: validCh, messages });
      } catch {
        return Response.json({ ok: false, channels: COMMUNITY_CHANNELS, activeChannel: validCh, messages: [] });
      }
    }

    if (url.pathname === "/api/community/messages" && request.method === "POST") {
      try {
        const body = (await request.json()) as {
          channelId?: CommunityChannelDef["id"];
          kind?: "text" | "lfg_room";
          authorId?: string;
          authorName?: string;
          authorAvatar?: string;
          text?: string;
          roomCode?: string;
          game?: GameId;
          maxPlayers?: number;
          requireApproval?: boolean;
        };
        if (!body.authorId || !body.authorName) {
          return Response.json({ ok: false, error: "Missing author" }, { status: 400 });
        }
        const validCh = COMMUNITY_CHANNELS.some((c) => c.id === body.channelId)
          ? body.channelId!
          : "general";
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const res = await hub.hubPostChannelMessage({
          channelId: validCh,
          kind: body.kind === "lfg_room" ? "lfg_room" : "text",
          authorId: body.authorId,
          authorName: body.authorName,
          authorAvatar: body.authorAvatar ?? "/assets/avatars/avatar-default.jpg",
          text: body.text ?? "",
          roomCode: body.roomCode,
          game: body.game,
          maxPlayers: body.maxPlayers,
          requireApproval: body.requireApproval
        });
        return Response.json(res, { status: res.ok ? 200 : 429 });
      } catch {
        return Response.json({ ok: false, error: "Failed to post message" }, { status: 500 });
      }
    }

    if (url.pathname === "/api/community/lfg" && request.method === "GET") {
      const viewerId = url.searchParams.get("viewerId") ?? "";
      try {
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const [players, openRooms] = await Promise.all([
          hub.hubGetLfgPlayers(viewerId),
          hub.hubGetOpenRooms(viewerId)
        ]);
        return Response.json({ ok: true, players, openRooms });
      } catch {
        return Response.json({ ok: false, players: [], openRooms: [] });
      }
    }

    if (url.pathname === "/api/community/clubs" && request.method === "GET") {
      const viewerId = url.searchParams.get("viewerId") ?? "";
      try {
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const clubs = await hub.hubGetClubs(viewerId);
        return Response.json({ ok: true, clubs });
      } catch {
        return Response.json({ ok: false, clubs: [] });
      }
    }

    if (url.pathname === "/api/community/clubs" && request.method === "POST") {
      try {
        const body = (await request.json()) as Parameters<typeof handleHubClubAction>[1];
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const res = await hub.hubClubAction(body);
        return Response.json(res, { status: res.ok ? 200 : 400 });
      } catch {
        return Response.json({ ok: false, error: "Club action failed" }, { status: 500 });
      }
    }

    if (url.pathname === "/api/social/room-invite" && request.method === "POST") {
      try {
        const body = (await request.json()) as {
          fromId?: string;
          fromName?: string;
          fromAvatar?: string;
          toId?: string;
          roomCode?: string;
          game?: GameId;
        };
        if (!body.fromId || !body.fromName || !body.toId || !body.roomCode) {
          return Response.json({ error: "Invalid invite payload" }, { status: 400 });
        }
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const res = await hub.hubPushRoomSignal({
          kind: "room_invite",
          fromId: body.fromId,
          fromName: body.fromName,
          fromAvatar: body.fromAvatar ?? "/assets/avatars/avatar-default.jpg",
          toId: body.toId,
          roomCode: body.roomCode.toUpperCase(),
          game: body.game
        });
        return Response.json(res);
      } catch {
        return Response.json({ ok: false }, { status: 500 });
      }
    }

    if (url.pathname === "/api/social/signal-ack" && request.method === "POST") {
      try {
        const body = (await request.json()) as { viewerId?: string; signalIds?: string[] };
        if (!body.viewerId || !Array.isArray(body.signalIds)) {
          return Response.json({ ok: false }, { status: 400 });
        }
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        return Response.json(await hub.hubAckSignals(body.viewerId, body.signalIds));
      } catch {
        return Response.json({ ok: false }, { status: 500 });
      }
    }

    if (url.pathname === "/api/push/subscribe" && request.method === "POST") {
      if (!env.DB) {
        return Response.json({ ok: true, mode: "local" });
      }
      try {
        const body = (await request.json()) as {
          playerId?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
        };
        if (!body.playerId || !body.endpoint) {
          return Response.json({ error: "Invalid push subscription" }, { status: 400 });
        }
        await env.DB.prepare(
          `INSERT INTO push_subscriptions (player_id, endpoint, p256dh, auth, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(player_id) DO UPDATE SET
             endpoint = excluded.endpoint,
             p256dh = excluded.p256dh,
             auth = excluded.auth,
             updated_at = excluded.updated_at`
        )
          .bind(
            body.playerId.slice(0, 64),
            body.endpoint.slice(0, 512),
            (body.p256dh ?? "").slice(0, 256),
            (body.auth ?? "").slice(0, 256),
            Date.now()
          )
          .run();
        return Response.json({ ok: true, mode: "d1" });
      } catch {
        return Response.json({ error: "Failed to save subscription" }, { status: 500 });
      }
    }

    if (url.pathname === "/api/avatar" && request.method === "POST") {
      try {
        const contentType = request.headers.get("content-type") ?? "";
        if (contentType.includes("application/json")) {
          const body = (await request.json()) as { dataUrl?: string };
          const rawUrl = body?.dataUrl?.trim() ?? "";
          if (!rawUrl.startsWith("data:image/") || rawUrl.length > 42_000) {
            return Response.json({ ok: false, error: "Invalid avatar data" }, { status: 400 });
          }
          const mimeMatch = /^data:(image\/[a-zA-Z0-9+.-]+)[;,]/.exec(rawUrl);
          const mime = mimeMatch?.[1] ?? "image/jpeg";
          const id = `av_${cryptoRandomId(16)}`;
          const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
          await hub.hubSaveAvatar(id, mime, rawUrl);
          return Response.json({ ok: true, url: `/api/avatar/db/${id}` });
        }

        if (!env.AVATARS) {
          return Response.json({ ok: false, fallback: "local" }, { status: 200 });
        }
        const key = `avatars/${cryptoRandomId(16)}.webp`;
        await env.AVATARS.put(key, request.body, {
          httpMetadata: { contentType: contentType || "image/webp" }
        });
        return Response.json({ ok: true, url: `/api/avatar/${key}` });
      } catch {
        return Response.json({ ok: false, fallback: "local" }, { status: 200 });
      }
    }

    if (url.pathname.startsWith("/api/avatar/db/") && request.method === "GET") {
      const id = url.pathname.slice("/api/avatar/db/".length).trim();
      if (!id) return new Response("Not found", { status: 404 });
      try {
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const rec = await hub.hubGetAvatar(id);
        if (!rec) return new Response("Not found", { status: 404 });
        const cacheHeaders = {
          "Content-Type": rec.mime,
          "Cache-Control": "public, max-age=31536000, immutable"
        };
        if (rec.data.startsWith("data:image/svg+xml;utf8,")) {
          const svg = decodeURIComponent(rec.data.slice("data:image/svg+xml;utf8,".length));
          return new Response(svg, { headers: cacheHeaders });
        }
        const b64Idx = rec.data.indexOf(";base64,");
        if (b64Idx !== -1) {
          const binStr = atob(rec.data.slice(b64Idx + 8));
          const bytes = new Uint8Array(binStr.length);
          for (let i = 0; i < binStr.length; i++) {
            bytes[i] = binStr.charCodeAt(i);
          }
          return new Response(bytes, { headers: cacheHeaders });
        }
        return new Response("Invalid avatar", { status: 400 });
      } catch {
        return new Response("Unavailable", { status: 503 });
      }
    }

    if (url.pathname.startsWith("/api/avatar/avatars/") && env.AVATARS) {
      const key = url.pathname.replace(/^\/api\/avatar\//, "");
      const obj = await env.AVATARS.get(key);
      if (!obj) return new Response("Not found", { status: 404 });
      return new Response(obj.body, {
        headers: {
          "Content-Type": obj.httpMetadata?.contentType ?? "image/webp",
          "Cache-Control": "public, max-age=31536000, immutable"
        }
      });
    }

    if (url.pathname === "/api/auth/config" && request.method === "GET") {
      const isLocalhost = url.hostname === "127.0.0.1" || url.hostname === "localhost";
      const smsConfigured = Boolean(
        (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER) ||
          env.OTP_WEBHOOK_URL
      );
      return Response.json({
        ok: true,
        googleEnabled: Boolean(env.GOOGLE_CLIENT_ID),
        googleClientId: env.GOOGLE_CLIENT_ID ?? null,
        phoneEnabled: true,
        smsConfigured,
        devOtpFallback: isLocalhost || env.ALLOW_DEV_OTP === "1"
      });
    }

    if (url.pathname === "/api/auth/phone/send" && request.method === "POST") {
      try {
        const body = (await request.json()) as { phone?: string };
        const phone = normalizePhoneE164(body?.phone ?? "");
        if (!phone) {
          return Response.json(
            { ok: false, error: "Enter a valid phone number with country code (e.g. +919876543210)." },
            { status: 400 }
          );
        }
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const hmacSecret = await hub.hubGetHmacSecret(env.AUTH_SECRET);
        const code = randomSixDigitOtp();
        const codeHash = await sha256Hex(`${phone}:${code}:${hmacSecret}`);
        const rateRes = await hub.hubRecordOtpChallenge(phone, codeHash);
        if (!rateRes.ok) {
          return Response.json({ ok: false, error: rateRes.error }, { status: 429 });
        }
        const isLocalhost = url.hostname === "127.0.0.1" || url.hostname === "localhost";
        const smsRes = await dispatchSmsOtp({ phone, code, env, isLocalhost });
        if (!smsRes.delivered) {
          return Response.json(
            { ok: false, error: smsRes.error ?? "Failed to deliver OTP." },
            { status: smsRes.mode === "unconfigured" ? 503 : 502 }
          );
        }
        return Response.json({
          ok: true,
          mode: smsRes.mode,
          ...(smsRes.devPreviewCode ? { devPreviewCode: smsRes.devPreviewCode } : {})
        });
      } catch {
        return Response.json({ ok: false, error: "Failed to process phone OTP request." }, { status: 500 });
      }
    }

    if (url.pathname === "/api/auth/phone/verify" && request.method === "POST") {
      try {
        const body = (await request.json()) as {
          phone?: string;
          code?: string;
          sessionToken?: string;
          localProfile?: SyncableProfileSnapshot;
          localStats?: Partial<CareerStatsState>;
          localCoins?: number;
        };
        const phone = normalizePhoneE164(body?.phone ?? "");
        const code = (body?.code ?? "").trim();
        if (!phone || !/^\d{6}$/.test(code) || !body.localProfile?.playerId) {
          return Response.json({ ok: false, error: "Invalid phone number or 6-digit OTP." }, { status: 400 });
        }
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const hmacSecret = await hub.hubGetHmacSecret(env.AUTH_SECRET);
        const codeHash = await sha256Hex(`${phone}:${code}:${hmacSecret}`);
        const check = await hub.hubConsumeOtpChallenge(phone, codeHash);
        if (!check.ok) {
          return Response.json({ ok: false, error: check.error }, { status: 400 });
        }

        const existingSession = body.sessionToken
          ? await verifyAuthSessionToken(body.sessionToken, hmacSecret)
          : null;
        const linked = await hub.hubResolveOrLinkAuthAccount({
          provider: "phone",
          authKey: `phone:${phone}`,
          phone,
          authenticatedPlayerId: existingSession?.playerId ?? null,
          localProfile: body.localProfile,
          localStats: body.localStats ?? null,
          localCoins: body.localCoins
        });
        const sessionToken = await signAuthSessionToken(linked.playerId, hmacSecret);
        return Response.json({ ok: true, sessionToken, ...linked });
      } catch {
        return Response.json({ ok: false, error: "Phone verification failed." }, { status: 500 });
      }
    }

    if (url.pathname === "/api/auth/google/start" && request.method === "GET") {
      if (!env.GOOGLE_CLIENT_ID) {
        return Response.redirect(
          `${url.origin}/?authError=${encodeURIComponent("Google OAuth is not configured on the server yet (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET).")}`,
          302
        );
      }
      const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
      const hmacSecret = await hub.hubGetHmacSecret(env.AUTH_SECRET);
      const stateToken = await signAuthSessionToken(`oauth_state:${cryptoRandomId(10)}`, hmacSecret);
      const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      googleUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
      googleUrl.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
      googleUrl.searchParams.set("response_type", "code");
      googleUrl.searchParams.set("scope", "openid email profile");
      googleUrl.searchParams.set("prompt", "select_account");
      googleUrl.searchParams.set("state", stateToken);
      return Response.redirect(googleUrl.toString(), 302);
    }

    if (url.pathname === "/api/auth/google/callback" && request.method === "GET") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const errParam = url.searchParams.get("error");
      if (errParam) {
        return Response.redirect(
          `${url.origin}/?authError=${encodeURIComponent(`Google sign-in cancelled (${errParam})`)}`,
          302
        );
      }
      if (!code || !state || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
        return Response.redirect(
          `${url.origin}/?authError=${encodeURIComponent("Google OAuth callback configuration incomplete.")}`,
          302
        );
      }
      const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
      const hmacSecret = await hub.hubGetHmacSecret(env.AUTH_SECRET);
      const stateOk = await verifyAuthSessionToken(state, hmacSecret);
      if (!stateOk || !stateOk.playerId.startsWith("oauth_state:")) {
        return Response.redirect(
          `${url.origin}/?authError=${encodeURIComponent("Invalid OAuth state. Please try again.")}`,
          302
        );
      }
      const exchanged = await exchangeGoogleAuthCode({
        code,
        redirectUri: `${url.origin}/api/auth/google/callback`,
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET
      });
      if (!exchanged.ok) {
        return Response.redirect(
          `${url.origin}/?authError=${encodeURIComponent(exchanged.error)}`,
          302
        );
      }
      // Pack verified identity briefly into signed handoff token so the client can supply its local guest stats for lossless merge
      const handoff = await signAuthSessionToken(
        JSON.stringify({
          kind: "google_handoff",
          sub: exchanged.user.sub,
          email: exchanged.user.email,
          name: exchanged.user.name,
          picture: exchanged.user.picture
        }),
        hmacSecret
      );
      return Response.redirect(
        `${url.origin}/?googleAuthToken=${encodeURIComponent(handoff)}`,
        302
      );
    }

    if (url.pathname === "/api/auth/google" && request.method === "POST") {
      try {
        const body = (await request.json()) as {
          idToken?: string;
          googleHandoffToken?: string;
          sessionToken?: string;
          localProfile?: SyncableProfileSnapshot;
          localStats?: Partial<CareerStatsState>;
          localCoins?: number;
        };
        if (!body.localProfile?.playerId) {
          return Response.json({ ok: false, error: "Missing local player profile." }, { status: 400 });
        }
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const hmacSecret = await hub.hubGetHmacSecret(env.AUTH_SECRET);

        let googleUser: { sub: string; email: string; name?: string; picture?: string } | null = null;
        if (body.googleHandoffToken) {
          const verified = await verifyAuthSessionToken(body.googleHandoffToken, hmacSecret);
          if (verified) {
            try {
              const parsed = JSON.parse(verified.playerId) as {
                kind?: string;
                sub?: string;
                email?: string;
                name?: string;
                picture?: string;
              };
              if (parsed.kind === "google_handoff" && parsed.sub && parsed.email) {
                googleUser = {
                  sub: parsed.sub,
                  email: parsed.email,
                  ...(parsed.name ? { name: parsed.name } : {}),
                  ...(parsed.picture ? { picture: parsed.picture } : {})
                };
              }
            } catch {
              // Invalid payload
            }
          }
          if (!googleUser) {
            return Response.json({ ok: false, error: "Expired Google sign-in token. Please try again." }, { status: 401 });
          }
        } else if (body.idToken) {
          const check = await verifyGoogleIdToken(body.idToken, env.GOOGLE_CLIENT_ID);
          if (!check.ok) {
            return Response.json({ ok: false, error: check.error }, { status: 401 });
          }
          googleUser = check.user;
        } else {
          return Response.json({ ok: false, error: "Google token required." }, { status: 400 });
        }

        const existingSession = body.sessionToken
          ? await verifyAuthSessionToken(body.sessionToken, hmacSecret)
          : null;
        const linked = await hub.hubResolveOrLinkAuthAccount({
          provider: "google",
          authKey: `google:${googleUser.sub}`,
          email: googleUser.email,
          googleSub: googleUser.sub,
          displayName: googleUser.name,
          avatarFromProvider: googleUser.picture,
          authenticatedPlayerId: existingSession?.playerId ?? null,
          localProfile: body.localProfile,
          localStats: body.localStats ?? null,
          localCoins: body.localCoins
        });
        const sessionToken = await signAuthSessionToken(linked.playerId, hmacSecret);
        return Response.json({ ok: true, sessionToken, ...linked });
      } catch {
        return Response.json({ ok: false, error: "Google authentication failed." }, { status: 500 });
      }
    }

    if (url.pathname === "/api/auth/me" && request.method === "GET") {
      const authHeader = request.headers.get("authorization") ?? "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!token) {
        return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
      }
      const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
      const hmacSecret = await hub.hubGetHmacSecret(env.AUTH_SECRET);
      const verified = await verifyAuthSessionToken(token, hmacSecret);
      if (!verified) {
        return Response.json({ ok: false, error: "Invalid or expired session" }, { status: 401 });
      }
      const snap = await hub.hubGetFullAccountSnapshot(verified.playerId);
      return Response.json({ ok: true, playerId: verified.playerId, ...snap });
    }

    if (url.pathname === "/api/auth/sync" && request.method === "POST") {
      const authHeader = request.headers.get("authorization") ?? "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!token) {
        return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
      }
      try {
        const body = (await request.json()) as {
          profile?: SyncableProfileSnapshot;
          stats?: Partial<CareerStatsState>;
          coins?: number;
        };
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const hmacSecret = await hub.hubGetHmacSecret(env.AUTH_SECRET);
        const verified = await verifyAuthSessionToken(token, hmacSecret);
        if (!verified || !body.profile) {
          return Response.json({ ok: false, error: "Unauthorized or invalid payload" }, { status: 401 });
        }
        const saved = await hub.hubSaveFullAccountSnapshot({
          playerId: verified.playerId,
          profile: body.profile,
          stats: body.stats ?? null,
          coins: body.coins ?? 1250
        });
        return Response.json({ ok: true, ...saved });
      } catch {
        return Response.json({ ok: false, error: "Cloud sync failed." }, { status: 500 });
      }
    }

    if (url.pathname === "/api/auth/unlink" && request.method === "POST") {
      const authHeader = request.headers.get("authorization") ?? "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!token) {
        return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
      }
      try {
        const body = (await request.json()) as { provider?: AuthProviderKind };
        if (body.provider !== "phone" && body.provider !== "google") {
          return Response.json({ ok: false, error: "Invalid provider" }, { status: 400 });
        }
        const hub = await getServerByName(env.ArcadeRoom, "__SOCIAL_HUB__");
        const hmacSecret = await hub.hubGetHmacSecret(env.AUTH_SECRET);
        const verified = await verifyAuthSessionToken(token, hmacSecret);
        if (!verified) {
          return Response.json({ ok: false, error: "Invalid session" }, { status: 401 });
        }
        const res = await hub.hubUnlinkAuthProvider(verified.playerId, body.provider);
        return Response.json(res, { status: res.ok ? 200 : 400 });
      } catch {
        return Response.json({ ok: false, error: "Unlink failed." }, { status: 500 });
      }
    }

    const partyResponse = await routePartykitRequest(request, env);
    if (partyResponse) {
      return partyResponse;
    }

    // Never return index.html (text/html) for missing versioned .js/.css/.png asset requests
    if (url.pathname === "/privacy") {
      return env.ASSETS.fetch(new Request(new URL("/privacy.html", url.origin)));
    }
    if (url.pathname.includes(".")) {
      const assetResponse = await env.ASSETS.fetch(request);
      if (assetResponse.status === 404) {
        return new Response("Asset not found", {
          status: 404,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store"
          }
        });
      }
      const isEntry =
        url.pathname === "/index.html" ||
        url.pathname === "/sw.js" ||
        url.pathname === "/registerSW.js" ||
        url.pathname === "/manifest.json";
      if (isEntry) {
        const headers = new Headers(assetResponse.headers);
        headers.set("Cache-Control", "no-cache, must-revalidate");
        return new Response(assetResponse.body, {
          status: assetResponse.status,
          statusText: assetResponse.statusText,
          headers
        });
      }
      return assetResponse;
    }

    const spaRes = await env.ASSETS.fetch(new Request(new URL("/index.html", url.origin)));
    const headers = new Headers(spaRes.headers);
    headers.set("Cache-Control", "no-cache, must-revalidate");
    return new Response(spaRes.body, {
      status: spaRes.status,
      statusText: spaRes.statusText,
      headers
    });
  }
};
