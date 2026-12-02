export type UnoColor = "red" | "yellow" | "green" | "blue";

export type UnoCardValue =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "skip"
  | "reverse"
  | "draw2"
  | "wild"
  | "wild4"
  | "discard_all"
  | "targeted_draw2";

export interface UnoCard {
  id: string;
  color: UnoColor | "wild";
  value: UnoCardValue;
}

export type UnoStackingMode = "off" | "standard" | "chaos";
export type UnoDrawRule = "draw_one" | "draw_until_playable";
export type UnoMatchFormat = "single_round" | "points_200" | "points_500";

export interface UnoConfig {
  startingHandSize: number; // 5..10
  stacking: UnoStackingMode;
  sevenZeroRule: boolean;
  jumpInRule: boolean;
  drawRule: UnoDrawRule;
  chaosCards: boolean;
  matchFormat: UnoMatchFormat;
}

export type UnoPendingAction =
  | { type: "swap_hand"; playerId: string }
  | { type: "target_draw2"; playerId: string }
  | {
      type: "wild4_challenge";
      challengerId: string;
      offenderId: string;
      previousColor: UnoColor;
    }
  | { type: "drawn_playable"; playerId: string; cardId: string };

export type UnoAction =
  | {
      type: "play_card";
      cardId: string;
      chosenColor?: UnoColor;
      swapTargetId?: string;
      drawTargetId?: string;
    }
  | { type: "jump_in"; cardId: string; chosenColor?: UnoColor }
  | { type: "draw_card" }
  | { type: "pass_after_draw" }
  | { type: "call_uno" }
  | { type: "catch_uno"; targetId: string }
  | { type: "respond_wild4"; accept: boolean }
  | { type: "choose_swap_target"; targetId: string }
  | { type: "choose_draw_target"; targetId: string }
  | { type: "next_round" };

export interface UnoPublicState {
  phase: "playing" | "round_over" | "match_over";
  config: UnoConfig;
  roundNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  direction: 1 | -1;
  activeColor: UnoColor;
  topCard: UnoCard;
  recentDiscards?: UnoCard[];
  discardCount: number;
  drawPileCount: number;
  pendingDrawCount: number;
  pendingDrawType: "draw2" | "wild4" | null;
  pendingAction: UnoPendingAction | null;
  myHand: UnoCard[];
  handCounts: Record<string, number>;
  unoCalled: Record<string, boolean>;
  catchablePlayerIds: string[];
  scores: Record<string, number>;
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  lastEvent: string | null;
}
