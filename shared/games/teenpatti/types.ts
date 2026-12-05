export interface TeenPattiConfig {
  bootAmount: 10 | 20 | 50;
  startingStack: 1000 | 2500;
  maxHands: 6 | 8 | 10 | 0;
}

export interface TeenPattiPlayerMaster {
  playerId: string;
  stack: number;
  cards: string[];
  seen: boolean;
  folded: boolean;
  totalBet: number;
  lastAction: string | null;
}

export interface TeenPattiMasterState {
  phase: "playing" | "hand_over" | "match_over";
  config: TeenPattiConfig;
  handNumber: number;
  dealerIndex: number;
  currentTurnIndex: number;
  playerOrder: string[];
  players: Record<string, TeenPattiPlayerMaster>;
  pot: number;
  currentStake: number;
  winnerIds: string[];
  matchWinnerIds: string[];
  winningHandLabel: string | null;
  lastEvent: string;
}

export interface TeenPattiPlayerPublic {
  playerId: string;
  stack: number;
  cards: (string | null)[];
  seen: boolean;
  folded: boolean;
  totalBet: number;
  lastAction: string | null;
}

export interface TeenPattiPublicState {
  phase: "playing" | "hand_over" | "match_over";
  config: TeenPattiConfig;
  handNumber: number;
  dealerIndex: number;
  currentTurnIndex: number;
  playerOrder: string[];
  players: Record<string, TeenPattiPlayerPublic>;
  pot: number;
  currentStake: number;
  winnerIds: string[];
  matchWinnerIds: string[];
  winningHandLabel: string | null;
  lastEvent: string;
}

export type TeenPattiAction =
  | { type: "see_cards" }
  | { type: "chaal"; doubleStake?: boolean }
  | { type: "fold" }
  | { type: "show" }
  | { type: "next_hand" };
