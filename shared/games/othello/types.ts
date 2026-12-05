export interface OthelloConfig {
  showHints: boolean;
}

export interface OthelloPublicState {
  phase: "playing" | "match_over";
  config: OthelloConfig;
  playerOrder: [string, string];
  currentTurnId: string;
  /** 8x8 board: 0 empty, 1 player0 (Black/Violet), 2 player1 (White/Gold) */
  board: (0 | 1 | 2)[][];
  counts: { p1: number; p2: number };
  winnerIds: string[];
  lastMove: { row: number; col: number; flippedCount: number } | null;
  lastEvent: string;
}

export type OthelloAction = {
  type: "place";
  row: number;
  col: number;
};
