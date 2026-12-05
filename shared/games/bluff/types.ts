export const BLUFF_RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"] as const;
export type BluffRank = (typeof BLUFF_RANKS)[number];

export interface BluffConfig {
  allowPassToClear: boolean;
}

export interface BluffMasterState {
  phase: "playing" | "challenge_last" | "match_over";
  config: BluffConfig;
  playerOrder: string[];
  currentTurnIndex: number;
  hands: Record<string, string[]>;
  pile: string[];
  claimedRank: BluffRank | null;
  consecutivePasses: number;
  lastPlay: {
    playerId: string;
    count: number;
    claimedRank: BluffRank;
    actualCards: string[];
    challengerId: string | null;
  } | null;
  lastChallenge: {
    challengerId: string;
    accusedId: string;
    claimedRank: BluffRank;
    revealedCards: string[];
    caughtBluffing: boolean;
    cardsPickedUp: number;
  } | null;
  winnerId: string | null;
  lastEvent: string;
}

export interface BluffPublicState {
  phase: "playing" | "challenge_last" | "match_over";
  config: BluffConfig;
  playerOrder: string[];
  currentTurnIndex: number;
  myHand: string[];
  handCounts: Record<string, number>;
  pileCount: number;
  claimedRank: BluffRank | null;
  consecutivePasses: number;
  lastPlay: {
    playerId: string;
    count: number;
    claimedRank: BluffRank;
    canChallenge: boolean;
  } | null;
  lastChallenge: BluffMasterState["lastChallenge"];
  winnerId: string | null;
  lastEvent: string;
}

export type BluffAction =
  | { type: "play_cards"; cards: string[]; claimedRank?: BluffRank }
  | { type: "call_bluff" }
  | { type: "pass" };
