export interface MindSyncConfig {
  rounds: 4 | 6;
}

export interface MindSyncSpectrum {
  left: string;
  right: string;
}

export interface MindSyncMasterState {
  phase: "clue" | "dial" | "reveal" | "match_over";
  config: MindSyncConfig;
  playerOrder: string[];
  roundNumber: number;
  totalRounds: number;
  psychicIndex: number;
  spectrum: MindSyncSpectrum;
  usedSpectrums: string[];
  targetAngle: number; // 10..170 degrees
  clue: string;
  guesses: Record<string, number>; // playerId -> 0..180
  roundDeltas: Record<string, number>;
  scores: Record<string, number>;
  winnerIds: string[];
  lastEvent: string;
}

export interface MindSyncPublicState {
  phase: "clue" | "dial" | "reveal" | "match_over";
  config: MindSyncConfig;
  playerOrder: string[];
  roundNumber: number;
  totalRounds: number;
  psychicId: string;
  spectrum: MindSyncSpectrum;
  targetAngle: number | null; // visible to Psychic & during reveal/match_over
  clue: string;
  guesses: Record<string, number>;
  lockedPlayerIds: string[];
  roundDeltas: Record<string, number>;
  scores: Record<string, number>;
  winnerIds: string[];
  lastEvent: string;
}

export type MindSyncAction =
  | { type: "submit_clue"; clue: string }
  | { type: "lock_dial"; angle: number }
  | { type: "next_round" };
