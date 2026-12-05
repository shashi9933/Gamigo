export interface BattleshipConfig {
  gridSize: 8;
}

export interface BattleshipShip {
  id: string;
  name: string;
  size: number;
  cells: [number, number][];
  sunk: boolean;
}

export interface BattleshipMasterState {
  phase: "setup" | "playing" | "match_over";
  config: BattleshipConfig;
  playerOrder: [string, string];
  currentTurnId: string;
  fleets: Record<string, BattleshipShip[]>;
  readyIds: string[];
  /** shots[shooterId] is an 8x8 matrix: 0 untouched, 1 miss, 2 hit */
  shots: Record<string, (0 | 1 | 2)[][]>;
  winnerId: string | null;
  lastShot: { shooterId: string; row: number; col: number; hit: boolean; sunkName: string | null } | null;
  lastEvent: string;
}

export interface BattleshipPublicState {
  phase: "setup" | "playing" | "match_over";
  config: BattleshipConfig;
  playerOrder: [string, string];
  currentTurnId: string;
  readyIds: string[];
  myFleet: BattleshipShip[];
  opponentSunkShips: BattleshipShip[];
  myShots: (0 | 1 | 2)[][];
  opponentShots: (0 | 1 | 2)[][];
  winnerId: string | null;
  lastShot: BattleshipMasterState["lastShot"];
  lastEvent: string;
}

export type BattleshipAction =
  | { type: "randomize_fleet" }
  | { type: "confirm_fleet" }
  | { type: "fire"; row: number; col: number };
