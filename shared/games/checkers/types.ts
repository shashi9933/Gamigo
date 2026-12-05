export interface CheckersConfig {
  mandatoryCapture: boolean;
}

/**
 * Cell codes:
 * 0 = empty
 * 1 = P1 man (moves up: row decreases 7 -> 0)
 * 2 = P2 man (moves down: row increases 0 -> 7)
 * 3 = P1 king
 * 4 = P2 king
 */
export type CheckersCell = 0 | 1 | 2 | 3 | 4;

export interface CheckersPublicState {
  phase: "playing" | "match_over";
  config: CheckersConfig;
  playerOrder: [string, string];
  currentTurnId: string;
  board: CheckersCell[][];
  /** Non-null during a multi-jump chain where the same piece must continue jumping */
  chainPiece: [number, number] | null;
  captures: Record<string, number>;
  winnerId: string | null;
  lastMove: { from: [number, number]; to: [number, number] } | null;
  lastEvent: string;
}

export type CheckersAction = {
  type: "move";
  from: [number, number];
  to: [number, number];
};
