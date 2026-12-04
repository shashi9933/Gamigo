export type MafiaRole =
  | "mafia"
  | "don"
  | "detective"
  | "doctor"
  | "bodyguard"
  | "jester"
  | "citizen";

export interface MafiaConfig {
  mafiaRatio: "light" | "auto" | "heavy";
  enableDon: boolean;
  enableBodyguard: boolean;
  enableJester: boolean;
  nightSeconds: 25 | 35 | 45;
  discussionSeconds: 45 | 60 | 90 | 120;
  votingMode: "anonymous" | "public";
  revealRoleOnElimination: boolean;
}

export type MafiaPhase =
  | "role_reveal"
  | "night"
  | "morning"
  | "discussion"
  | "voting"
  | "finished";

export interface MafiaChatMessage {
  id: string;
  playerId: string;
  text: string;
  timestamp: number;
}

export interface MafiaLogEntry {
  id: string;
  round: number;
  headline: string;
  tone: "danger" | "safe" | "info";
}

export type MafiaAction =
  | { type: "confirm_role" }
  | { type: "night_mafia_hit"; targetId: string }
  | { type: "night_don_check"; targetId: string }
  | { type: "night_detective_check"; targetId: string }
  | { type: "night_doctor_save"; targetId: string }
  | { type: "night_bodyguard_cover"; targetId: string }
  | { type: "send_mafia_chat"; text: string }
  | { type: "send_spectator_chat"; text: string }
  | { type: "start_discussion" }
  | { type: "send_town_chat"; text: string }
  | { type: "ready_to_vote" }
  | { type: "force_start_vote" }
  | { type: "cast_vote"; targetId: string };

export interface MafiaMasterState {
  config: MafiaConfig;
  phase: MafiaPhase;
  roundNumber: number;
  playerOrder: string[];
  aliveIds: string[];
  eliminatedIds: string[];
  roles: Record<string, MafiaRole>;
  roleConfirmedIds: string[];
  nightDoneIds: string[];
  mafiaVotes: Record<string, string>;
  mafiaChat: MafiaChatMessage[];
  donCheckTargetId: string | null;
  detectiveTargetId: string | null;
  doctorTargetId: string | null;
  lastDoctorTargetId: string | null;
  bodyguardTargetId: string | null;
  privateFiles: Record<string, string[]>;
  history: MafiaLogEntry[];
  townChat: MafiaChatMessage[];
  spectatorChat: MafiaChatMessage[];
  readyToVoteIds: string[];
  dayVotes: Record<string, string>;
  publiclyRevealedRoles: Record<string, MafiaRole>;
  winningTeam: "citizens" | "mafia" | "jester" | null;
  winnerIds: string[];
  endReason: string | null;
  scores: Record<string, number>;
  phaseDeadlineMs: number | null;
}

export interface MafiaPublicState {
  config: MafiaConfig;
  phase: MafiaPhase;
  roundNumber: number;
  playerOrder: string[];
  aliveIds: string[];
  eliminatedIds: string[];
  myRole: MafiaRole | "spectator";
  /** Visible only to Mafia/Don team or once match finishes */
  knownMafiaIds: string[];
  roleConfirmedIds: string[];
  nightDoneIds: string[];
  hasActedTonight: boolean;
  lastDoctorTargetId: string | null;
  myPrivateFiles: string[];
  /** Private syndicate team chat visible ONLY to Mafia/Don or after finished */
  mafiaChat: MafiaChatMessage[];
  history: MafiaLogEntry[];
  townChat: MafiaChatMessage[];
  /** Dead/spectator lounge chat strictly hidden from living players until match ends */
  spectatorChat: MafiaChatMessage[];
  readyToVoteIds: string[];
  votedPlayerIds: string[];
  myVote: string | null;
  revealedVotes: Record<string, string> | null;
  publiclyRevealedRoles: Record<string, MafiaRole>;
  revealedFinalRoles: Record<string, MafiaRole> | null;
  winningTeam: "citizens" | "mafia" | "jester" | null;
  winnerIds: string[];
  endReason: string | null;
  scores: Record<string, number>;
}
