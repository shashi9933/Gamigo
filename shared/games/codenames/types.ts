export type CodenamesTeam = "red" | "blue";
export type CodenamesCardRole = "red" | "blue" | "neutral" | "assassin";

export interface CodenamesCard {
  index: number;
  word: string;
  revealed: boolean;
  role: CodenamesCardRole | "hidden";
}

export interface CodenamesConfig {
  mode: "classic";
}

export interface CodenamesMasterState {
  phase: "clue" | "guess" | "match_over";
  config: CodenamesConfig;
  playerOrder: string[];
  teams: Record<string, CodenamesTeam>;
  spymasters: Record<CodenamesTeam, string>;
  currentTeam: CodenamesTeam;
  cards: { index: number; word: string; revealed: boolean; role: CodenamesCardRole }[];
  activeClue: { word: string; count: number; remainingGuesses: number } | null;
  remaining: Record<CodenamesTeam, number>;
  winnerTeam: CodenamesTeam | null;
  winnerIds: string[];
  history: string[];
  lastEvent: string;
}

export interface CodenamesPublicState {
  phase: "clue" | "guess" | "match_over";
  config: CodenamesConfig;
  playerOrder: string[];
  teams: Record<string, CodenamesTeam>;
  spymasters: Record<CodenamesTeam, string>;
  currentTeam: CodenamesTeam;
  isSpymaster: boolean;
  cards: CodenamesCard[];
  activeClue: { word: string; count: number; remainingGuesses: number } | null;
  remaining: Record<CodenamesTeam, number>;
  winnerTeam: CodenamesTeam | null;
  winnerIds: string[];
  history: string[];
  lastEvent: string;
}

export type CodenamesAction =
  | { type: "give_clue"; word: string; count: number }
  | { type: "guess_card"; index: number }
  | { type: "end_turn" };
