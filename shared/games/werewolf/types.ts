export type WerewolfVariant = "one_night" | "classic";

export type WerewolfRole =
  | "werewolf"
  | "alpha_wolf"
  | "seer"
  | "doctor"
  | "villager"
  | "hunter"
  | "witch"
  | "cupid"
  | "bodyguard";

export interface WerewolfEnabledRoles {
  seer: boolean;
  doctor: boolean;
  hunter: boolean;
  witch: boolean;
  cupid: boolean;
  bodyguard: boolean;
  alphaWolf: boolean;
}

export interface WerewolfConfig {
  variant: WerewolfVariant;
  enabledRoles: WerewolfEnabledRoles;
  nightSeconds: 25 | 35 | 45;
  dayDiscussionSeconds: 45 | 60 | 90 | 120;
  votingMode: "anonymous" | "public";
  revealRoleOnElimination: boolean;
}

export type WerewolfPhase =
  | "role_reveal"
  | "night"
  | "morning"
  | "day_discussion"
  | "day_voting"
  | "finished";

export interface WerewolfLogEntry {
  id: string;
  nightOrDay: number;
  text: string;
  tone: "danger" | "safe" | "info" | "win";
}

export interface WerewolfChatMessage {
  id: string;
  playerId: string;
  text: string;
  timestamp: number;
}

export type WerewolfAction =
  | { type: "confirm_role" }
  | { type: "night_wolf_kill"; targetId: string }
  | { type: "night_alpha_scan"; targetId: string }
  | { type: "night_wolf_center"; centerIndex: 0 | 1 | 2 }
  | { type: "night_seer_player"; targetId: string }
  | { type: "night_seer_center"; indices: [0 | 1 | 2, 0 | 1 | 2] }
  | { type: "night_doctor_protect"; targetId: string }
  | { type: "night_bodyguard_protect"; targetId: string }
  | { type: "night_witch_heal" }
  | { type: "night_witch_poison"; targetId: string }
  | { type: "night_witch_swap"; centerIndex: 0 | 1 | 2; targetId: string }
  | { type: "night_cupid_link"; targets: [string, string] }
  | { type: "set_hunter_target"; targetId: string }
  | { type: "send_wolf_chat"; text: string }
  | { type: "send_ghost_chat"; text: string }
  | { type: "skip_night" }
  | { type: "start_discussion" }
  | { type: "send_day_chat"; text: string }
  | { type: "ready_to_vote" }
  | { type: "force_start_vote" }
  | { type: "cast_vote"; targetId: string };

export interface WerewolfMasterState {
  config: WerewolfConfig;
  phase: WerewolfPhase;
  roundNumber: number;
  playerOrder: string[];
  aliveIds: string[];
  eliminatedIds: string[];
  roles: Record<string, WerewolfRole>;
  /** Used in One Night variant for Seer/Witch/Lone Wolf center interactions */
  centerRoles: WerewolfRole[];
  roleConfirmedIds: string[];
  /** Tracked night submissions to auto-advance night once all actors act */
  nightDoneIds: string[];
  wolfVotes: Record<string, string>;
  wolfChat: WerewolfChatMessage[];
  seerTargetId: string | null;
  seerCenterDone: boolean;
  doctorTargetId: string | null;
  lastDoctorTargetId: string | null;
  bodyguardTargetId: string | null;
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  witchHealTonight: boolean;
  witchPoisonTargetId: string | null;
  witchSwapChoice: { centerIndex: 0 | 1 | 2; targetId: string } | null;
  alphaScanUsed: boolean;
  alphaScanTargetId: string | null;
  cupidDone: boolean;
  lovers: [string, string] | null;
  hunterTargets: Record<string, string>;
  oneNightShieldedIds: string[];
  /** Private investigative clues per playerId */
  privateNotes: Record<string, string[]>;
  /** Public village morning/day chronicle */
  chronicle: WerewolfLogEntry[];
  dayChat: WerewolfChatMessage[];
  ghostChat: WerewolfChatMessage[];
  readyToVoteIds: string[];
  dayVotes: Record<string, string>;
  /** Revealed roles for eliminated players if revealRoleOnElimination is true */
  publiclyRevealedRoles: Record<string, WerewolfRole>;
  winningTeam: "villagers" | "werewolves" | "lovers" | null;
  winnerIds: string[];
  endReason: string | null;
  scores: Record<string, number>;
  phaseDeadlineMs: number | null;
}

export interface WerewolfPublicState {
  config: WerewolfConfig;
  phase: WerewolfPhase;
  roundNumber: number;
  playerOrder: string[];
  aliveIds: string[];
  eliminatedIds: string[];
  myRole: WerewolfRole | "spectator";
  /** Only populated for wolves (team visibility) or once finished */
  knownWolfIds: string[];
  /** Only populated for the 2 lovers or once finished */
  lovers: [string, string] | null;
  roleConfirmedIds: string[];
  nightDoneIds: string[];
  hasActedTonight: boolean;
  lastDoctorTargetId: string | null;
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  alphaScanUsed: boolean;
  cupidDone: boolean;
  myHunterTargetId: string | null;
  myPrivateNotes: string[];
  /** Wolf pack chat visible ONLY to wolves (or everyone after finished) */
  wolfChat: WerewolfChatMessage[];
  chronicle: WerewolfLogEntry[];
  dayChat: WerewolfChatMessage[];
  /** Dead/spectator lounge chat strictly hidden from living players until match ends */
  ghostChat: WerewolfChatMessage[];
  readyToVoteIds: string[];
  votedPlayerIds: string[];
  myVote: string | null;
  revealedVotes: Record<string, string> | null;
  publiclyRevealedRoles: Record<string, WerewolfRole>;
  revealedFinalRoles: Record<string, WerewolfRole> | null;
  winningTeam: "villagers" | "werewolves" | "lovers" | null;
  winnerIds: string[];
  endReason: string | null;
  scores: Record<string, number>;
}
