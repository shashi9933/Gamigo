export type CallbreakSuit = "spades" | "hearts" | "diamonds" | "clubs";

export interface CallbreakCard {
  id: string;
  suit: CallbreakSuit;
  rank: number; // 2..14 (14 = Ace)
}

export interface CallbreakConfig {
  rounds: 3 | 5;
}

export type CallbreakPhase = "bid" | "play" | "round_over" | "match_over";

export interface CallbreakTrickPlay {
  playerId: string;
  card: CallbreakCard;
}

export interface CallbreakRoundSummary {
  round: number;
  bids: Record<string, number>;
  tricksWon: Record<string, number>;
  deltas: Record<string, number>;
}

export interface CallbreakLastTrick {
  plays: CallbreakTrickPlay[];
  winnerId: string;
  winningCardId?: string;
  reason?: string;
  trickNumber?: number;
}

export interface CallbreakMasterState {
  playerOrder: string[];
  config: CallbreakConfig;
  phase: CallbreakPhase;
  round: number;
  maxRounds: number;
  dealerIndex: number;
  turnIndex: number;
  hands: Record<string, CallbreakCard[]>;
  bids: Record<string, number | null>;
  tricksWon: Record<string, number>;
  currentTrick: CallbreakTrickPlay[];
  leadSuit: CallbreakSuit | null;
  trickNumber: number;
  lastTrick: CallbreakLastTrick | null;
  scores: Record<string, number>;
  roundHistory: CallbreakRoundSummary[];
  winnerIds: string[];
  lastEvent: string;
}

export interface CallbreakPublicState {
  game: "callbreak";
  config: CallbreakConfig;
  phase: CallbreakPhase;
  playerOrder: string[];
  round: number;
  maxRounds: number;
  dealerId: string;
  currentTurnId: string | null;
  myHand: CallbreakCard[];
  legalCardIds: string[];
  handCounts: Record<string, number>;
  bids: Record<string, number | null>;
  tricksWon: Record<string, number>;
  currentTrick: CallbreakTrickPlay[];
  leadSuit: CallbreakSuit | null;
  trickNumber: number;
  lastTrick: CallbreakLastTrick | null;
  scores: Record<string, number>;
  roundHistory: CallbreakRoundSummary[];
  winnerIds: string[];
  lastEvent: string;
}

export type CallbreakAction =
  | { type: "bid"; amount: number }
  | { type: "play_card"; cardId: string }
  | { type: "next_round" };
