export interface DotsConfig {
  gridSize: 3 | 4 | 5;
}

export interface DotsPublicState {
  phase: "playing" | "match_over";
  config: DotsConfig;
  playerOrder: string[];
  currentTurnId: string;
  /** (gridSize + 1) rows x gridSize cols */
  hEdges: (string | null)[][];
  /** gridSize rows x (gridSize + 1) cols */
  vEdges: (string | null)[][];
  /** gridSize rows x gridSize cols owning playerId */
  boxes: (string | null)[][];
  scores: Record<string, number>;
  winnerIds: string[];
  lastEdge: { kind: "h" | "v"; row: number; col: number; playerId: string } | null;
  lastEvent: string;
}

export type DotsAction = {
  type: "claim_edge";
  kind: "h" | "v";
  row: number;
  col: number;
};
