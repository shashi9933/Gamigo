export type RpsMove = "rock" | "paper" | "scissors" | "lizard" | "spock";

export interface RpsConfig {
  variant: "classic" | "spock";
  targetWins: 1 | 3 | 5;
}

export interface RpsMasterState {
  phase: "picking" | "round_over" | "match_over";
  config: RpsConfig;
  roundNumber: number;
  playerOrder: string[];
  picks: Record<string, RpsMove | null>;
  revealedPicks: Record<string, RpsMove>;
  scores: Record<string, number>;
  roundWinnerIds: string[];
  matchWinnerIds: string[];
  lastEvent: string;
}

export interface RpsPublicState {
  phase: "picking" | "round_over" | "match_over";
  config: RpsConfig;
  roundNumber: number;
  playerOrder: string[];
  pickedIds: string[];
  myPick: RpsMove | null;
  revealedPicks: Record<string, RpsMove>;
  scores: Record<string, number>;
  roundWinnerIds: string[];
  matchWinnerIds: string[];
  lastEvent: string;
}

export type RpsAction =
  | { type: "pick"; move: RpsMove }
  | { type: "next_round" };
