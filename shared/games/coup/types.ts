export type CoupRole = "duke" | "assassin" | "captain" | "ambassador" | "contessa";

export type CoupActionKind =
  | "income"
  | "foreign_aid"
  | "coup"
  | "tax"
  | "assassinate"
  | "steal"
  | "exchange";

export interface CoupCard {
  role: CoupRole;
  revealed: boolean;
}

export interface CoupPendingAction {
  actorId: string;
  kind: CoupActionKind;
  targetId?: string;
  claimedRole?: CoupRole;
  blockedBy?: { playerId: string; role: CoupRole } | null;
  passedIds: string[];
}

export interface CoupConfig {
  startingCoins: 2 | 3;
}

export interface CoupMasterState {
  phase: "action" | "response" | "lose_influence" | "match_over";
  config: CoupConfig;
  playerOrder: string[];
  currentTurnIndex: number;
  deck: CoupRole[];
  coins: Record<string, number>;
  cards: Record<string, CoupCard[]>;
  pending: CoupPendingAction | null;
  loseInfluencePlayerId: string | null;
  winnerId: string | null;
  lastEvent: string;
}

export interface CoupPublicState {
  phase: "action" | "response" | "lose_influence" | "match_over";
  config: CoupConfig;
  playerOrder: string[];
  currentTurnId: string;
  coins: Record<string, number>;
  myCards: CoupCard[];
  publicCards: Record<string, { aliveCount: number; revealedRoles: CoupRole[] }>;
  pending: CoupPendingAction | null;
  loseInfluencePlayerId: string | null;
  winnerId: string | null;
  lastEvent: string;
}

export type CoupAction =
  | { type: "act"; kind: CoupActionKind; targetId?: string }
  | { type: "allow" }
  | { type: "challenge" }
  | { type: "block"; role: CoupRole }
  | { type: "lose_card"; cardIndex: number };
