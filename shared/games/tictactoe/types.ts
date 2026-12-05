export interface TicTacToeConfig {
  mode: "classic" | "ultimate";
  bestOf: 1 | 3 | 5;
}

export type SubBoardWinner = 0 | 1 | 2 | "draw";

export interface TicTacToePublicState {
  phase: "playing" | "round_over" | "match_over";
  config: TicTacToeConfig;
  roundNumber: number;
  playerOrder: [string, string];
  currentTurnId: string;
  startingPlayerId: string;
  /** In classic mode length 1 (9 cells); in ultimate mode length 9 (each 9 cells). */
  boards: (0 | 1 | 2)[][];
  subWinners: SubBoardWinner[];
  /** Index of forced mini-board [0..8] in ultimate mode, or null if free choice */
  forcedBoard: number | null;
  scores: Record<string, number>;
  winningSubLine: number[];
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  lastMove: { boardIndex: number; cellIndex: number; slot: 1 | 2 } | null;
  lastEvent: string;
}

export type TicTacToeAction =
  | { type: "place"; boardIndex: number; cellIndex: number }
  | { type: "next_round" };
