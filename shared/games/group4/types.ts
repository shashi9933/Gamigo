export interface Group4Group {
  id: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  color: "amber" | "emerald" | "cyan" | "violet";
  words: [string, string, string, string];
}

export interface Group4Puzzle {
  id: string;
  groups: [Group4Group, Group4Group, Group4Group, Group4Group];
}

export interface Group4Config {
  mode: "standard";
  _exclude?: string[];
}

export type Group4Phase = "playing" | "match_over";

export interface Group4PlayerProgress {
  remainingWords: string[];
  solvedGroups: Group4Group[];
  mistakes: number;
  maxMistakes: number;
  finished: boolean;
  won: boolean;
  score: number;
  lastFeedback: "correct" | "one_away" | "incorrect" | null;
}

export interface Group4MasterState {
  playerOrder: string[];
  config: Group4Config;
  phase: Group4Phase;
  puzzle: Group4Puzzle;
  progress: Record<string, Group4PlayerProgress>;
  winnerIds: string[];
  lastEvent: string;
}

export interface Group4PublicState {
  game: "group4";
  config: Group4Config;
  phase: Group4Phase;
  playerOrder: string[];
  puzzleId: string;
  myProgress: Group4PlayerProgress | null;
  leaderboard: Array<{
    playerId: string;
    solvedCount: number;
    mistakes: number;
    finished: boolean;
    won: boolean;
    score: number;
  }>;
  revealedGroups: Group4Group[] | null;
  winnerIds: string[];
  lastEvent: string;
}

export type Group4Action =
  | { type: "submit_group"; words: string[] }
  | { type: "shuffle" };
