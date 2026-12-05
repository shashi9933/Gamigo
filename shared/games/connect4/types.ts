export interface Connect4Config {
  bestOf: 1 | 3 | 5;
}

export interface Connect4PublicState {
  phase: "playing" | "round_over" | "match_over";
  config: Connect4Config;
  roundNumber: number;
  playerOrder: [string, string];
  currentTurnId: string;
  startingPlayerId: string;
  /** 6 rows (0 = top, 5 = bottom) x 7 cols: 0 empty, 1 player0, 2 player1 */
  board: (0 | 1 | 2)[][];
  scores: Record<string, number>;
  winningCells: [number, number][];
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  lastDrop: { row: number; col: number; slot: 1 | 2; seq: number } | null;
  lastEvent: string;
}

export type Connect4Action =
  | { type: "drop"; col: number }
  | { type: "next_round" };
