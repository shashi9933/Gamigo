export type SnakesBoardSize = 64 | 100 | 121;
export type SnakesExactFinish = "exact" | "bounce_back" | "overshoot_wins";
export type SnakesStartRule = "any" | "six_to_start" | "one_or_six";
export type SnakesCollisionRule = "none" | "bump_back";
export type SnakesMatchFormat = "single" | "best_of_3";

export interface SnakesConfig {
  boardSize: SnakesBoardSize;
  exactFinish: SnakesExactFinish;
  startRule: SnakesStartRule;
  sixBonusRoll: boolean;
  threeSixesPenalty: boolean;
  ladderBonusRoll: boolean;
  powerTiles: boolean;
  collisionRule: SnakesCollisionRule;
  randomizeBoard: boolean;
  matchFormat: SnakesMatchFormat;
}

export interface BoardJump {
  from: number;
  to: number;
  kind: "snake" | "ladder";
}

export interface PowerTile {
  square: number;
  kind: "boost" | "shield";
}

export type SnakesAction =
  | { type: "roll_dice" }
  | { type: "next_round" };

export interface SnakesMoveTrace {
  seq: number;
  playerId: string;
  dice: number;
  from: number;
  to: number;
  steps: number[];
  boost?: { from: number; to: number };
  jump?: { kind: "ladder" | "snake"; from: number; to: number };
  bumpedPlayers: Array<{ playerId: string; from: number; to: number }>;
}

export interface SnakesPublicPlayer {
  playerId: string;
  slotIndex: number;
  position: number; // 0 = waiting to start, 1..boardSize
  hasShield: boolean;
  roundWins: number;
  snakesHit: number;
  laddersClimbed: number;
}

export interface SnakesPublicState {
  phase: "playing" | "round_over" | "match_over";
  config: SnakesConfig;
  roundNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  diceValue: number | null;
  rollSeq: number;
  consecutiveSixes: number;
  jumps: BoardJump[];
  powerTiles: PowerTile[];
  players: Record<string, SnakesPublicPlayer>;
  lastMove: SnakesMoveTrace | null;
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  lastEvent: string | null;
}
