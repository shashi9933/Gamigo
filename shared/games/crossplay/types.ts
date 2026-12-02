export type CrossplaySize = 15 | 11;
export type CrossplayDictionaryMode = "standard" | "casual";

export type BonusSquare = "NONE" | "START" | "DL" | "TL" | "DW" | "TW";

export interface CrossplayConfig {
  boardSize: CrossplaySize; // 15 = Authentic NYT Crossplay, 11 = Quick Blitz
  dictionaryMode: CrossplayDictionaryMode; // standard (NWL-style) vs casual (any 2+ letters)
  sweepBonus: number; // default 40 (NYT Crossplay authentic)
  showScorePreview: boolean;
}

export interface CrossplayTile {
  id: string;
  letter: string; // "A".."Z" or "?" for blank
  points: number;
}

export interface PlacedTile {
  id: string;
  letter: string; // displayed letter A..Z
  points: number;
  isBlank: boolean;
  placedBy: string;
  turnNumber: number;
}

export interface TilePlacementInput {
  row: number;
  col: number;
  tileId: string;
  assignedLetter?: string; // required if tile.letter === "?"
}

export interface CrossplayWordScore {
  word: string;
  points: number;
  cells: Array<{ row: number; col: number }>;
}

export interface CrossplayMoveRecord {
  id: string;
  turnNumber: number;
  playerId: string;
  type: "play" | "swap" | "pass";
  words: string[];
  points: number;
  sweepBonus: boolean;
  summary: string;
}

export type CrossplayAction =
  | { type: "play_word"; placements: TilePlacementInput[] }
  | { type: "swap_tiles"; tileIds: string[] }
  | { type: "pass_turn" }
  | { type: "shuffle_rack" }; // no-op server state or client local; keeping server clean

export interface CrossplayPublicPlayer {
  playerId: string;
  score: number;
  rackCount: number;
  wordsPlayed: number;
  bestWord: string | null;
  bestWordScore: number;
  sweeps: number;
  finalTurnTaken: boolean;
}

export interface CrossplayPublicState {
  phase: "playing" | "match_over";
  config: CrossplayConfig;
  size: CrossplaySize;
  turnNumber: number;
  /** Flat array of size*size */
  bonusGrid: BonusSquare[];
  /** Flat array of size*size (null if empty) */
  board: (PlacedTile | null)[];
  lastMoveCells: number[]; // flat indices highlighted from last move
  players: Record<string, CrossplayPublicPlayer>;
  playerOrder: string[];
  activeTurnPlayerId: string | null;
  myRack: CrossplayTile[];
  bagCount: number;
  /** Letter frequency across bag + opponents' hidden tiles (standard NYT Crossplay tile counter) */
  unseenLetterCounts: Record<string, number>;
  consecutivePasses: number;
  finalRoundActive: boolean;
  moveHistory: CrossplayMoveRecord[];
  winnerIds: string[];
  lastEvent: string | null;
}
