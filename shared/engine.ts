export type GameId =
  | "wordle"
  | "uno"
  | "poker"
  | "ludo"
  | "snakes"
  | "scribble"
  | "crossword"
  | "crossplay"
  | "imposter"
  | "spyfall"
  | "werewolf"
  | "mafia"
  | "connect4"
  | "tictactoe"
  | "dots"
  | "rps"
  | "bluff"
  | "teenpatti"
  | "blackjack"
  | "chess"
  | "checkers"
  | "othello"
  | "battleship"
  | "mancala"
  | "carrom"
  | "dominoes"
  | "codenames"
  | "gartic"
  | "mindsync"
  | "coup"
  | "callbreak"
  | "rummy"
  | "categories"
  | "group4"
  | "pocket-tanks"
  | "tank-ultra"
  | "divyastra";

export interface Player {
  id: string;
  name: string;
  avatar: string;
  avatarUrl?: string;
  color: string;
  isHost: boolean;
  isBot: boolean;
  isSpectator: boolean;
  queuedForNextRound?: boolean;
  isReady?: boolean;
  connected: boolean;
  botTakeover: boolean;
  score: number;
  wins: number;
  gamesPlayed: number;
  winStreak?: number;
  bestStreak?: number;
}

export type TurnTimerOption = 0 | 10 | 15 | 30 | 60;

export interface RoomSettings {
  maxPlayers: number;
  turnTimerSeconds: TurnTimerOption;
  allowSpectators: boolean;
  autoBotOnDisconnect: boolean;
  isPublic?: boolean;
  requireJoinApproval?: boolean;
}

export interface GameModule<
  TState = unknown,
  TAction = unknown,
  TConfig = unknown,
  TPublicState = unknown
> {
  id: GameId;
  minPlayers: number;
  maxPlayers: number;
  defaultConfig: TConfig;

  init(players: Player[], config: TConfig): TState;
  validateAction(state: TState, playerId: string, action: TAction): string | null;
  applyAction(state: TState, playerId: string, action: TAction): TState;
  onTimeout(state: TState): TState;
  sanitizeForPlayer(state: TState, viewerId: string): TPublicState;

  getBotAction?(state: TState, botId: string): TAction | null;
  getBotDelayMs?(state: TState): number;
  getActiveTurnPlayerIds?(state: TState): string[];
  getDeadlineMs?(state: TState): number | null;
  isMatchOver?(state: TState): boolean;
  getMatchWinners?(state: TState): string[];
}
