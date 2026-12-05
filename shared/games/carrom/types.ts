export type CarromCoinKind = "white" | "black" | "queen";

export interface CarromCoin {
  id: string;
  kind: CarromCoinKind;
  x: number; // normalized [0..100] board coordinates
  y: number; // normalized [0..100]
  pocketed: boolean;
}

export interface CarromConfig {
  targetPoints: 5 | 9;
}

export interface CarromShotFrame {
  t: number;
  striker: { x: number; y: number; visible: boolean };
  coins: { id: string; x: number; y: number; pocketed: boolean }[];
}

export interface CarromPublicState {
  phase: "playing" | "match_over";
  config: CarromConfig;
  /** [P0 plays White, P1 plays Black] */
  playerOrder: [string, string];
  currentTurnId: string;
  coins: CarromCoin[];
  queenState: "on_board" | "pending_cover_p0" | "pending_cover_p1" | "claimed_p0" | "claimed_p1";
  scores: Record<string, number>;
  winnerIds: string[];
  lastShot: {
    seq: number;
    shooterId: string;
    strikerX: number;
    angleDeg: number;
    power: number;
    frames: CarromShotFrame[];
    pocketedIds: string[];
    foul: boolean;
  } | null;
  lastEvent: string;
}

export type CarromAction = {
  type: "shoot";
  strikerX: number; // [18..82]
  angleDeg: number; // degrees
  power: number; // [0.15..1]
};
