export type RummySuit = "spades" | "hearts" | "diamonds" | "clubs";

export interface RummyCard {
  id: string;
  suit: RummySuit;
  rank: number; // 1 (Ace)..13 (King)
}

export interface RummyMeld {
  kind: "set" | "run";
  cards: RummyCard[];
}

export interface RummyConfig {
  targetPoints: 50 | 100;
}

export type RummyPhase = "play" | "round_over" | "match_over";
export type RummyTurnStep = "draw" | "discard";

export interface RummyRoundReveal {
  round: number;
  winnerId: string | null;
  wasGin: boolean;
  wasUndercut: boolean;
  pointsAwarded: number;
  hands: Record<string, RummyCard[]>;
  melds: Record<string, RummyMeld[]>;
  deadwood: Record<string, number>;
}

export interface RummyMasterState {
  playerOrder: string[];
  config: RummyConfig;
  phase: RummyPhase;
  round: number;
  dealerIndex: number;
  turnIndex: number;
  turnStep: RummyTurnStep;
  drawnFromDiscardId: string | null;
  stock: RummyCard[];
  discardPile: RummyCard[];
  hands: Record<string, RummyCard[]>;
  scores: Record<string, number>;
  lastReveal: RummyRoundReveal | null;
  winnerIds: string[];
  lastEvent: string;
}

export interface RummyPublicState {
  game: "rummy";
  config: RummyConfig;
  phase: RummyPhase;
  playerOrder: string[];
  round: number;
  currentTurnId: string | null;
  turnStep: RummyTurnStep;
  stockCount: number;
  topDiscard: RummyCard | null;
  drawnFromDiscardId: string | null;
  myHand: RummyCard[];
  myMelds: RummyMeld[];
  myDeadwood: number;
  knockDiscardIds: string[];
  ginDiscardIds: string[];
  handCounts: Record<string, number>;
  scores: Record<string, number>;
  lastReveal: RummyRoundReveal | null;
  winnerIds: string[];
  lastEvent: string;
}

export type RummyAction =
  | { type: "draw_stock" }
  | { type: "draw_discard" }
  | { type: "discard"; cardId: string }
  | { type: "knock"; discardCardId: string }
  | { type: "next_round" };
