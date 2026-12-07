import type { GameModule, Player } from "../../engine";
import { cryptoRandomId, cryptoRandomInt } from "../../random";
import type {
  MafiaAction,
  MafiaConfig,
  MafiaMasterState,
  MafiaPublicState,
  MafiaRole
} from "./types";

export const defaultMafiaConfig: MafiaConfig = {
  mafiaRatio: "auto",
  enableDon: true,
  enableBodyguard: false,
  enableJester: false,
  nightSeconds: 35,
  discussionSeconds: 90,
  votingMode: "public",
  revealRoleOnElimination: true
};

export const MAFIA_ROLE_META: Record<
  MafiaRole,
  { title: string; emoji: string; team: "citizens" | "mafia" | "jester"; summary: string }
> = {
  don: {
    title: "The Don",
    emoji: "🕶️",
    team: "mafia",
    summary: "Syndicate boss: coordinates hits and checks suspects for the Detective."
  },
  mafia: {
    title: "Mafia",
    emoji: "🔫",
    team: "mafia",
    summary: "Eliminate citizens at night and deceive the town during the day."
  },
  detective: {
    title: "Detective",
    emoji: "🔎",
    team: "citizens",
    summary: "Inspect one player's dossier each night to spot Mafia members."
  },
  doctor: {
    title: "Doctor",
    emoji: "💉",
    team: "citizens",
    summary: "Save one targeted player each night from Mafia elimination."
  },
  bodyguard: {
    title: "Bodyguard",
    emoji: "🛡️",
    team: "citizens",
    summary: "Provide night protection for a selected town member."
  },
  jester: {
    title: "Jester",
    emoji: "🃏",
    team: "jester",
    summary: "Wildcard! Trick the town into voting you out to win solo."
  },
  citizen: {
    title: "Citizen",
    emoji: "🏙️",
    team: "citizens",
    summary: "Analyze alibis, interrogate suspects, and vote out the Mafia."
  }
};

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[cryptoRandomInt(arr.length)]!;
}

export function isMafiaRole(role: MafiaRole): boolean {
  return role === "mafia" || role === "don";
}

function appendFile(
  files: Record<string, string[]>,
  playerId: string,
  line: string
): Record<string, string[]> {
  return {
    ...files,
    [playerId]: [...(files[playerId] ?? []), line]
  };
}

function hasMafiaNightAction(state: MafiaMasterState, pid: string): boolean {
  if (!state.aliveIds.includes(pid)) return false;
  const r = state.roles[pid];
  return (
    r === "mafia" ||
    r === "don" ||
    r === "detective" ||
    r === "doctor" ||
    r === "bodyguard"
  );
}

function finishMafia(
  state: MafiaMasterState,
  winningTeam: "citizens" | "mafia" | "jester",
  endReason: string,
  jesterWinnerId?: string
): MafiaMasterState {
  const winnerIds =
    winningTeam === "jester" && jesterWinnerId
      ? [jesterWinnerId]
      : state.playerOrder.filter((id) => {
          const r = state.roles[id]!;
          return winningTeam === "mafia" ? isMafiaRole(r) : !isMafiaRole(r) && r !== "jester";
        });
  const nextScores = { ...state.scores };
  for (const id of state.playerOrder) {
    nextScores[id] = (nextScores[id] ?? 0) + (winnerIds.includes(id) ? 120 : 25);
  }
  return {
    ...state,
    phase: "finished",
    winningTeam,
    winnerIds,
    endReason,
    scores: nextScores,
    phaseDeadlineMs: null
  };
}

function checkMafiaWin(state: MafiaMasterState): MafiaMasterState | null {
  const aliveMafia = state.aliveIds.filter((id) => isMafiaRole(state.roles[id]!));
  const aliveTown = state.aliveIds.filter((id) => !isMafiaRole(state.roles[id]!));

  if (aliveMafia.length === 0) {
    return finishMafia(
      state,
      "citizens",
      "All Mafia operatives have been arrested! Citizens reclaim the city."
    );
  }
  if (aliveMafia.length >= aliveTown.length) {
    return finishMafia(
      state,
      "mafia",
      "The Mafia reached parity with the town and seized control of the city!"
    );
  }
  return null;
}

function resolveMafiaNight(state: MafiaMasterState): MafiaMasterState {
  const tally = new Map<string, number>();
  for (const [voterId, targetId] of Object.entries(state.mafiaVotes)) {
    const weight = state.roles[voterId] === "don" ? 2 : 1;
    tally.set(targetId, (tally.get(targetId) ?? 0) + weight);
  }
  let hitTarget: string | null = null;
  let best = 0;
  for (const [tid, count] of tally.entries()) {
    if (count > best) {
      best = count;
      hitTarget = tid;
    }
  }

  let nextFiles = { ...state.privateFiles };
  if (state.detectiveTargetId) {
    const detId = state.aliveIds.find((id) => state.roles[id] === "detective");
    if (detId) {
      const targetRole = state.roles[state.detectiveTargetId]!;
      const verdict = isMafiaRole(targetRole) ? "MAFIA SYNDICATE 🔫" : "CLEAN CITIZEN 📁";
      nextFiles = appendFile(
        nextFiles,
        detId,
        `Night ${state.roundNumber} Investigation → ${verdict}`
      );
    }
  }
  if (state.donCheckTargetId) {
    const donId = state.aliveIds.find((id) => state.roles[id] === "don");
    if (donId) {
      const isDet = state.roles[state.donCheckTargetId] === "detective";
      nextFiles = appendFile(
        nextFiles,
        donId,
        `Night ${state.roundNumber} Don Intel → ${isDet ? "IS THE DETECTIVE 🔎" : "Not the Detective"}`
      );
    }
  }

  const protectedSet = new Set<string>();
  if (state.doctorTargetId) protectedSet.add(state.doctorTargetId);
  if (state.bodyguardTargetId) protectedSet.add(state.bodyguardTargetId);

  const killed = hitTarget && !protectedSet.has(hitTarget) ? [hitTarget] : [];
  const nextAlive = state.aliveIds.filter((id) => !killed.includes(id));
  const nextEliminated = [...state.eliminatedIds, ...killed];
  const nextRevealed = { ...state.publiclyRevealedRoles };
  if (state.config.revealRoleOnElimination) {
    for (const id of killed) nextRevealed[id] = state.roles[id]!;
  }

  const headline =
    killed.length > 0
      ? `Morning Dispatch #${state.roundNumber}: A citizen was eliminated in the night.`
      : hitTarget && protectedSet.has(hitTarget)
        ? `Morning Dispatch #${state.roundNumber}: Doctor saved the target — nobody was eliminated!`
        : `Morning Dispatch #${state.roundNumber}: Quiet streets — nobody was eliminated.`;

  const nextState: MafiaMasterState = {
    ...state,
    phase: "morning",
    aliveIds: nextAlive,
    eliminatedIds: nextEliminated,
    publiclyRevealedRoles: nextRevealed,
    privateFiles: nextFiles,
    lastDoctorTargetId: state.doctorTargetId,
    history: [
      ...state.history,
      {
        id: `mhist_${cryptoRandomId(6)}`,
        round: state.roundNumber,
        headline,
        tone: killed.length > 0 ? "danger" : "safe"
      }
    ],
    mafiaVotes: {},
    donCheckTargetId: null,
    detectiveTargetId: null,
    doctorTargetId: null,
    bodyguardTargetId: null,
    nightDoneIds: [],
    readyToVoteIds: [],
    dayVotes: {},
    phaseDeadlineMs: Date.now() + 7_000
  };

  return checkMafiaWin(nextState) ?? nextState;
}

function resolveMafiaDayVote(state: MafiaMasterState): MafiaMasterState {
  const tally = new Map<string, number>();
  for (const tid of Object.values(state.dayVotes)) {
    tally.set(tid, (tally.get(tid) ?? 0) + 1);
  }
  let topTarget: string | null = null;
  let topCount = 0;
  let tied = false;
  for (const [tid, count] of tally.entries()) {
    if (count > topCount) {
      topTarget = tid;
      topCount = count;
      tied = false;
    } else if (count === topCount && count > 0) {
      tied = true;
    }
  }

  if (!topTarget || topTarget === "skip" || tied) {
    const nextRound = state.roundNumber + 1;
    return {
      ...state,
      phase: "night",
      roundNumber: nextRound,
      history: [
        ...state.history,
        {
          id: `mhist_${cryptoRandomId(6)}`,
          round: state.roundNumber,
          headline: `Day ${state.roundNumber} Vote: ${tied ? "Tie vote" : "Skipped"} — no suspect jailed.`,
          tone: "info"
        }
      ],
      nightDoneIds: [],
      mafiaVotes: {},
      dayVotes: {},
      readyToVoteIds: [],
      phaseDeadlineMs: Date.now() + state.config.nightSeconds * 1000
    };
  }

  if (state.roles[topTarget] === "jester") {
    return finishMafia(
      {
        ...state,
        aliveIds: state.aliveIds.filter((id) => id !== topTarget),
        eliminatedIds: [...state.eliminatedIds, topTarget],
        publiclyRevealedRoles: { ...state.publiclyRevealedRoles, [topTarget]: "jester" }
      },
      "jester",
      "The Jester tricked the town into voting them out and wins solo!",
      topTarget
    );
  }

  const nextAlive = state.aliveIds.filter((id) => id !== topTarget);
  const nextEliminated = [...state.eliminatedIds, topTarget];
  const nextRevealed = { ...state.publiclyRevealedRoles };
  if (state.config.revealRoleOnElimination) {
    nextRevealed[topTarget] = state.roles[topTarget]!;
  }

  const afterVote: MafiaMasterState = {
    ...state,
    aliveIds: nextAlive,
    eliminatedIds: nextEliminated,
    publiclyRevealedRoles: nextRevealed,
    history: [
      ...state.history,
      {
        id: `mhist_${cryptoRandomId(6)}`,
        round: state.roundNumber,
        headline: `Day ${state.roundNumber} Verdict: Suspect was removed from the city.`,
        tone: "danger"
      }
    ]
  };

  const win = checkMafiaWin(afterVote);
  if (win) return win;

  return {
    ...afterVote,
    phase: "night",
    roundNumber: state.roundNumber + 1,
    nightDoneIds: [],
    mafiaVotes: {},
    dayVotes: {},
    readyToVoteIds: [],
    phaseDeadlineMs: Date.now() + state.config.nightSeconds * 1000
  };
}

export const mafiaModule: GameModule<
  MafiaMasterState,
  MafiaAction,
  MafiaConfig,
  MafiaPublicState
> = {
  id: "mafia",
  minPlayers: 4,
  maxPlayers: 20,
  defaultConfig: defaultMafiaConfig,

  init(players: Player[], config: MafiaConfig): MafiaMasterState {
    const order = shuffle(players.map((p) => p.id));
    const n = order.length;

    const mafiaTotal =
      config.mafiaRatio === "light"
        ? Math.max(1, Math.floor(n / 4))
        : config.mafiaRatio === "heavy"
          ? Math.max(1, Math.min(6, Math.ceil(n / 3)))
          : Math.max(1, Math.min(5, Math.round(n * 0.28)));

    const rolePool: MafiaRole[] = [];
    for (let i = 0; i < mafiaTotal; i++) {
      rolePool.push(i === 0 && config.enableDon ? "don" : "mafia");
    }
    if (rolePool.length < n) rolePool.push("detective");
    if (rolePool.length < n) rolePool.push("doctor");
    if (config.enableBodyguard && rolePool.length < n) rolePool.push("bodyguard");
    if (config.enableJester && rolePool.length < n) rolePool.push("jester");
    while (rolePool.length < n) rolePool.push("citizen");

    const shuffledRoles = shuffle(rolePool);
    const roles: Record<string, MafiaRole> = {};
    for (let i = 0; i < n; i++) roles[order[i]!] = shuffledRoles[i]!;

    const botConfirmedIds = players.filter((p) => p.isBot).map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const id of order) scores[id] = 0;
    const allBots = botConfirmedIds.length === order.length;

    return {
      config,
      phase: allBots ? "night" : "role_reveal",
      roundNumber: 1,
      playerOrder: order,
      aliveIds: order,
      eliminatedIds: [],
      roles,
      roleConfirmedIds: botConfirmedIds,
      nightDoneIds: [],
      mafiaVotes: {},
      mafiaChat: [],
      donCheckTargetId: null,
      detectiveTargetId: null,
      doctorTargetId: null,
      lastDoctorTargetId: null,
      bodyguardTargetId: null,
      privateFiles: {},
      history: [],
      townChat: [],
      spectatorChat: [],
      readyToVoteIds: [],
      dayVotes: {},
      publiclyRevealedRoles: {},
      winningTeam: null,
      winnerIds: [],
      endReason: null,
      scores,
      phaseDeadlineMs: allBots ? Date.now() + config.nightSeconds * 1000 : Date.now() + 18_000
    };
  },

  validateAction(state: MafiaMasterState, playerId: string, action: MafiaAction): string | null {
    if (state.phase === "finished") return "Match is over.";
    const isAlive = state.aliveIds.includes(playerId);
    const role = state.roles[playerId];

    switch (action.type) {
      case "confirm_role":
        return state.phase === "role_reveal" && state.playerOrder.includes(playerId)
          ? null
          : "Not in role reveal phase.";
      case "night_mafia_hit":
        if (state.phase !== "night" || !isAlive || !role || !isMafiaRole(role)) {
          return "Only living Mafia can choose a night target.";
        }
        if (!state.aliveIds.includes(action.targetId) || isMafiaRole(state.roles[action.targetId]!)) {
          return "Choose a non-Mafia living target.";
        }
        return null;
      case "night_don_check":
        if (state.phase !== "night" || !isAlive || role !== "don") {
          return "Only The Don can check for the Detective.";
        }
        return state.aliveIds.includes(action.targetId) ? null : "Invalid target.";
      case "night_detective_check":
        if (state.phase !== "night" || !isAlive || role !== "detective") {
          return "Only the Detective can investigate.";
        }
        if (!state.aliveIds.includes(action.targetId) || action.targetId === playerId) {
          return "Choose another living player.";
        }
        return null;
      case "night_doctor_save":
        if (state.phase !== "night" || !isAlive || role !== "doctor") {
          return "Only the Doctor can save.";
        }
        if (!state.aliveIds.includes(action.targetId)) return "Invalid target.";
        if (action.targetId === state.lastDoctorTargetId) {
          return "Cannot save the exact same player two nights in a row.";
        }
        return null;
      case "night_bodyguard_cover":
        if (state.phase !== "night" || !isAlive || role !== "bodyguard") {
          return "Only the Bodyguard can protect.";
        }
        return state.aliveIds.includes(action.targetId) ? null : "Invalid target.";
      case "send_mafia_chat":
        if (state.phase !== "night" || !isAlive || !role || !isMafiaRole(role)) {
          return "Secret Mafia chat is only open to living Mafia at night.";
        }
        return action.text.trim() ? null : "Empty message.";
      case "send_spectator_chat":
        if (state.phase === "role_reveal" || isAlive) {
          return "Spectator lounge is only for eliminated players and spectators.";
        }
        return action.text.trim() ? null : "Empty message.";
      case "start_discussion":
        return state.phase === "morning" ? null : "Not in morning dispatch.";
      case "send_town_chat":
        if ((state.phase !== "discussion" && state.phase !== "voting") || !isAlive) {
          return "Only living players can debate.";
        }
        return action.text.trim() ? null : "Empty message.";
      case "ready_to_vote":
      case "force_start_vote":
        return state.phase === "discussion" ? null : "Not in discussion phase.";
      case "cast_vote":
        if (state.phase !== "voting" || !isAlive) return "Voting is closed.";
        if (action.targetId !== "skip" && !state.aliveIds.includes(action.targetId)) {
          return "Invalid vote target.";
        }
        return action.targetId === playerId ? "Cannot vote for yourself." : null;
    }
  },

  applyAction(state: MafiaMasterState, playerId: string, action: MafiaAction): MafiaMasterState {
    const markNightDone = (s: MafiaMasterState): MafiaMasterState => {
      const nextDone = s.nightDoneIds.includes(playerId)
        ? s.nightDoneIds
        : [...s.nightDoneIds, playerId];
      const updated = { ...s, nightDoneIds: nextDone };
      const requiredActors = updated.aliveIds.filter((id) => hasMafiaNightAction(updated, id));
      if (requiredActors.every((id) => nextDone.includes(id))) {
        return resolveMafiaNight(updated);
      }
      return updated;
    };

    switch (action.type) {
      case "confirm_role": {
        if (state.roleConfirmedIds.includes(playerId)) return state;
        const nextConfirmed = [...state.roleConfirmedIds, playerId];
        const allReady = state.aliveIds.every((id) => nextConfirmed.includes(id));
        return {
          ...state,
          roleConfirmedIds: nextConfirmed,
          phase: allReady ? "night" : state.phase,
          phaseDeadlineMs: allReady
            ? Date.now() + state.config.nightSeconds * 1000
            : state.phaseDeadlineMs
        };
      }
      case "night_mafia_hit":
        return markNightDone({
          ...state,
          mafiaVotes: { ...state.mafiaVotes, [playerId]: action.targetId }
        });
      case "night_don_check":
        return { ...state, donCheckTargetId: action.targetId };
      case "night_detective_check":
        return markNightDone({ ...state, detectiveTargetId: action.targetId });
      case "night_doctor_save":
        return markNightDone({ ...state, doctorTargetId: action.targetId });
      case "night_bodyguard_cover":
        return markNightDone({ ...state, bodyguardTargetId: action.targetId });
      case "send_mafia_chat":
        return {
          ...state,
          mafiaChat: [
            ...state.mafiaChat.slice(-29),
            {
              id: `mc_${cryptoRandomId(6)}`,
              playerId,
              text: action.text.trim().slice(0, 140),
              timestamp: Date.now()
            }
          ]
        };
      case "send_spectator_chat":
        return {
          ...state,
          spectatorChat: [
            ...state.spectatorChat.slice(-39),
            {
              id: `sc_${cryptoRandomId(6)}`,
              playerId,
              text: action.text.trim().slice(0, 140),
              timestamp: Date.now()
            }
          ]
        };
      case "start_discussion":
        return {
          ...state,
          phase: "discussion",
          readyToVoteIds: [],
          dayVotes: {},
          phaseDeadlineMs: Date.now() + state.config.discussionSeconds * 1000
        };
      case "send_town_chat":
        return {
          ...state,
          townChat: [
            ...state.townChat.slice(-49),
            {
              id: `tc_${cryptoRandomId(6)}`,
              playerId,
              text: action.text.trim().slice(0, 140),
              timestamp: Date.now()
            }
          ]
        };
      case "ready_to_vote": {
        const nextReady = state.readyToVoteIds.includes(playerId)
          ? state.readyToVoteIds
          : [...state.readyToVoteIds, playerId];
        const needed = Math.max(1, Math.ceil(state.aliveIds.length / 2));
        if (nextReady.length >= needed) {
          return {
            ...state,
            phase: "voting",
            readyToVoteIds: nextReady,
            dayVotes: {},
            phaseDeadlineMs: Date.now() + 45_000
          };
        }
        return { ...state, readyToVoteIds: nextReady };
      }
      case "force_start_vote":
        return {
          ...state,
          phase: "voting",
          dayVotes: {},
          phaseDeadlineMs: Date.now() + 45_000
        };
      case "cast_vote": {
        const nextVotes = { ...state.dayVotes, [playerId]: action.targetId };
        const nextState = { ...state, dayVotes: nextVotes };
        if (state.aliveIds.every((id) => Boolean(nextVotes[id]))) {
          return resolveMafiaDayVote(nextState);
        }
        return nextState;
      }
    }
  },

  onTimeout(state: MafiaMasterState): MafiaMasterState {
    if (state.phase === "role_reveal") {
      return {
        ...state,
        phase: "night",
        phaseDeadlineMs: Date.now() + state.config.nightSeconds * 1000
      };
    }
    if (state.phase === "night") {
      return resolveMafiaNight(state);
    }
    if (state.phase === "morning") {
      return {
        ...state,
        phase: "discussion",
        phaseDeadlineMs: Date.now() + state.config.discussionSeconds * 1000
      };
    }
    if (state.phase === "discussion") {
      return {
        ...state,
        phase: "voting",
        dayVotes: {},
        phaseDeadlineMs: Date.now() + 45_000
      };
    }
    if (state.phase === "voting") {
      const filled = { ...state.dayVotes };
      for (const id of state.aliveIds) {
        if (!filled[id]) filled[id] = "skip";
      }
      return resolveMafiaDayVote({ ...state, dayVotes: filled });
    }
    return state;
  },

  sanitizeForPlayer(state: MafiaMasterState, viewerId: string): MafiaPublicState {
    const isFinished = state.phase === "finished";
    const rawRole = state.roles[viewerId];
    const myRole: MafiaPublicState["myRole"] = rawRole ?? "spectator";
    const viewerIsMafia = Boolean(rawRole && isMafiaRole(rawRole));

    const knownMafiaIds =
      isFinished || viewerIsMafia
        ? state.playerOrder.filter((id) => isMafiaRole(state.roles[id]!))
        : [];

    return {
      config: state.config,
      phase: state.phase,
      roundNumber: state.roundNumber,
      playerOrder: state.playerOrder,
      aliveIds: state.aliveIds,
      eliminatedIds: state.eliminatedIds,
      myRole,
      knownMafiaIds,
      roleConfirmedIds: state.roleConfirmedIds,
      nightDoneIds: state.nightDoneIds,
      hasActedTonight: state.nightDoneIds.includes(viewerId),
      lastDoctorTargetId: rawRole === "doctor" ? state.lastDoctorTargetId : null,
      myPrivateFiles: state.privateFiles[viewerId] ?? [],
      mafiaChat: isFinished || viewerIsMafia ? state.mafiaChat : [],
      history: state.history,
      townChat: state.townChat,
      spectatorChat: isFinished || !state.aliveIds.includes(viewerId) ? state.spectatorChat : [],
      readyToVoteIds: state.readyToVoteIds,
      votedPlayerIds: Object.keys(state.dayVotes),
      myVote: state.dayVotes[viewerId] ?? null,
      revealedVotes:
        isFinished || state.config.votingMode === "public" ? state.dayVotes : null,
      publiclyRevealedRoles: state.publiclyRevealedRoles,
      revealedFinalRoles: isFinished ? state.roles : null,
      winningTeam: state.winningTeam,
      winnerIds: state.winnerIds,
      endReason: state.endReason,
      scores: state.scores
    };
  },

  getActiveTurnPlayerIds(state: MafiaMasterState): string[] {
    if (state.phase === "role_reveal") {
      return state.aliveIds.filter((id) => !state.roleConfirmedIds.includes(id));
    }
    if (state.phase === "night") {
      return state.aliveIds.filter(
        (id) => hasMafiaNightAction(state, id) && !state.nightDoneIds.includes(id)
      );
    }
    if (state.phase === "discussion") {
      return state.aliveIds.filter((id) => !state.readyToVoteIds.includes(id));
    }
    if (state.phase === "voting") {
      return state.aliveIds.filter((id) => !state.dayVotes[id]);
    }
    return [];
  },

  getDeadlineMs(state: MafiaMasterState): number | null {
    return state.phase === "finished" ? null : state.phaseDeadlineMs;
  },

  getBotDelayMs(state: MafiaMasterState): number {
    if (state.phase === "night") return 1800;
    if (state.phase === "voting") return 1700;
    return 1850;
  },

  getBotAction(state: MafiaMasterState, botId: string): MafiaAction | null {
    if (state.phase === "role_reveal" && !state.roleConfirmedIds.includes(botId)) {
      return { type: "confirm_role" };
    }
    if (state.phase === "night" && !state.nightDoneIds.includes(botId) && state.aliveIds.includes(botId)) {
      const role = state.roles[botId];
      const others = state.aliveIds.filter((id) => id !== botId);
      if (role && isMafiaRole(role)) {
        const targets = others.filter((id) => !isMafiaRole(state.roles[id]!));
        if (targets.length > 0) return { type: "night_mafia_hit", targetId: pickRandom(targets) };
      }
      if (role === "detective" && others.length > 0) {
        return { type: "night_detective_check", targetId: pickRandom(others) };
      }
      if (role === "doctor") {
        const pool = state.aliveIds.filter((id) => id !== state.lastDoctorTargetId);
        return { type: "night_doctor_save", targetId: pickRandom(pool.length ? pool : state.aliveIds) };
      }
      if (role === "bodyguard" && others.length > 0) {
        return { type: "night_bodyguard_cover", targetId: pickRandom(others) };
      }
    }
    if (state.phase === "discussion" && !state.readyToVoteIds.includes(botId)) {
      return { type: "ready_to_vote" };
    }
    if (state.phase === "voting" && !state.dayVotes[botId] && state.aliveIds.includes(botId)) {
      const botIsMafia = isMafiaRole(state.roles[botId]!);
      const candidates = state.aliveIds.filter((id) => {
        if (id === botId) return false;
        if (botIsMafia && isMafiaRole(state.roles[id]!)) return false;
        return true;
      });
      if (candidates.length === 0) return { type: "cast_vote", targetId: "skip" };
      const mafiaAlive = candidates.filter((id) => isMafiaRole(state.roles[id]!));
      const targetId =
        !botIsMafia && mafiaAlive.length > 0 && cryptoRandomInt(10) < 5
          ? pickRandom(mafiaAlive)
          : pickRandom(candidates);
      return { type: "cast_vote", targetId };
    }
    return null;
  },

  isMatchOver(state: MafiaMasterState): boolean {
    return state.phase === "finished";
  },

  getMatchWinners(state: MafiaMasterState): string[] {
    return state.winnerIds;
  }
};
