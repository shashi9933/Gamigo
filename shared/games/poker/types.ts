export type PokerVariant = "nlhe" | "plhe" | "flhe" | "plo" | "short_deck";
export type PokerFormat = "cash" | "tournament";
export type PokerStreet = "preflop" | "flop" | "turn" | "river" | "showdown";

export interface PokerConfig {
  variant: PokerVariant;
  format: PokerFormat;
  startingStack: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  straddle: boolean;
  runItTwice: boolean;
  rabbitHunting: boolean;
  showHandStrengthAid: boolean;
  timeBankSeconds: number;
  blindEscalationHands: number;
}

export type PokerAction =
  | { type: "fold" }
  | { type: "check" }
  | { type: "call" }
  | { type: "bet"; amount: number }
  | { type: "raise"; amount: number }
  | { type: "all_in" }
  | { type: "straddle" }
  | { type: "respond_run_it_twice"; agree: boolean }
  | { type: "toggle_show_cards"; show: boolean }
  | { type: "rabbit_hunt" }
  | { type: "rebuy"; amount?: number }
  | { type: "use_time_bank" }
  | { type: "next_hand" };

export interface PokerSidePot {
  amount: number;
  eligiblePlayerIds: string[];
}

export interface PokerShowdownWinner {
  potIndex: number;
  amount: number;
  playerIds: string[];
  handDescription: string;
  bestFiveCards: string[];
}

export interface PokerPublicPlayer {
  playerId: string;
  stack: number;
  betThisStreet: number;
  totalCommitted: number;
  folded: boolean;
  allIn: boolean;
  busted: boolean;
  hasActedThisStreet: boolean;
  lastActionText: string | null;
  holeCards: string[] | null;
  revealedAtShowdown: boolean;
  timeBankRemaining: number;
}

export interface PokerPublicState {
  phase: "playing" | "run_it_twice_vote" | "hand_over" | "match_over";
  config: PokerConfig;
  handNumber: number;
  street: PokerStreet;
  currentSmallBlind: number;
  currentBigBlind: number;
  dealerIndex: number;
  smallBlindIndex: number;
  bigBlindIndex: number;
  currentTurnPlayerId: string | null;
  playerOrder: string[];
  players: Record<string, PokerPublicPlayer>;
  communityCards: string[];
  secondBoardCards: string[];
  rabbitCards: string[];
  potTotal: number;
  sidePots: PokerSidePot[];
  currentBet: number;
  minRaiseTo: number;
  maxRaiseTo: number;
  callAmount: number;
  myHandStrengthLabel: string | null;
  runItTwiceVotes: Record<string, boolean | null>;
  showdownWinners: PokerShowdownWinner[];
  winningCardsHighlight: string[];
  canRabbitHunt: boolean;
  canStraddle: boolean;
  matchWinnerIds: string[];
  lastEvent: string | null;
}
