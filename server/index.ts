import {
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
  ClientMessageSchema,
  type ChatMessage,
  type ClientMessage,
  type GameConfigs,
  type PublicGameState,
  type RoomSnapshot,
  type ServerMessage,
  type SessionPlayerStat
} from "../shared/protocol";
import { cryptoRandomId } from "../shared/random";

interface Env {
  ArcadeRoom: DurableObjectNamespace<ArcadeRoom>;
  ASSETS: Fetcher;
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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  gameMasterState: any | null;
  sessionStats: Record<string, SessionPlayerStat>;
  matchStatsRecorded: boolean;
  /** Tracks timestamp when a player's socket closed (e.g. mobile minimize) before marking offline */
  backgroundedAt: Record<string, number>;
}

/** 60s grace period before a minimized mobile client is marked disconnected / bot-taken-over */
const BACKGROUND_GRACE_MS = 60_000;

const BOT_AVATARS = ["🤖", "🦊", "🐼", "🐸", "🐙", "🦁", "🦉", "🐲"];
const BOT_COLORS = ["#6366f1", "#ec4899", "#10b981", "#f59e0b", "#06b6d4", "#8b5cf6"];

function defaultSettings(): RoomSettings {
  return {
    maxPlayers: 8,
    turnTimerSeconds: 30,
    allowSpectators: true,
    autoBotOnDisconnect: true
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

  private buildSnapshotFor(viewerId: string): RoomSnapshot {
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

    return {
      roomCode: room.roomCode,
      phase: room.phase,
      selectedGame: room.selectedGame,
      settings: room.settings,
      gameConfigs: room.gameConfigs,
      players: room.players,
      chat: room.chat,
      turnDeadline: room.turnDeadline,
      pausedRemainingMs: room.pausedRemainingMs,
      gameState: projected,
      sessionStats: room.sessionStats,
      viewerId
    };
  }

  private broadcastSync(): void {
    for (const conn of this.getConnections<ConnectionAttachment>()) {
      const viewerId = conn.state?.playerId ?? `anon_${conn.id}`;
      this.sendTo(conn, {
        type: "state_sync",
        snapshot: this.buildSnapshotFor(viewerId)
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

  private maybeRecordMatchStats(): void {
    const room = this.getRoom();
    if (!room.gameMasterState || room.matchStatsRecorded) return;
    const mod = GAME_REGISTRY[room.selectedGame];
    if (!mod.isMatchOver?.(room.gameMasterState)) return;

    room.matchStatsRecorded = true;
    room.phase = "finished";
    room.turnDeadline = null;
    const winners = new Set(mod.getMatchWinners?.(room.gameMasterState) ?? []);

    room.players = room.players.map((p) => {
      if (p.isSpectator) return p;
      const isWinner = winners.has(p.id);
      const nextScore = p.score + (isWinner ? 100 : 25);
      const nextWins = p.wins + (isWinner ? 1 : 0);
      const nextGames = p.gamesPlayed + 1;
      room.sessionStats[p.id] = {
        score: nextScore,
        wins: nextWins,
        gamesPlayed: nextGames
      };
      return {
        ...p,
        score: nextScore,
        wins: nextWins,
        gamesPlayed: nextGames
      };
    });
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

    const activeIds = mod.getActiveTurnPlayerIds?.(room.gameMasterState) ?? [];
    const hasBotTurn = activeIds.some((pid) => {
      const p = room.players.find((pl) => pl.id === pid);
      return Boolean(p && (p.isBot || (p.botTakeover && !p.connected)));
    });

    if (room.settings.turnTimerSeconds > 0 && activeIds.length > 0) {
      room.turnDeadline = now + room.settings.turnTimerSeconds * 1000;
    } else {
      room.turnDeadline = null;
    }

    let nextAlarm: number | null = null;
    if (hasBotTurn) {
      const botDelayMs = mod.getBotDelayMs?.(room.gameMasterState) ?? 1500;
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
        room.players = room.players.map((p) => {
          if (p.id !== pid) return p;
          const takeover =
            room.settings.autoBotOnDisconnect && room.phase === "playing" && !p.isSpectator;
          return { ...p, connected: false, botTakeover: takeover };
        });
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
      if (existing) {
        room.players = room.players.map((p) =>
          p.id === cmd.playerId
            ? {
                ...p,
                name: cmd.name,
                avatar: cmd.avatar,
                color: cmd.color,
                connected: true,
                botTakeover: false
              }
            : p
        );
      } else {
        const seatedCount = room.players.filter((p) => !p.isSpectator).length;
        const shouldSpectate =
          Boolean(cmd.spectator) ||
          room.phase !== "lobby" ||
          seatedCount >= room.settings.maxPlayers;

        if (shouldSpectate && !room.settings.allowSpectators) {
          this.sendTo(connection, {
            type: "error",
            message: "Room is full or in progress and spectators are disabled."
          });
          return;
        }

        const hasHumanHost = room.players.some((p) => p.isHost && !p.isBot);
        const priorStat = room.sessionStats[cmd.playerId];
        const newPlayer: Player = {
          id: cmd.playerId,
          name: cmd.name,
          avatar: cmd.avatar,
          color: cmd.color,
          isHost: !hasHumanHost,
          isBot: false,
          isSpectator: shouldSpectate,
          connected: true,
          botTakeover: false,
          score: priorStat?.score ?? 0,
          wins: priorStat?.wins ?? 0,
          gamesPlayed: priorStat?.gamesPlayed ?? 0
        };
        room.players = [...room.players, newPlayer];
        this.pushSystemChat(
          `${cmd.name} joined${shouldSpectate ? " as spectator" : ""}.`
        );
      }
      this.persistState();
      this.broadcastSync();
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
      room.players = room.players.map((p) =>
        p.id === senderId
          ? { ...p, name: cmd.name, avatar: cmd.avatar, color: cmd.color }
          : p
      );
      this.persistState();
      this.broadcastSync();
      return;
    }

    if (cmd.type === "toggle_spectator") {
      if (room.phase !== "lobby" && !cmd.spectator) {
        this.sendTo(connection, { type: "error", message: "Can only take a seat in Lobby." });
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
        p.id === senderId ? { ...p, isSpectator: cmd.spectator } : p
      );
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
          avatar: sender.avatar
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
          avatar: sender.avatar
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

    // Host-only controls below
    if (!sender.isHost) {
      this.sendTo(connection, { type: "error", message: "Only the host can do that." });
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
        this.pushSystemChat(`Host switched game to ${cmd.game.toUpperCase()}.`);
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
        this.pushSystemChat(`${bot.name} joined the table.`);
        break;
      }
      case "remove_bot": {
        room.players = room.players.filter((p) => !(p.id === cmd.botId && p.isBot));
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
        room.matchStatsRecorded = false;
        room.gameMasterState = mod.init(seated, room.gameConfigs[room.selectedGame]);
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
        room.matchStatsRecorded = false;
        room.players = room.players.map((p) => ({ ...p, botTakeover: false }));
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
      return Response.json({ ok: true, service: "gamito-arcade-hub" });
    }

    const partyResponse = await routePartykitRequest(request, env);
    if (partyResponse) {
      return partyResponse;
    }

    return env.ASSETS.fetch(request);
  }
};
