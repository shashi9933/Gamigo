export type CategoriesCategory = "Name" | "Place" | "Animal" | "Thing";

export interface CategoriesConfig {
  rounds: 3 | 5;
  _exclude?: string[];
}

export type CategoriesPhase = "answering" | "review" | "match_over";

export interface CategoriesRoundResult {
  round: number;
  letter: string;
  submissionOrder: string[]; // First player to lock -> last
  answers: Record<string, Record<CategoriesCategory, string>>;
  validFlags: Record<string, Record<CategoriesCategory, boolean>>;
  pointsAwarded: Record<string, Record<CategoriesCategory, number>>;
  cellNotes: Record<string, Record<CategoriesCategory, string>>; // Explains exact +10 / +5 (-5 late) / 0 reason
  roundTotals: Record<string, number>;
}

export interface CategoriesMasterState {
  playerOrder: string[];
  config: CategoriesConfig;
  phase: CategoriesPhase;
  round: number;
  maxRounds: number;
  usedLetters: string[];
  letter: string;
  categories: CategoriesCategory[];
  submissions: Record<string, Record<CategoriesCategory, string>>;
  submissionOrder: string[];
  totalLockOrderScore: Record<string, number>; // Lower = locked faster overall across match (tie-breaker)
  validFlags: Record<string, Record<CategoriesCategory, boolean>>;
  invalidReasons: Record<string, Record<CategoriesCategory, string>>;
  readyNextIds: string[];
  scores: Record<string, number>;
  lastRoundResult: CategoriesRoundResult | null;
  history: CategoriesRoundResult[];
  winnerIds: string[];
  lastEvent: string;
}

export interface CategoriesPublicState {
  game: "categories";
  config: CategoriesConfig;
  phase: CategoriesPhase;
  playerOrder: string[];
  round: number;
  maxRounds: number;
  letter: string;
  usedLetters: string[];
  categories: CategoriesCategory[];
  submittedIds: string[];
  submissionOrder: string[];
  mySubmission: Record<CategoriesCategory, string> | null;
  readyNextIds: string[];
  scores: Record<string, number>;
  lastRoundResult: CategoriesRoundResult | null;
  history: CategoriesRoundResult[];
  winnerIds: string[];
  lastEvent: string;
}

export type CategoriesAction =
  | { type: "submit_answers"; answers: Partial<Record<CategoriesCategory, string>> }
  | { type: "toggle_valid"; targetPlayerId: string; category: CategoriesCategory }
  | { type: "ready_next" };
