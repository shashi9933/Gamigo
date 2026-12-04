export type ImposterCategory =
  | "all"
  | "food"
  | "movies"
  | "sports"
  | "places"
  | "celebrities"
  | "animals";

export type ImposterDifficulty = "easy" | "medium" | "hard";
export type ImposterVotingMode = "anonymous" | "public";
export type ImposterVariant = "hint" | "blind" | "question" | "image";

export interface ImposterConfig {
  imposterCount: 1 | 2 | 3;
  category: ImposterCategory;
  clueRounds: 1 | 2 | 3;
  discussionSeconds: 30 | 60 | 90 | 120;
  votingMode: ImposterVotingMode;
  finalGuessEnabled: boolean;
  difficulty: ImposterDifficulty;
  variant: ImposterVariant;
  customWords?: string[];
}

export type ImposterPhase =
  | "role_reveal"
  | "clues"
  | "discussion"
  | "voting"
  | "final_guess"
  | "finished";

export interface ImposterClueEntry {
  id: string;
  playerId: string;
  round: number;
  text: string;
  spokenOnVoice?: boolean;
  timestamp: number;
}

export interface ImposterDiscussionEntry {
  id: string;
  playerId: string;
  text: string;
  timestamp: number;
}

export type ImposterAction =
  | { type: "confirm_role" }
  | { type: "submit_clue"; text: string; spokenOnVoice?: boolean }
  | { type: "send_debate"; text: string }
  | { type: "ready_to_vote" }
  | { type: "force_start_vote" }
  | { type: "cast_vote"; targetId: string }
  | { type: "submit_final_guess"; guess: string };

export interface ImposterMasterState {
  config: ImposterConfig;
  phase: ImposterPhase;
  playerOrder: string[];
  aliveIds: string[];
  eliminatedIds: string[];
  imposterIds: string[];
  caughtImposterId: string | null;
  categoryLabel: string;
  secretWord: string;
  crewQuestion: string;
  imposterQuestion: string;
  secretImageId: string | null;
  secretImageUrl: string | null;
  clueRound: number;
  turnInRoundIndex: number;
  roleConfirmedIds: string[];
  clues: ImposterClueEntry[];
  debateMessages: ImposterDiscussionEntry[];
  readyToVoteIds: string[];
  votes: Record<string, string>;
  finalGuess: string | null;
  winningTeam: "crew" | "imposters" | null;
  winnerIds: string[];
  endReason: string | null;
  scores: Record<string, number>;
  phaseDeadlineMs: number | null;
  botClueHints: string[];
}

export interface ImposterPublicState {
  config: ImposterConfig;
  phase: ImposterPhase;
  playerOrder: string[];
  aliveIds: string[];
  eliminatedIds: string[];
  myRole: "crew" | "imposter" | "spectator";
  /** Only shown to imposters (so co-imposters recognize each other) or all players once finished */
  knownImposterIds: string[];
  /** Shown to crew always, to Hint/Image imposters when appropriate, hidden for Blind imposter until finished */
  categoryLabel: string | null;
  /** Strictly null for active imposters until match ends */
  secretWord: string | null;
  /** Question shown only to this viewer (crew question vs imposter question) */
  myPrompt: string | null;
  /** On finished, both questions are shown so everyone can laugh at the contrast */
  revealedCrewQuestion: string | null;
  revealedImposterQuestion: string | null;
  /** Strictly null for active imposters until match ends */
  secretImageUrl: string | null;
  /** Optional quick clue suggestions visible only to crewmates during their clue turn */
  clueSuggestions: string[];
  clueRound: number;
  currentCluePlayerId: string | null;
  roleConfirmedIds: string[];
  clues: ImposterClueEntry[];
  debateMessages: ImposterDiscussionEntry[];
  readyToVoteIds: string[];
  votedPlayerIds: string[];
  myVote: string | null;
  /** Populated in public voting mode or once finished */
  revealedVotes: Record<string, string> | null;
  caughtImposterId: string | null;
  finalGuess: string | null;
  winningTeam: "crew" | "imposters" | null;
  winnerIds: string[];
  endReason: string | null;
  scores: Record<string, number>;
}
