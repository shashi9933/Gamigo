import * as v from "valibot";
import type { GameId, Player, RoomSettings } from "./engine";
import type { WordleConfig, WordlePublicState } from "./games/wordle/types";
import type { UnoConfig, UnoPublicState } from "./games/uno/types";
import type { PokerConfig, PokerPublicState } from "./games/poker/types";
import type { LudoConfig, LudoPublicState } from "./games/ludo/types";
import type { SnakesConfig, SnakesPublicState } from "./games/snakes/types";
import type { ScribbleConfig, ScribblePublicState } from "./games/scribble/types";

export interface GameConfigs {
  wordle: WordleConfig;
  uno: UnoConfig;
  poker: PokerConfig;
  ludo: LudoConfig;
  snakes: SnakesConfig;
  scribble: ScribbleConfig;
}

export type PublicGameState =
  | { game: "wordle"; state: WordlePublicState }
  | { game: "uno"; state: UnoPublicState }
  | { game: "poker"; state: PokerPublicState }
  | { game: "ludo"; state: LudoPublicState }
  | { game: "snakes"; state: SnakesPublicState }
  | { game: "scribble"; state: ScribblePublicState };

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  avatar: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface ReactionEvent {
  id: string;
  playerId: string;
  playerName: string;
  emoji: string;
  soundId?: string;
  label?: string;
  timestamp: number;
}

export interface SessionPlayerStat {
  score: number;
  wins: number;
  gamesPlayed: number;
}

export interface RoomSnapshot {
  roomCode: string;
  phase: "lobby" | "playing" | "paused" | "finished";
  selectedGame: GameId;
  settings: RoomSettings;
  gameConfigs: GameConfigs;
  players: Player[];
  chat: ChatMessage[];
  turnDeadline: number | null;
  pausedRemainingMs: number | null;
  gameState: PublicGameState | null;
  sessionStats: Record<string, SessionPlayerStat>;
  viewerId: string;
}

export type ClientMessage =
  | {
      type: "join";
      playerId: string;
      name: string;
      avatar: string;
      color: string;
      spectator?: boolean;
    }
  | {
      type: "update_profile";
      name: string;
      avatar: string;
      color: string;
    }
  | { type: "toggle_spectator"; spectator: boolean }
  | { type: "select_game"; game: GameId }
  | { type: "update_room_settings"; settings: Partial<RoomSettings> }
  | { type: "update_game_config"; game: GameId; config: Record<string, unknown> }
  | { type: "add_bot"; name?: string }
  | { type: "remove_bot"; botId: string }
  | { type: "kick_player"; targetId: string }
  | { type: "transfer_host"; targetId: string }
  | { type: "start_game" }
  | { type: "pause_game" }
  | { type: "resume_game" }
  | { type: "return_to_lobby" }
  | { type: "game_action"; action: Record<string, unknown> }
  | { type: "chat"; text: string }
  | { type: "reaction"; emoji: string; soundId?: string; label?: string }
  | { type: "request_sync" };

export type ServerMessage =
  | { type: "state_sync"; snapshot: RoomSnapshot }
  | { type: "chat_message"; message: ChatMessage }
  | { type: "reaction"; reaction: ReactionEvent }
  | { type: "error"; message: string }
  | { type: "kicked"; reason: string };

export const ClientMessageSchema = v.variant("type", [
  v.object({
    type: v.literal("join"),
    playerId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
    name: v.pipe(v.string(), v.minLength(1), v.maxLength(24)),
    avatar: v.pipe(v.string(), v.minLength(1), v.maxLength(16)),
    color: v.pipe(v.string(), v.minLength(3), v.maxLength(24)),
    spectator: v.optional(v.boolean())
  }),
  v.object({
    type: v.literal("update_profile"),
    name: v.pipe(v.string(), v.minLength(1), v.maxLength(24)),
    avatar: v.pipe(v.string(), v.minLength(1), v.maxLength(16)),
    color: v.pipe(v.string(), v.minLength(3), v.maxLength(24))
  }),
  v.object({
    type: v.literal("toggle_spectator"),
    spectator: v.boolean()
  }),
  v.object({
    type: v.literal("select_game"),
    game: v.picklist(["wordle", "uno", "poker", "ludo", "snakes", "scribble"])
  }),
  v.object({
    type: v.literal("update_room_settings"),
    settings: v.object({
      maxPlayers: v.optional(v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(10))),
      turnTimerSeconds: v.optional(v.picklist([0, 10, 15, 30, 60])),
      allowSpectators: v.optional(v.boolean()),
      autoBotOnDisconnect: v.optional(v.boolean())
    })
  }),
  v.object({
    type: v.literal("update_game_config"),
    game: v.picklist(["wordle", "uno", "poker", "ludo", "snakes", "scribble"]),
    config: v.record(v.string(), v.unknown())
  }),
  v.object({
    type: v.literal("add_bot"),
    name: v.optional(v.pipe(v.string(), v.maxLength(24)))
  }),
  v.object({
    type: v.literal("remove_bot"),
    botId: v.string()
  }),
  v.object({
    type: v.literal("kick_player"),
    targetId: v.string()
  }),
  v.object({
    type: v.literal("transfer_host"),
    targetId: v.string()
  }),
  v.object({ type: v.literal("start_game") }),
  v.object({ type: v.literal("pause_game") }),
  v.object({ type: v.literal("resume_game") }),
  v.object({ type: v.literal("return_to_lobby") }),
  v.object({
    type: v.literal("game_action"),
    action: v.record(v.string(), v.unknown())
  }),
  v.object({
    type: v.literal("chat"),
    text: v.pipe(v.string(), v.minLength(1), v.maxLength(280))
  }),
  v.object({
    type: v.literal("reaction"),
    emoji: v.pipe(v.string(), v.minLength(1), v.maxLength(16)),
    soundId: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(32))),
    label: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(24)))
  }),
  v.object({ type: v.literal("request_sync") })
]);
