export interface BlackjackConfig {
  rounds: 5 | 8 | 10;
  startingBankroll: 1000 | 2500;
}

export type BlackjackOutcome = "blackjack" | "win" | "push" | "bust" | "lose" | null;

export interface BlackjackPlayerMaster {
  playerId: string;
  bankroll: number;
  bet: number;
  cards: string[];
  stood: boolean;
  busted: boolean;
  doubled: boolean;
  outcome: BlackjackOutcome;
}

export interface BlackjackMasterState {
  phase: "betting" | "playing" | "round_over" | "match_over";
  config: BlackjackConfig;
  roundNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  deck: string[];
  dealerCards: string[];
  players: Record<string, BlackjackPlayerMaster>;
  matchWinnerIds: string[];
  lastEvent: string;
}

export interface BlackjackPublicState {
  phase: "betting" | "playing" | "round_over" | "match_over";
  config: BlackjackConfig;
  roundNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  dealerCards: (string | null)[];
  dealerTotal: number | null;
  players: Record<string, BlackjackPlayerMaster>;
  matchWinnerIds: string[];
  lastEvent: string;
}

export type BlackjackAction =
  | { type: "place_bet"; amount: 50 | 100 | 250 }
  | { type: "hit" }
  | { type: "stand" }
  | { type: "double_down" }
  | { type: "next_round" };
