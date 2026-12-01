export type ScribbleCategory = "all" | "animals" | "food" | "objects" | "nature" | "fun";
export type ScribbleDifficulty = "easy" | "medium" | "hard";

export interface ScribbleConfig {
  rounds: 1 | 2 | 3;
  wordCategory: ScribbleCategory;
  wordDifficulty: ScribbleDifficulty;
  hintsEnabled: boolean;
  customWordAllowed: boolean;
}

export interface ScribbleStroke {
  id: string;
  color: string;
  size: number;
  points: [number, number][]; // normalized [0..1, 0..1]
}

export interface ScribbleGuessFeedItem {
  id: string;
  playerId: string;
  text: string;
  kind: "guess" | "close" | "correct" | "system";
}

export type ScribbleAction =
  | { type: "choose_word"; word: string; isCustom?: boolean }
  | { type: "draw_stroke"; stroke: ScribbleStroke }
  | { type: "undo_stroke" }
  | { type: "clear_canvas" }
  | { type: "submit_guess"; guess: string }
  | { type: "next_turn" };

export interface ScribblePublicState {
  phase: "choosing_word" | "drawing" | "turn_over" | "match_over";
  config: ScribbleConfig;
  roundNumber: number;
  turnInRound: number;
  playerOrder: string[];
  drawerId: string;
  wordChoices: string[] | null;
  secretWord: string | null;
  hintMask: string;
  wordLength: number;
  strokes: ScribbleStroke[];
  guessFeed: ScribbleGuessFeedItem[];
  scores: Record<string, number>;
  guessedPlayerIds: string[];
  matchWinnerIds: string[];
  lastEvent: string | null;
}
