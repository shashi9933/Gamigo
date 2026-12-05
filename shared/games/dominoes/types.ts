export interface DominoTile {
  id: string;
  a: number;
  b: number;
}

export interface DominoConfig {
  allowDraw: boolean;
}

export interface DominoMasterState {
  phase: "playing" | "match_over";
  config: DominoConfig;
  playerOrder: string[];
  currentTurnIndex: number;
  hands: Record<string, DominoTile[]>;
  boneyard: DominoTile[];
  chain: DominoTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  consecutivePasses: number;
  winnerIds: string[];
  scores: Record<string, number>;
  lastEvent: string;
}

export interface DominoPublicState {
  phase: "playing" | "match_over";
  config: DominoConfig;
  playerOrder: string[];
  currentTurnIndex: number;
  myHand: DominoTile[];
  handCounts: Record<string, number>;
  boneyardCount: number;
  chain: DominoTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  winnerIds: string[];
  scores: Record<string, number>;
  lastEvent: string;
}

export type DominoAction =
  | { type: "play"; tileId: string; side: "left" | "right" }
  | { type: "draw" }
  | { type: "pass" };
