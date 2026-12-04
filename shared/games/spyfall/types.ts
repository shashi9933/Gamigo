export type SpyfallLocationPack = "all" | "travel" | "city" | "adventure";

export interface SpyfallConfig {
  spyCount: 1 | 2;
  durationMinutes: 3 | 5 | 8;
  locationHints: boolean;
  finalSpyGuess: boolean;
  pack: SpyfallLocationPack;
  customLocations?: string[];
}

export type SpyfallPhase =
  | "role_reveal"
  | "questioning"
  | "accusation_vote"
  | "spy_final_guess"
  | "finished";

export interface SpyfallQAEntry {
  id: string;
  questionerId: string;
  targetId: string;
  question: string;
  answer: string | null;
  spokenOnVoice?: boolean;
  askedAt: number;
  answeredAt: number | null;
}

export type SpyfallAction =
  | { type: "confirm_role" }
  | { type: "ask_question"; targetId: string; question: string; spokenOnVoice?: boolean }
  | { type: "answer_question"; answer: string; spokenOnVoice?: boolean }
  | { type: "start_accusation"; suspectId: string }
  | { type: "vote_accusation"; guilty: boolean }
  | { type: "spy_reveal_guess"; locationId: string }
  | { type: "submit_final_guess"; locationId: string };

export interface SpyfallMasterState {
  config: SpyfallConfig;
  phase: SpyfallPhase;
  playerOrder: string[];
  spyIds: string[];
  /** Non-spy location occupations keyed by playerId */
  locationRoles: Record<string, string>;
  secretLocationId: string;
  availableLocationIds: string[];
  customLocationNames: Record<string, string>;
  roleConfirmedIds: string[];
  currentQuestionerId: string;
  lastQuestionerId: string | null;
  pendingTargetId: string | null;
  qaHistory: SpyfallQAEntry[];
  accuserId: string | null;
  accusedId: string | null;
  accusationVotes: Record<string, boolean>;
  caughtSpyId: string | null;
  eliminatedSpyIds: string[];
  guessedLocationId: string | null;
  /** Epoch ms when the main round clock expires */
  roundEndsAt: number | null;
  /** Remaining ms preserved during accusation / pause */
  remainingRoundMs: number;
  winningTeam: "agents" | "spies" | null;
  winnerIds: string[];
  endReason: string | null;
  scores: Record<string, number>;
}

export interface SpyfallPublicState {
  config: SpyfallConfig;
  phase: SpyfallPhase;
  playerOrder: string[];
  myRole: "agent" | "spy" | "spectator";
  /** Null for spies until match finishes */
  secretLocationId: string | null;
  secretLocationName: string | null;
  myLocationRole: string | null;
  /** Only populated for spies (to know co-spies), revealed eliminated spies, or once finished */
  knownSpyIds: string[];
  eliminatedSpyIds: string[];
  availableLocationIds: string[];
  customLocationNames: Record<string, string>;
  roleConfirmedIds: string[];
  currentQuestionerId: string;
  pendingTargetId: string | null;
  qaHistory: SpyfallQAEntry[];
  /** Private question suggestions visible only to the active questioner */
  questionSuggestions: string[];
  accuserId: string | null;
  accusedId: string | null;
  accusationVotedIds: string[];
  myAccusationVote: boolean | null;
  caughtSpyId: string | null;
  guessedLocationId: string | null;
  roundEndsAt: number | null;
  remainingRoundMs: number;
  winningTeam: "agents" | "spies" | null;
  winnerIds: string[];
  endReason: string | null;
  scores: Record<string, number>;
}
