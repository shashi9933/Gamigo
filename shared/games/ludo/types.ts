export type LudoSpawnRule = "six_only" | "one_or_six";
export type LudoWinCondition = "all_home" | "first_one_home";
export type LudoMatchFormat = "single" | "best_of_3";

export interface LudoConfig {
  tokensPerPlayer: 2 | 3 | 4;
  spawnRolls: LudoSpawnRule;
  safeZones: boolean;
  captureBonusRoll: boolean;
  homeBonusRoll: boolean;
  threeSixesPenalty: boolean;
  exactRollFinish: boolean;
  blockPairs: boolean;
  winCondition: LudoWinCondition;
  matchFormat: LudoMatchFormat;
}

export type LudoAction =
  | { type: "roll_dice" }
  | { type: "move_token"; tokenIndex: number }
  | { type: "next_round" };

export interface LudoToken {
  index: number;
  /** -1 = yard, 0..(outerLength-2) = outer track, (outerLength-1)..(homeFinishProgress-1) = home column, homeFinishProgress = finished */
  progress: number;
  /** Computed global outer index [0..outerLength-1] when on shared track, else null */
  outerIndex: number | null;
}

export interface LudoCaptureTrace {
  playerId: string;
  tokenIndex: number;
  fromProgress: number;
}

export interface LudoMoveTrace {
  seq: number;
  playerId: string;
  tokenIndex: number;
  fromProgress: number;
  toProgress: number;
  pathProgresses: number[];
  captures: LudoCaptureTrace[];
}

export interface LudoPublicPlayer {
  playerId: string;
  slotIndex: number;
  armIndex: number;
  tokens: LudoToken[];
  finishedCount: number;
  roundWins: number;
}

export interface LudoPublicState {
  phase: "playing" | "round_over" | "match_over";
  config: LudoConfig;
  roundNumber: number;
  armCount: 4 | 5;
  outerLength: number;
  homeFinishProgress: number;
  safeOuterIndices: number[];
  playerOrder: string[];
  currentTurnIndex: number;
  turnStep: "awaiting_roll" | "awaiting_move";
  diceValue: number | null;
  rollSeq: number;
  consecutiveSixes: number;
  legalTokenIndices: number[];
  players: Record<string, LudoPublicPlayer>;
  lastMove: LudoMoveTrace | null;
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  lastEvent: string | null;
}
