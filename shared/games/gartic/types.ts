export interface GarticStroke {
  color: string;
  size: number;
  points: [number, number][];
}

export interface GarticStepEntry {
  step: number;
  kind: "prompt" | "drawing" | "guess";
  authorId: string;
  text?: string;
  strokes?: GarticStroke[];
}

export interface GarticBook {
  ownerId: string;
  entries: GarticStepEntry[];
}

export interface GarticConfig {
  totalSteps: 3 | 4;
}

export interface GarticMasterState {
  phase: "writing" | "drawing" | "guessing" | "reveal" | "match_over";
  config: GarticConfig;
  playerOrder: string[];
  currentStep: number;
  maxSteps: number;
  books: GarticBook[];
  submittedIds: string[];
  revealBookIndex: number;
  favoriteVotes: Record<string, number>;
  scores: Record<string, number>;
  winnerIds: string[];
  lastEvent: string;
}

export interface GarticPublicState {
  phase: "writing" | "drawing" | "guessing" | "reveal" | "match_over";
  config: GarticConfig;
  playerOrder: string[];
  currentStep: number;
  maxSteps: number;
  hasSubmitted: boolean;
  submittedCount: number;
  assignedBookIndex: number;
  assignedInput: GarticStepEntry | null;
  revealBooks: GarticBook[] | null;
  revealBookIndex: number;
  favoriteVotes: Record<string, number>;
  scores: Record<string, number>;
  winnerIds: string[];
  lastEvent: string;
}

export type GarticAction =
  | { type: "submit_prompt"; text: string }
  | { type: "submit_drawing"; strokes: GarticStroke[] }
  | { type: "submit_guess"; text: string }
  | { type: "next_reveal" }
  | { type: "vote_favorite"; bookIndex: number };
