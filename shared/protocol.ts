import * as v from "valibot";
import type { GameId, Player, RoomSettings } from "./engine";
import type { WordleConfig, WordlePublicState } from "./games/wordle/types";
import type { UnoConfig, UnoPublicState } from "./games/uno/types";
import type { PokerConfig, PokerPublicState } from "./games/poker/types";
import type { LudoConfig, LudoPublicState } from "./games/ludo/types";
import type { SnakesConfig, SnakesPublicState } from "./games/snakes/types";
import type { ScribbleConfig, ScribblePublicState } from "./games/scribble/types";
import type { CrosswordConfig, CrosswordPublicState } from "./games/crossword/types";
import type { CrossplayConfig, CrossplayPublicState } from "./games/crossplay/types";
import type { ImposterConfig, ImposterPublicState } from "./games/imposter/types";
import type { SpyfallConfig, SpyfallPublicState } from "./games/spyfall/types";
import type { WerewolfConfig, WerewolfPublicState } from "./games/werewolf/types";
import type { MafiaConfig, MafiaPublicState } from "./games/mafia/types";
import type { Connect4Config, Connect4PublicState } from "./games/connect4/types";
import type { TicTacToeConfig, TicTacToePublicState } from "./games/tictactoe/types";
import type { DotsConfig, DotsPublicState } from "./games/dots/types";
import type { RpsConfig, RpsPublicState } from "./games/rps/types";
import type { BluffConfig, BluffPublicState } from "./games/bluff/types";
import type { TeenPattiConfig, TeenPattiPublicState } from "./games/teenpatti/types";
import type { BlackjackConfig, BlackjackPublicState } from "./games/blackjack/types";
import type { ChessConfig, ChessPublicState } from "./games/chess/types";
import type { CheckersConfig, CheckersPublicState } from "./games/checkers/types";
import type { OthelloConfig, OthelloPublicState } from "./games/othello/types";
import type { BattleshipConfig, BattleshipPublicState } from "./games/battleship/types";
import type { MancalaConfig, MancalaPublicState } from "./games/mancala/types";
import type { CarromConfig, CarromPublicState } from "./games/carrom/types";
import type { DominoConfig, DominoPublicState } from "./games/dominoes/types";
import type { CodenamesConfig, CodenamesPublicState } from "./games/codenames/types";
import type { GarticConfig, GarticPublicState } from "./games/gartic/types";
import type { MindSyncConfig, MindSyncPublicState } from "./games/mindsync/types";
import type { CoupConfig, CoupPublicState } from "./games/coup/types";
import type { CallbreakConfig, CallbreakPublicState } from "./games/callbreak/types";
import type { RummyConfig, RummyPublicState } from "./games/rummy/types";
import type { CategoriesConfig, CategoriesPublicState } from "./games/categories/types";
import type { Group4Config, Group4PublicState } from "./games/group4/types";
import type { PocketTanksConfig, PocketTanksPublicState } from "./games/pocket-tanks/types";
import type { DivyastraConfig, DivyastraPublicState } from "./games/divyastra/types";

export interface GameConfigs {
  wordle: WordleConfig;
  uno: UnoConfig;
  poker: PokerConfig;
  ludo: LudoConfig;
  snakes: SnakesConfig;
  scribble: ScribbleConfig;
  crossword: CrosswordConfig;
  crossplay: CrossplayConfig;
  imposter: ImposterConfig;
  spyfall: SpyfallConfig;
  werewolf: WerewolfConfig;
  mafia: MafiaConfig;
  connect4: Connect4Config;
  tictactoe: TicTacToeConfig;
  dots: DotsConfig;
  rps: RpsConfig;
  bluff: BluffConfig;
  teenpatti: TeenPattiConfig;
  blackjack: BlackjackConfig;
  chess: ChessConfig;
  checkers: CheckersConfig;
  othello: OthelloConfig;
  battleship: BattleshipConfig;
  mancala: MancalaConfig;
  carrom: CarromConfig;
  dominoes: DominoConfig;
  codenames: CodenamesConfig;
  gartic: GarticConfig;
  mindsync: MindSyncConfig;
  coup: CoupConfig;
  callbreak: CallbreakConfig;
  rummy: RummyConfig;
  categories: CategoriesConfig;
  group4: Group4Config;
  "pocket-tanks": PocketTanksConfig;
  "tank-ultra": PocketTanksConfig;
  divyastra: DivyastraConfig;
}

export type PublicGameState =
  | { game: "wordle"; state: WordlePublicState }
  | { game: "uno"; state: UnoPublicState }
  | { game: "poker"; state: PokerPublicState }
  | { game: "ludo"; state: LudoPublicState }
  | { game: "snakes"; state: SnakesPublicState }
  | { game: "scribble"; state: ScribblePublicState }
  | { game: "crossword"; state: CrosswordPublicState }
  | { game: "crossplay"; state: CrossplayPublicState }
  | { game: "imposter"; state: ImposterPublicState }
  | { game: "spyfall"; state: SpyfallPublicState }
  | { game: "werewolf"; state: WerewolfPublicState }
  | { game: "mafia"; state: MafiaPublicState }
  | { game: "connect4"; state: Connect4PublicState }
  | { game: "tictactoe"; state: TicTacToePublicState }
  | { game: "dots"; state: DotsPublicState }
  | { game: "rps"; state: RpsPublicState }
  | { game: "bluff"; state: BluffPublicState }
  | { game: "teenpatti"; state: TeenPattiPublicState }
  | { game: "blackjack"; state: BlackjackPublicState }
  | { game: "chess"; state: ChessPublicState }
  | { game: "checkers"; state: CheckersPublicState }
  | { game: "othello"; state: OthelloPublicState }
  | { game: "battleship"; state: BattleshipPublicState }
  | { game: "mancala"; state: MancalaPublicState }
  | { game: "carrom"; state: CarromPublicState }
  | { game: "dominoes"; state: DominoPublicState }
  | { game: "codenames"; state: CodenamesPublicState }
  | { game: "gartic"; state: GarticPublicState }
  | { game: "mindsync"; state: MindSyncPublicState }
  | { game: "coup"; state: CoupPublicState }
  | { game: "callbreak"; state: CallbreakPublicState }
  | { game: "rummy"; state: RummyPublicState }
  | { game: "categories"; state: CategoriesPublicState }
  | { game: "group4"; state: Group4PublicState }
  | { game: "pocket-tanks"; state: PocketTanksPublicState }
  | { game: "tank-ultra"; state: PocketTanksPublicState }
  | { game: "divyastra"; state: DivyastraPublicState };

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  avatar: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
  audioData?: string;
  audioDurationSec?: number;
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
  winStreak?: number;
  bestStreak?: number;
}

export interface SpectatorWager {
  spectatorId: string;
  targetPlayerId: string;
  amount: number;
  settledWon?: boolean;
}

export interface PostMatchVotes {
  rematchPlayerIds: string[];
  nextGameVotes: Partial<Record<GameId, string[]>>;
}

export interface RoomJoinRequest {
  id: string;
  playerId: string;
  name: string;
  avatar: string;
  avatarUrl?: string;
  color: string;
  requestedAt: number;
  status: "pending" | "accepted" | "rejected";
  note?: string;
  statsSummary?: {
    wins: number;
    gamesPlayed: number;
    bestStreak: number;
  };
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
  tutorialPaused?: boolean;
  gameState: PublicGameState | null;
  sessionStats: Record<string, SessionPlayerStat>;
  wagers?: SpectatorWager[];
  postMatchVotes?: PostMatchVotes;
  joinRequests?: RoomJoinRequest[];
  roomBoardThemes?: Partial<Record<GameId, string>>;
  viewerId: string;
}

export interface VoiceSignalPayload {
  type: "offer" | "answer" | "candidate";
  sdp?: string;
  candidate?: Record<string, unknown>;
}

export interface RoomFriendProfile {
  id: string;
  name: string;
  avatar: string;
  avatarUrl?: string;
}

export type ClientMessage =
  | {
      type: "join";
      playerId: string;
      name: string;
      avatar: string;
      avatarUrl?: string;
      color: string;
      spectator?: boolean;
      preferredGame?: GameId;
    }
  | {
      type: "update_profile";
      name: string;
      avatar: string;
      avatarUrl?: string;
      color: string;
    }
  | { type: "toggle_spectator"; spectator: boolean }
  | { type: "queue_next_round"; queued: boolean }
  | { type: "toggle_ready" }
  | { type: "suggest_game"; game: GameId }
  | { type: "vote_post_match"; kind: "rematch" | "next_game"; game?: GameId }
  | { type: "switch_next_game"; game: GameId }
  | { type: "seat_poker_player"; playerId: string }
  | { type: "select_game"; game: GameId }
  | { type: "update_room_settings"; settings: Partial<RoomSettings> }
  | { type: "update_game_config"; game: GameId; config: Record<string, unknown> }
  | { type: "add_bot"; name?: string }
  | { type: "remove_bot"; botId: string }
  | { type: "kick_player"; targetId: string }
  | { type: "transfer_host"; targetId: string }
  | { type: "start_game" }
  | { type: "rematch" }
  | { type: "pause_game" }
  | { type: "resume_game" }
  | { type: "tutorial_pause"; active: boolean }
  | { type: "return_to_lobby" }
  | { type: "place_wager"; targetPlayerId: string; amount: 50 | 100 | 250 }
  | { type: "game_action"; action: Record<string, unknown> }
  | { type: "chat"; text: string; audioData?: string; audioDurationSec?: number }
  | { type: "reaction"; emoji: string; soundId?: string; label?: string }
  | { type: "voice_state"; joined: boolean; muted?: boolean }
  | { type: "voice_signal"; targetId: string; signal: VoiceSignalPayload }
  | { type: "friend_invite"; targetId: string }
  | { type: "friend_accept"; targetId: string }
  | { type: "respond_join_request"; requestId: string; accept: boolean }
  | { type: "set_room_theme"; game: GameId; boardThemeId: string }
  | { type: "request_sync" }
  | { type: "ping"; t: number };

export type ServerMessage =
  | { type: "state_sync"; snapshot: RoomSnapshot }
  | { type: "chat_message"; message: ChatMessage }
  | { type: "reaction"; reaction: ReactionEvent }
  | { type: "voice_peers"; peerIds: string[]; mutedIds: string[] }
  | { type: "voice_signal"; fromId: string; fromName: string; signal: VoiceSignalPayload }
  | { type: "friend_invite"; fromPlayer: RoomFriendProfile }
  | { type: "friend_accept"; fromPlayer: RoomFriendProfile }
  | { type: "pong"; t: number }
  | { type: "error"; message: string }
  | { type: "kicked"; reason: string };

export const GAME_ID_SCHEMA = v.picklist([
  "wordle",
  "uno",
  "poker",
  "ludo",
  "snakes",
  "scribble",
  "crossword",
  "crossplay",
  "imposter",
  "spyfall",
  "werewolf",
  "mafia",
  "connect4",
  "tictactoe",
  "dots",
  "rps",
  "bluff",
  "teenpatti",
  "blackjack",
  "chess",
  "checkers",
  "othello",
  "battleship",
  "mancala",
  "carrom",
  "dominoes",
  "codenames",
  "gartic",
  "mindsync",
  "coup",
  "callbreak",
  "rummy",
  "categories",
  "group4",
  "pocket-tanks",
  "tank-ultra",
  "divyastra"
]);

export const ClientMessageSchema = v.variant("type", [
  v.object({
    type: v.literal("join"),
    playerId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
    name: v.pipe(v.string(), v.minLength(1), v.maxLength(24)),
    avatar: v.pipe(v.string(), v.minLength(1), v.maxLength(16)),
    avatarUrl: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(35_000))),
    color: v.pipe(v.string(), v.minLength(3), v.maxLength(24)),
    spectator: v.optional(v.boolean()),
    preferredGame: v.optional(GAME_ID_SCHEMA)
  }),
  v.object({
    type: v.literal("update_profile"),
    name: v.pipe(v.string(), v.minLength(1), v.maxLength(24)),
    avatar: v.pipe(v.string(), v.minLength(1), v.maxLength(16)),
    avatarUrl: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(35_000))),
    color: v.pipe(v.string(), v.minLength(3), v.maxLength(24))
  }),
  v.object({
    type: v.literal("toggle_spectator"),
    spectator: v.boolean()
  }),
  v.object({
    type: v.literal("queue_next_round"),
    queued: v.boolean()
  }),
  v.object({
    type: v.literal("toggle_ready")
  }),
  v.object({
    type: v.literal("suggest_game"),
    game: GAME_ID_SCHEMA
  }),
  v.object({
    type: v.literal("vote_post_match"),
    kind: v.picklist(["rematch", "next_game"]),
    game: v.optional(GAME_ID_SCHEMA)
  }),
  v.object({
    type: v.literal("switch_next_game"),
    game: GAME_ID_SCHEMA
  }),
  v.object({
    type: v.literal("seat_poker_player"),
    playerId: v.pipe(v.string(), v.minLength(1), v.maxLength(64))
  }),
  v.object({
    type: v.literal("select_game"),
    game: GAME_ID_SCHEMA
  }),
  v.object({
    type: v.literal("update_room_settings"),
    settings: v.object({
      maxPlayers: v.optional(v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(20))),
      turnTimerSeconds: v.optional(v.picklist([0, 10, 15, 30, 60])),
      allowSpectators: v.optional(v.boolean()),
      autoBotOnDisconnect: v.optional(v.boolean()),
      isPublic: v.optional(v.boolean()),
      requireJoinApproval: v.optional(v.boolean())
    })
  }),
  v.object({
    type: v.literal("update_game_config"),
    game: GAME_ID_SCHEMA,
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
  v.object({ type: v.literal("rematch") }),
  v.object({ type: v.literal("pause_game") }),
  v.object({ type: v.literal("resume_game") }),
  v.object({ type: v.literal("tutorial_pause"), active: v.boolean() }),
  v.object({ type: v.literal("return_to_lobby") }),
  v.object({
    type: v.literal("place_wager"),
    targetPlayerId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
    amount: v.picklist([50, 100, 250])
  }),
  v.object({
    type: v.literal("game_action"),
    action: v.record(v.string(), v.unknown())
  }),
  v.object({
    type: v.literal("chat"),
    text: v.pipe(v.string(), v.maxLength(280)),
    audioData: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(160_000))),
    audioDurationSec: v.optional(v.pipe(v.number(), v.minValue(0.1), v.maxValue(20)))
  }),
  v.object({
    type: v.literal("reaction"),
    emoji: v.pipe(v.string(), v.minLength(1), v.maxLength(16)),
    soundId: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(32))),
    label: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(24)))
  }),
  v.object({
    type: v.literal("voice_state"),
    joined: v.boolean(),
    muted: v.optional(v.boolean())
  }),
  v.object({
    type: v.literal("voice_signal"),
    targetId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
    signal: v.object({
      type: v.picklist(["offer", "answer", "candidate"]),
      sdp: v.optional(v.pipe(v.string(), v.maxLength(20_000))),
      candidate: v.optional(v.record(v.string(), v.unknown()))
    })
  }),
  v.object({
    type: v.literal("friend_invite"),
    targetId: v.pipe(v.string(), v.minLength(1), v.maxLength(64))
  }),
  v.object({
    type: v.literal("friend_accept"),
    targetId: v.pipe(v.string(), v.minLength(1), v.maxLength(64))
  }),
  v.object({
    type: v.literal("respond_join_request"),
    requestId: v.pipe(v.string(), v.minLength(1), v.maxLength(64)),
    accept: v.boolean()
  }),
  v.object({
    type: v.literal("set_room_theme"),
    game: GAME_ID_SCHEMA,
    boardThemeId: v.picklist(["violet-lounge", "sky-dream", "cyber-cyan", "emerald-jade", "sunset-rose", "frosted-pearl"])
  }),
  v.object({ type: v.literal("request_sync") }),
  v.object({
    type: v.literal("ping"),
    t: v.number()
  })
]);
