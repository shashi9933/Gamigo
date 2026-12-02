export type CrosswordMode = "race" | "claim" | "coop" | "duel";
export type CrosswordSize = 5 | 7 | 9;
export type CrosswordTheme = "all" | "general" | "tech" | "pop" | "food" | "science";
export type ClueDirection = "across" | "down";

export interface CrosswordConfig {
  mode: CrosswordMode;
  gridSize: CrosswordSize;
  theme: CrosswordTheme;
  bestOf: 1 | 3;
  autoCheck: boolean;
  hintsAllowed: number; // 0, 3, or 5
}

export interface CrosswordClueSpec {
  id: string; // e.g. "1A", "2D"
  number: number;
  direction: ClueDirection;
  row: number;
  col: number;
  length: number;
  clue: string;
  answer: string;
  category: Exclude<CrosswordTheme, "all">;
}

export interface CrosswordPublicClue {
  id: string;
  number: number;
  direction: ClueDirection;
  row: number;
  col: number;
  length: number;
  clue: string;
  category: Exclude<CrosswordTheme, "all">;
  solved: boolean;
  claimedBy: string | null;
  answer?: string; // only populated once solved/claimed or round ended
}

export interface CrosswordPuzzle {
  id: string;
  title: string;
  size: CrosswordSize;
  theme: Exclude<CrosswordTheme, "all">;
  /** '#' for black block cell, uppercase letter for solution cell */
  solutionGrid: string[];
  clues: CrosswordClueSpec[];
}

export type CrosswordAction =
  | { type: "submit_clue"; clueId: string; letters: string }
  | { type: "set_cell"; row: number; col: number; letter: string; pencil?: boolean }
  | { type: "hint_letter"; clueId: string; index: number }
  | { type: "check_clue"; clueId: string; letters: string }
  | { type: "pass_turn" }
  | { type: "next_round" };

export interface CrosswordCellFeedback {
  wrongCells: string[]; // "r,c" keys
  timestamp: number;
}

export interface CrosswordPublicPlayer {
  playerId: string;
  score: number;
  roundWins: number;
  cluesSolved: number;
  totalClues: number;
  progressPct: number;
  streak: number;
  hintsUsed: number;
  finished: boolean;
  revealedCells: string[]; // "r,c"
  /** In Race mode: only populated for viewer or after round ends */
  privateGrid?: string[];
  /** Cell feedback from last wrong check/submit for this viewer */
  lastFeedback?: CrosswordCellFeedback;
}

export interface CrosswordPublicState {
  phase: "playing" | "round_over" | "match_over";
  config: CrosswordConfig;
  roundNumber: number;
  puzzleId: string;
  puzzleTitle: string;
  puzzleTheme: Exclude<CrosswordTheme, "all">;
  size: CrosswordSize;
  /** '#' = black block, '.' = playable blank or solved letter */
  boardLayout: string[];
  /** In Claim / Co-op / Duel: shared grid with verified/coop letters ('.' if unfilled) */
  sharedGrid: string[];
  /** In Co-op: whether a cell in sharedGrid is marked as tentative pencil */
  sharedPencil: boolean[];
  /** Owner playerId per cell (in Claim / Duel) or null */
  cellOwners: (string | null)[];
  /** Clue numbers positioned at starting cells (0 if none) */
  cellNumbers: number[];
  clues: CrosswordPublicClue[];
  players: Record<string, CrosswordPublicPlayer>;
  playerOrder: string[];
  activeTurnPlayerId: string | null;
  roundWinnerIds: string[];
  matchWinnerIds: string[];
  lastEvent: string | null;
  /** Full solution grid only sent when viewer finished or round/match ended */
  revealedSolutionGrid: string[] | null;
}
