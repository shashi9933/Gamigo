export type WordleMode = "race" | "royale" | "coop" | "custom_setter";
export type WordLength = 4 | 5 | 6 | 7;
export type TileMark = "correct" | "present" | "absent";

export interface WordleConfig {
  mode: WordleMode;
  wordLength: WordLength;
  maxGuesses: number; // 4..8
  bestOf: number; // 1, 3, 5
  hardMode: boolean;
  blindMode: boolean; // disables keyboard color hints
}

export interface WordleGuess {
  word: string;
  marks: TileMark[];
  playerId: string;
}

export type WordleAction =
  | { type: "submit_guess"; guess: string }
  | { type: "set_custom_word"; word: string; clue?: string }
  | { type: "next_round" };

export interface WordlePublicPlayer {
  playerId: string;
  solved: boolean;
  failed: boolean;
  eliminated: boolean;
  hp: number;
  roundWins: number;
  guessesUsed: number;
  rows: TileMark[][];
  ownGuesses?: WordleGuess[];
}

export interface WordlePublicState {
  phase: "awaiting_word" | "playing" | "round_over" | "match_over";
  config: WordleConfig;
  roundNumber: number;
  setterId: string | null;
  clue: string | null;
  coopTurnPlayerId: string | null;
  sharedGuesses: WordleGuess[];
  players: Record<string, WordlePublicPlayer>;
  playerOrder: string[];
  revealedWord: string | null;
  roundWinnerIds: string[];
  matchWinnerIds: string[];
  lastEvent: string | null;
}
