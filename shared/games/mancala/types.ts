export interface MancalaConfig {
  stonesPerPit: 4 | 5;
}

/**
 * 14-slot Kalah board:
 * 0..5: Player 0 pits (left-to-right), 6: Player 0 Store
 * 7..12: Player 1 pits (left-to-right opposite), 13: Player 1 Store
 */
export interface MancalaPublicState {
  phase: "playing" | "match_over";
  config: MancalaConfig;
  playerOrder: [string, string];
  currentTurnId: string;
  pits: number[];
  winnerIds: string[];
  lastPit: number | null;
  lastEvent: string;
}

export type MancalaAction = {
  type: "sow";
  pitIndex: number;
};
