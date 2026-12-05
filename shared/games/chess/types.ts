export interface ChessConfig {
  timeControl: "blitz5" | "bullet2" | "casual";
}

export interface ChessPublicState {
  phase: "playing" | "match_over";
  config: ChessConfig;
  /** [White playerId, Black playerId] */
  playerOrder: [string, string];
  currentTurnId: string;
  fen: string;
  pgnMoves: string[];
  inCheck: boolean;
  resultReason: string | null;
  winnerIds: string[];
  lastMove: { from: string; to: string; san: string } | null;
  lastEvent: string;
}

export type ChessAction =
  | { type: "move"; from: string; to: string; promotion?: "q" | "r" | "b" | "n" }
  | { type: "resign" };
