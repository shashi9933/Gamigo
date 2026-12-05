export type CategoriesCategory = "Name" | "Place" | "Animal" | "Thing";

export interface CategoriesConfig {
  rounds: 3 | 5;
  _exclude?: string[];
}

export type CategoriesPhase = "answering" | "review" | "match_over";

export interface CategoriesRoundResult {
  round: number;
  letter: string;
  answers: Record<string, Record<CategoriesCategory, string>>;
  validFlags: Record<string, Record<CategoriesCategory, boolean>>;
  pointsAwarded: Record<string, Record<CategoriesCategory, number>>;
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
  validFlags: Record<string, Record<CategoriesCategory, boolean>>;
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
