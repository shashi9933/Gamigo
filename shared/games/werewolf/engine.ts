import type { GameModule, Player } from "../../engine";
import { cryptoRandomId, cryptoRandomInt } from "../../random";
import type {
  WerewolfAction,
  WerewolfConfig,
  WerewolfMasterState,
  WerewolfPublicState,
  WerewolfRole
} from "./types";

export const defaultWerewolfConfig: WerewolfConfig = {
  variant: "classic",
  enabledRoles: {
    seer: true,
    doctor: true,
    hunter: true,
    witch: true,
    cupid: false,
    bodyguard: false,
    alphaWolf: false
  },
  nightSeconds: 35,
  dayDiscussionSeconds: 90,
  votingMode: "public",
  revealRoleOnElimination: true
};

export const WEREWOLF_ROLE_META: Record<
  WerewolfRole,
  { title: string; emoji: string; team: "villagers" | "werewolves"; summary: string }
> = {
  werewolf: {
    title: "Werewolf",
    emoji: "🐺",
    team: "werewolves",
    summary: "Hunt a villager each night and blend in during the day."
  },
  alpha_wolf: {
    title: "Alpha Wolf",
    emoji: "🌑",
    team: "werewolves",
    summary: "Pack leader: breaks wolf tie votes and has 1 role scan."
  },
  seer: {
    title: "Seer",
    emoji: "🔮",
    team: "villagers",
    summary: "Investigate a player each night to uncover their alignment."
  },
  doctor: {
    title: "Doctor",
    emoji: "🩺",
    team: "villagers",
    summary: "Protect one player each night from wolf attacks."
  },
  bodyguard: {
    title: "Bodyguard",
    emoji: "🛡️",
    team: "villagers",
    summary: "Guard another player against elimination tonight."
  },
  witch: {
    title: "Witch",
    emoji: "🧪",
    team: "villagers",
    summary: "Wield 1 Heal Potion and 1 Poison Potion (or swap in One Night)."
  },
  hunter: {
    title: "Hunter",
    emoji: "🏹",
    team: "villagers",
    summary: "When eliminated, take your marked target down with you."
  },
  cupid: {
    title: "Cupid",
    emoji: "💘",
    team: "villagers",
    summary: "Link two players as Lovers who share a linked fate."
  },
  villager: {
    title: "Villager",
    emoji: "🏡",
    team: "villagers",
    summary: "Watch behavior, debate clues, and vote out the wolves."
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

export function isWolfRole(role: WerewolfRole): boolean {
  return role === "werewolf" || role === "alpha_wolf";
}

function appendNote(
  notes: Record<string, string[]>,
  playerId: string,
  note: string
): Record<string, string[]> {
  return {
    ...notes,
    [playerId]: [...(notes[playerId] ?? []), note]
  };
}

function hasNightAction(state: WerewolfMasterState, pid: string): boolean {
  if (!state.aliveIds.includes(pid)) return false;
  const r = state.roles[pid];
  if (!r) return false;
  if (state.config.variant === "one_night") {
    if (r === "villager" || r === "hunter") return false;
    if (isWolfRole(r)) {
      const wolves = state.playerOrder.filter((id) => isWolfRole(state.roles[id]!));
      return wolves.length === 1; // Lone wolf peeks 1 center card
    }
    return true;
  }
  if (isWolfRole(r) || r === "seer" || r === "doctor" || r === "bodyguard") return true;
  if (r === "witch") return !state.witchHealUsed || !state.witchPoisonUsed;
  if (r === "cupid") return state.roundNumber === 1 && !state.cupidDone;
  return false;
}

function finishWerewolf(
  state: WerewolfMasterState,
  winningTeam: "villagers" | "werewolves" | "lovers",
  endReason: string
): WerewolfMasterState {
  const winnerIds = state.playerOrder.filter((id) => {
    if (winningTeam === "lovers" && state.lovers) {
      return state.lovers.includes(id);
    }
    const wolf = isWolfRole(state.roles[id]!);
    return winningTeam === "werewolves" ? wolf : !wolf;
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

function checkWinCondition(state: WerewolfMasterState): WerewolfMasterState | null {
  if (
    state.lovers &&
    state.aliveIds.includes(state.lovers[0]) &&
    state.aliveIds.includes(state.lovers[1]) &&
    state.aliveIds.length <= 2
  ) {
    return finishWerewolf(state, "lovers", "The Linked Lovers survived together to win the village!");
  }

  const aliveWolves = state.aliveIds.filter((id) => isWolfRole(state.roles[id]!));
  const aliveVillagers = state.aliveIds.filter((id) => !isWolfRole(state.roles[id]!));

  if (aliveWolves.length === 0) {
    return finishWerewolf(state, "villagers", "All Werewolves have been eliminated! The village is safe.");
  }
  if (aliveWolves.length >= aliveVillagers.length) {
    return finishWerewolf(
      state,
      "werewolves",
      "Werewolves reached parity with the villagers and claim the night!"
    );
  }
  return null;
}

function applyEliminations(
  state: WerewolfMasterState,
  initialDeaths: string[],
  nameMap?: Record<string, string>
): { state: WerewolfMasterState; allDied: string[] } {
  const queue = [...initialDeaths];
  const diedSet = new Set<string>();
  const allDied: string[] = [];

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (diedSet.has(id) || !state.aliveIds.includes(id)) continue;
    diedSet.add(id);
    allDied.push(id);

    // Hunter takes marked target with them
    if (state.roles[id] === "hunter") {
      const ht = state.hunterTargets[id];
      if (ht && !diedSet.has(ht) && state.aliveIds.includes(ht)) {
        queue.push(ht);
      }
    }
    // Cupid Lovers die together
    if (state.lovers) {
      const [a, b] = state.lovers;
      if (id === a && !diedSet.has(b) && state.aliveIds.includes(b)) queue.push(b);
      if (id === b && !diedSet.has(a) && state.aliveIds.includes(a)) queue.push(a);
    }
  }

  const nextAlive = state.aliveIds.filter((id) => !diedSet.has(id));
  const nextEliminated = [...state.eliminatedIds, ...allDied];
  const nextRevealed = { ...state.publiclyRevealedRoles };
  if (state.config.revealRoleOnElimination) {
    for (const id of allDied) {
      nextRevealed[id] = state.roles[id]!;
    }
  }
  void nameMap;
  return {
    state: {
      ...state,
      aliveIds: nextAlive,
      eliminatedIds: nextEliminated,
      publiclyRevealedRoles: nextRevealed
    },
    allDied
  };
}

function resolveNightPhase(state: WerewolfMasterState): WerewolfMasterState {
  if (state.config.variant === "one_night") {
    let nextRoles = { ...state.roles };
    let nextCenter = [...state.centerRoles];
    let nextNotes = { ...state.privateNotes };

    if (state.witchSwapChoice) {
      const { centerIndex, targetId } = state.witchSwapChoice;
      const prevPlayerRole = nextRoles[targetId]!;
      const centerCard = nextCenter[centerIndex]!;
      nextRoles[targetId] = centerCard;
      nextCenter[centerIndex] = prevPlayerRole;
      const witchId = state.playerOrder.find((id) => state.roles[id] === "witch");
      if (witchId) {
        nextNotes = appendNote(
          nextNotes,
          witchId,
          `Night Swap: Center card was ${WEREWOLF_ROLE_META[centerCard].title}; swapped with player.`
        );
      }
    }

    const shielded: string[] = [];
    if (state.doctorTargetId) shielded.push(state.doctorTargetId);
    if (state.bodyguardTargetId) shielded.push(state.bodyguardTargetId);

    return {
      ...state,
      phase: "day_discussion",
      roles: nextRoles,
      centerRoles: nextCenter,
      privateNotes: nextNotes,
      oneNightShieldedIds: shielded,
      chronicle: [
        ...state.chronicle,
        {
          id: `log_${cryptoRandomId(6)}`,
          nightOrDay: 1,
          text: "Dawn breaks over the village! Discuss clues and vote out the Werewolf.",
          tone: "info"
        }
      ],
      readyToVoteIds: [],
      dayVotes: {},
      phaseDeadlineMs: Date.now() + state.config.dayDiscussionSeconds * 1000
    };
  }

  // Classic Werewolf Night Resolution
  const tally = new Map<string, number>();
  for (const [voterId, targetId] of Object.entries(state.wolfVotes)) {
    const weight = state.roles[voterId] === "alpha_wolf" ? 2 : 1;
    tally.set(targetId, (tally.get(targetId) ?? 0) + weight);
  }
  let wolfTarget: string | null = null;
  let best = 0;
  for (const [tid, count] of tally.entries()) {
    if (count > best) {
      best = count;
      wolfTarget = tid;
    }
  }

  const protectedSet = new Set<string>();
  if (state.doctorTargetId) protectedSet.add(state.doctorTargetId);
  if (state.bodyguardTargetId) protectedSet.add(state.bodyguardTargetId);

  let nextNotes = { ...state.privateNotes };
  if (state.seerTargetId) {
    const seerId = state.aliveIds.find((id) => state.roles[id] === "seer");
    if (seerId) {
      const targetRole = state.roles[state.seerTargetId]!;
      const alignment = isWolfRole(targetRole) ? "Werewolf Team 🐺" : "Villager Team 🏡";
      nextNotes = appendNote(
        nextNotes,
        seerId,
        `Night ${state.roundNumber}: Inspected player → ${alignment}`
      );
    }
  }
  if (state.alphaScanTargetId) {
    const alphaId = state.aliveIds.find((id) => state.roles[id] === "alpha_wolf");
    if (alphaId) {
      const targetRole = state.roles[state.alphaScanTargetId]!;
      nextNotes = appendNote(
        nextNotes,
        alphaId,
        `Night ${state.roundNumber} Alpha Scan: Target is ${WEREWOLF_ROLE_META[targetRole].title}`
      );
    }
  }

  const deaths: string[] = [];
  let savedByProtection = false;
  if (wolfTarget) {
    if (protectedSet.has(wolfTarget) || state.witchHealTonight) {
      savedByProtection = true;
    } else {
      deaths.push(wolfTarget);
    }
  }
  if (state.witchPoisonTargetId && !deaths.includes(state.witchPoisonTargetId)) {
    deaths.push(state.witchPoisonTargetId);
  }

  const applied = applyEliminations(
    {
      ...state,
      privateNotes: nextNotes,
      lastDoctorTargetId: state.doctorTargetId,
      witchHealUsed: state.witchHealUsed || state.witchHealTonight,
      witchPoisonUsed: state.witchPoisonUsed || Boolean(state.witchPoisonTargetId),
      alphaScanUsed: state.alphaScanUsed || Boolean(state.alphaScanTargetId)
    },
    deaths
  );

  const summary =
    applied.allDied.length === 0
      ? savedByProtection
        ? `Night ${state.roundNumber}: Someone was attacked, but the healer saved them!`
        : `Night ${state.roundNumber}: A quiet night — nobody was eliminated.`
      : `Night ${state.roundNumber}: ${applied.allDied.length} villager${applied.allDied.length > 1 ? "s" : ""} fell before dawn!`;

  const updatedState: WerewolfMasterState = {
    ...applied.state,
    phase: "morning",
    chronicle: [
      ...applied.state.chronicle,
      {
        id: `log_${cryptoRandomId(6)}`,
        nightOrDay: state.roundNumber,
        text: summary,
        tone: applied.allDied.length > 0 ? "danger" : "safe"
      }
    ],
    wolfVotes: {},
    seerTargetId: null,
    doctorTargetId: null,
    bodyguardTargetId: null,
    witchHealTonight: false,
    witchPoisonTargetId: null,
    alphaScanTargetId: null,
    nightDoneIds: [],
    readyToVoteIds: [],
    dayVotes: {},
    phaseDeadlineMs: Date.now() + 8_000
  };

  return checkWinCondition(updatedState) ?? updatedState;
}

function resolveDayVote(state: WerewolfMasterState): WerewolfMasterState {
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

  if (state.config.variant === "one_night") {
    const eliminated =
      !topTarget || topTarget === "skip" || tied || state.oneNightShieldedIds.includes(topTarget)
        ? []
        : [topTarget];
    const applied = applyEliminations(state, eliminated);
    const eliminatedWolves = applied.allDied.filter((id) => isWolfRole(state.roles[id]!));
    const wolvesExistInTown = state.playerOrder.some((id) => isWolfRole(state.roles[id]!));

    if (!wolvesExistInTown && applied.allDied.length === 0) {
      return finishWerewolf(applied.state, "villagers", "No Werewolves hid among you — Village wins!");
    }
    if (eliminatedWolves.length > 0) {
      return finishWerewolf(applied.state, "villagers", "A Werewolf was caught in the One Night vote!");
    }
    return finishWerewolf(
      applied.state,
      "werewolves",
      tied || !topTarget || topTarget === "skip"
        ? "Vote tied/skipped — Werewolves survive One Night!"
        : "Village voted out an innocent — Werewolves win!"
    );
  }

  // Classic day vote
  if (!topTarget || topTarget === "skip" || tied) {
    const nextRound = state.roundNumber + 1;
    return {
      ...state,
      phase: "night",
      roundNumber: nextRound,
      chronicle: [
        ...state.chronicle,
        {
          id: `log_${cryptoRandomId(6)}`,
          nightOrDay: state.roundNumber,
          text: `Day ${state.roundNumber}: Vote ${tied ? "tied" : "skipped"} — nobody was banished.`,
          tone: "info"
        }
      ],
      nightDoneIds: [],
      wolfVotes: {},
      dayVotes: {},
      readyToVoteIds: [],
      phaseDeadlineMs: Date.now() + state.config.nightSeconds * 1000
    };
  }

  const applied = applyEliminations(state, [topTarget]);
  const afterLog: WerewolfMasterState = {
    ...applied.state,
    chronicle: [
      ...applied.state.chronicle,
      {
        id: `log_${cryptoRandomId(6)}`,
        nightOrDay: state.roundNumber,
        text: `Day ${state.roundNumber}: Village banished ${applied.allDied.length} suspect.`,
        tone: "danger"
      }
    ]
  };
  const win = checkWinCondition(afterLog);
  if (win) return win;

  return {
    ...afterLog,
    phase: "night",
    roundNumber: state.roundNumber + 1,
    nightDoneIds: [],
    wolfVotes: {},
    dayVotes: {},
    readyToVoteIds: [],
    phaseDeadlineMs: Date.now() + state.config.nightSeconds * 1000
  };
}

export const werewolfModule: GameModule<
  WerewolfMasterState,
  WerewolfAction,
  WerewolfConfig,
  WerewolfPublicState
> = {
  id: "werewolf",
  minPlayers: 4,
  maxPlayers: 20,
  defaultConfig: defaultWerewolfConfig,

  init(players: Player[], config: WerewolfConfig): WerewolfMasterState {
    const order = shuffle(players.map((p) => p.id));
    const n = order.length;
    const wolfCount = Math.max(1, Math.min(4, Math.floor(n / 4)));

    const rolePool: WerewolfRole[] = [];
    for (let i = 0; i < wolfCount; i++) {
      rolePool.push(i === 0 && config.enabledRoles.alphaWolf ? "alpha_wolf" : "werewolf");
    }
    const optionalOrder: [boolean, WerewolfRole][] = [
      [config.enabledRoles.seer, "seer"],
      [config.enabledRoles.doctor, "doctor"],
      [config.enabledRoles.witch, "witch"],
      [config.enabledRoles.hunter, "hunter"],
      [config.enabledRoles.bodyguard, "bodyguard"],
      [config.enabledRoles.cupid, "cupid"]
    ];
    for (const [enabled, role] of optionalOrder) {
      if (enabled && rolePool.length < n) rolePool.push(role);
    }
    while (rolePool.length < n + (config.variant === "one_night" ? 3 : 0)) {
      rolePool.push("villager");
    }

    const shuffledRoles = shuffle(rolePool);
    const roles: Record<string, WerewolfRole> = {};
    for (let i = 0; i < n; i++) {
      roles[order[i]!] = shuffledRoles[i]!;
    }
    const centerRoles = config.variant === "one_night" ? shuffledRoles.slice(n, n + 3) : [];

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
      centerRoles,
      roleConfirmedIds: botConfirmedIds,
      nightDoneIds: [],
      wolfVotes: {},
      wolfChat: [],
      seerTargetId: null,
      seerCenterDone: false,
      doctorTargetId: null,
      lastDoctorTargetId: null,
      bodyguardTargetId: null,
      witchHealUsed: false,
      witchPoisonUsed: false,
      witchHealTonight: false,
      witchPoisonTargetId: null,
      witchSwapChoice: null,
      alphaScanUsed: false,
      alphaScanTargetId: null,
      cupidDone: false,
      lovers: null,
      hunterTargets: {},
      oneNightShieldedIds: [],
      privateNotes: {},
      chronicle: [],
      dayChat: [],
      ghostChat: [],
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

  validateAction(state: WerewolfMasterState, playerId: string, action: WerewolfAction): string | null {
    if (state.phase === "finished") return "Match is over.";
    const isAlive = state.aliveIds.includes(playerId);
    const role = state.roles[playerId];

    switch (action.type) {
      case "confirm_role":
        return state.phase === "role_reveal" && state.playerOrder.includes(playerId)
          ? null
          : "Not in role reveal phase.";
      case "night_wolf_kill":
        if (state.phase !== "night" || !isAlive || !role || !isWolfRole(role)) {
          return "Only living Werewolves can choose a victim at night.";
        }
        if (!state.aliveIds.includes(action.targetId) || isWolfRole(state.roles[action.targetId]!)) {
          return "Choose a living villager target.";
        }
        return null;
      case "night_alpha_scan":
        if (state.phase !== "night" || !isAlive || role !== "alpha_wolf" || state.alphaScanUsed) {
          return "Alpha Scan unavailable.";
        }
        return state.aliveIds.includes(action.targetId) ? null : "Invalid target.";
      case "night_wolf_center":
        return state.phase === "night" && state.config.variant === "one_night" && role && isWolfRole(role)
          ? null
          : "Center peek unavailable.";
      case "night_seer_player":
        if (state.phase !== "night" || !isAlive || role !== "seer") return "Only Seer can inspect.";
        if (!state.aliveIds.includes(action.targetId) || action.targetId === playerId) {
          return "Choose another player to inspect.";
        }
        return null;
      case "night_seer_center":
        return state.phase === "night" && state.config.variant === "one_night" && role === "seer"
          ? null
          : "Center inspection only available to Seer in One Night mode.";
      case "night_doctor_protect":
        if (state.phase !== "night" || !isAlive || role !== "doctor") return "Only Doctor can protect.";
        if (!state.aliveIds.includes(action.targetId)) return "Invalid target.";
        if (action.targetId === state.lastDoctorTargetId) {
          return "Cannot protect the exact same player two nights in a row.";
        }
        return null;
      case "night_bodyguard_protect":
        if (state.phase !== "night" || !isAlive || role !== "bodyguard") return "Only Bodyguard can guard.";
        return state.aliveIds.includes(action.targetId) ? null : "Invalid target.";
      case "night_witch_heal":
        return state.phase === "night" && isAlive && role === "witch" && !state.witchHealUsed
          ? null
          : "Heal potion unavailable.";
      case "night_witch_poison":
        if (state.phase !== "night" || !isAlive || role !== "witch" || state.witchPoisonUsed) {
          return "Poison potion unavailable.";
        }
        return state.aliveIds.includes(action.targetId) ? null : "Invalid target.";
      case "night_witch_swap":
        return state.phase === "night" &&
          state.config.variant === "one_night" &&
          role === "witch" &&
          state.playerOrder.includes(action.targetId)
          ? null
          : "Witch swap unavailable.";
      case "night_cupid_link":
        if (state.phase !== "night" || !isAlive || role !== "cupid" || state.cupidDone) {
          return "Cupid link unavailable.";
        }
        if (
          action.targets[0] === action.targets[1] ||
          !state.aliveIds.includes(action.targets[0]) ||
          !state.aliveIds.includes(action.targets[1])
        ) {
          return "Pick two distinct living players.";
        }
        return null;
      case "set_hunter_target":
        if (!isAlive || role !== "hunter") return "Only living Hunter can mark a target.";
        return state.aliveIds.includes(action.targetId) && action.targetId !== playerId
          ? null
          : "Pick another living player.";
      case "send_wolf_chat":
        if (state.phase !== "night" || !isAlive || !role || !isWolfRole(role)) {
          return "Wolf pack chat is only open to living wolves at night.";
        }
        return action.text.trim() ? null : "Empty message.";
      case "send_ghost_chat":
        if (state.phase === "role_reveal" || isAlive) {
          return "Ghost lounge is only for eliminated players and spectators.";
        }
        return action.text.trim() ? null : "Empty message.";
      case "skip_night":
        return state.phase === "night" && isAlive ? null : "Not in night phase.";
      case "start_discussion":
        return state.phase === "morning" ? null : "Not in morning phase.";
      case "send_day_chat":
        if ((state.phase !== "day_discussion" && state.phase !== "day_voting") || !isAlive) {
          return "Only living villagers can speak in day chat.";
        }
        return action.text.trim() ? null : "Empty message.";
      case "ready_to_vote":
      case "force_start_vote":
        return state.phase === "day_discussion" ? null : "Not in discussion phase.";
      case "cast_vote":
        if (state.phase !== "day_voting" || !isAlive) return "Voting is closed.";
        if (action.targetId !== "skip" && !state.aliveIds.includes(action.targetId)) {
          return "Invalid vote target.";
        }
        return action.targetId === playerId ? "Cannot vote for yourself." : null;
    }
  },

  applyAction(state: WerewolfMasterState, playerId: string, action: WerewolfAction): WerewolfMasterState {
    const markNightDone = (s: WerewolfMasterState): WerewolfMasterState => {
      const nextDone = s.nightDoneIds.includes(playerId)
        ? s.nightDoneIds
        : [...s.nightDoneIds, playerId];
      const updated = { ...s, nightDoneIds: nextDone };
      const requiredActors = updated.aliveIds.filter((id) => hasNightAction(updated, id));
      if (requiredActors.every((id) => nextDone.includes(id))) {
        return resolveNightPhase(updated);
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
      case "night_wolf_kill":
        return markNightDone({
          ...state,
          wolfVotes: { ...state.wolfVotes, [playerId]: action.targetId }
        });
      case "night_alpha_scan":
        return { ...state, alphaScanTargetId: action.targetId };
      case "night_wolf_center": {
        const seen = state.centerRoles[action.centerIndex] ?? "villager";
        return markNightDone({
          ...state,
          privateNotes: appendNote(
            state.privateNotes,
            playerId,
            `Lone Wolf Peek: Center card #${action.centerIndex + 1} is ${WEREWOLF_ROLE_META[seen].title}`
          )
        });
      }
      case "night_seer_player": {
        if (state.config.variant === "one_night") {
          const r = state.roles[action.targetId]!;
          return markNightDone({
            ...state,
            seerTargetId: action.targetId,
            privateNotes: appendNote(
              state.privateNotes,
              playerId,
              `Seer Vision: That player started as ${WEREWOLF_ROLE_META[r].title}`
            )
          });
        }
        return markNightDone({ ...state, seerTargetId: action.targetId });
      }
      case "night_seer_center": {
        const [i1, i2] = action.indices;
        const r1 = state.centerRoles[i1] ?? "villager";
        const r2 = state.centerRoles[i2] ?? "villager";
        return markNightDone({
          ...state,
          seerCenterDone: true,
          privateNotes: appendNote(
            state.privateNotes,
            playerId,
            `Seer Center Vision: #${i1 + 1} is ${WEREWOLF_ROLE_META[r1].title}, #${i2 + 1} is ${WEREWOLF_ROLE_META[r2].title}`
          )
        });
      }
      case "night_doctor_protect":
        return markNightDone({ ...state, doctorTargetId: action.targetId });
      case "night_bodyguard_protect":
        return markNightDone({ ...state, bodyguardTargetId: action.targetId });
      case "night_witch_heal":
        return markNightDone({ ...state, witchHealTonight: true });
      case "night_witch_poison":
        return markNightDone({ ...state, witchPoisonTargetId: action.targetId });
      case "night_witch_swap":
        return markNightDone({
          ...state,
          witchSwapChoice: { centerIndex: action.centerIndex, targetId: action.targetId }
        });
      case "night_cupid_link": {
        let nextNotes = appendNote(
          state.privateNotes,
          action.targets[0],
          "💘 Cupid linked your heart with a secret partner!"
        );
        nextNotes = appendNote(
          nextNotes,
          action.targets[1],
          "💘 Cupid linked your heart with a secret partner!"
        );
        return markNightDone({
          ...state,
          cupidDone: true,
          lovers: action.targets,
          privateNotes: nextNotes
        });
      }
      case "set_hunter_target":
        return {
          ...state,
          hunterTargets: { ...state.hunterTargets, [playerId]: action.targetId }
        };
      case "send_wolf_chat":
        return {
          ...state,
          wolfChat: [
            ...state.wolfChat.slice(-29),
            {
              id: `wc_${cryptoRandomId(6)}`,
              playerId,
              text: action.text.trim().slice(0, 140),
              timestamp: Date.now()
            }
          ]
        };
      case "send_ghost_chat":
        return {
          ...state,
          ghostChat: [
            ...state.ghostChat.slice(-39),
            {
              id: `gc_${cryptoRandomId(6)}`,
              playerId,
              text: action.text.trim().slice(0, 140),
              timestamp: Date.now()
            }
          ]
        };
      case "skip_night":
        return markNightDone(state);
      case "start_discussion":
        return {
          ...state,
          phase: "day_discussion",
          readyToVoteIds: [],
          dayVotes: {},
          phaseDeadlineMs: Date.now() + state.config.dayDiscussionSeconds * 1000
        };
      case "send_day_chat":
        return {
          ...state,
          dayChat: [
            ...state.dayChat.slice(-49),
            {
              id: `dc_${cryptoRandomId(6)}`,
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
            phase: "day_voting",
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
          phase: "day_voting",
          dayVotes: {},
          phaseDeadlineMs: Date.now() + 45_000
        };
      case "cast_vote": {
        const nextVotes = { ...state.dayVotes, [playerId]: action.targetId };
        const nextState = { ...state, dayVotes: nextVotes };
        if (state.aliveIds.every((id) => Boolean(nextVotes[id]))) {
          return resolveDayVote(nextState);
        }
        return nextState;
      }
    }
  },

  onTimeout(state: WerewolfMasterState): WerewolfMasterState {
    if (state.phase === "role_reveal") {
      return {
        ...state,
        phase: "night",
        phaseDeadlineMs: Date.now() + state.config.nightSeconds * 1000
      };
    }
    if (state.phase === "night") {
      return resolveNightPhase(state);
    }
    if (state.phase === "morning") {
      return {
        ...state,
        phase: "day_discussion",
        phaseDeadlineMs: Date.now() + state.config.dayDiscussionSeconds * 1000
      };
    }
    if (state.phase === "day_discussion") {
      return {
        ...state,
        phase: "day_voting",
        dayVotes: {},
        phaseDeadlineMs: Date.now() + 45_000
      };
    }
    if (state.phase === "day_voting") {
      const filled = { ...state.dayVotes };
      for (const id of state.aliveIds) {
        if (!filled[id]) filled[id] = "skip";
      }
      return resolveDayVote({ ...state, dayVotes: filled });
    }
    return state;
  },

  sanitizeForPlayer(state: WerewolfMasterState, viewerId: string): WerewolfPublicState {
    const isFinished = state.phase === "finished";
    const rawRole = state.roles[viewerId];
    const myRole: WerewolfPublicState["myRole"] = rawRole ?? "spectator";
    const viewerIsWolf = Boolean(rawRole && isWolfRole(rawRole));
    const viewerIsLover = Boolean(state.lovers && state.lovers.includes(viewerId));

    const knownWolfIds = isFinished || viewerIsWolf
      ? state.playerOrder.filter((id) => isWolfRole(state.roles[id]!))
      : [];

    return {
      config: state.config,
      phase: state.phase,
      roundNumber: state.roundNumber,
      playerOrder: state.playerOrder,
      aliveIds: state.aliveIds,
      eliminatedIds: state.eliminatedIds,
      myRole,
      knownWolfIds,
      lovers: isFinished || viewerIsLover ? state.lovers : null,
      roleConfirmedIds: state.roleConfirmedIds,
      nightDoneIds: state.nightDoneIds,
      hasActedTonight: state.nightDoneIds.includes(viewerId),
      lastDoctorTargetId: rawRole === "doctor" ? state.lastDoctorTargetId : null,
      witchHealUsed: state.witchHealUsed,
      witchPoisonUsed: state.witchPoisonUsed,
      alphaScanUsed: state.alphaScanUsed,
      cupidDone: state.cupidDone,
      myHunterTargetId: rawRole === "hunter" ? (state.hunterTargets[viewerId] ?? null) : null,
      myPrivateNotes: state.privateNotes[viewerId] ?? [],
      wolfChat: isFinished || viewerIsWolf ? state.wolfChat : [],
      chronicle: state.chronicle,
      dayChat: state.dayChat,
      ghostChat: isFinished || !state.aliveIds.includes(viewerId) ? state.ghostChat : [],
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

  getActiveTurnPlayerIds(state: WerewolfMasterState): string[] {
    if (state.phase === "role_reveal") {
      return state.aliveIds.filter((id) => !state.roleConfirmedIds.includes(id));
    }
    if (state.phase === "night") {
      return state.aliveIds.filter(
        (id) => hasNightAction(state, id) && !state.nightDoneIds.includes(id)
      );
    }
    if (state.phase === "day_discussion") {
      return state.aliveIds.filter((id) => !state.readyToVoteIds.includes(id));
    }
    if (state.phase === "day_voting") {
      return state.aliveIds.filter((id) => !state.dayVotes[id]);
    }
    return [];
  },

  getDeadlineMs(state: WerewolfMasterState): number | null {
    return state.phase === "finished" ? null : state.phaseDeadlineMs;
  },

  getBotDelayMs(state: WerewolfMasterState): number {
    if (state.phase === "night") return 1800;
    if (state.phase === "day_voting") return 1700;
    return 1850;
  },

  getBotAction(state: WerewolfMasterState, botId: string): WerewolfAction | null {
    if (state.phase === "role_reveal" && !state.roleConfirmedIds.includes(botId)) {
      return { type: "confirm_role" };
    }
    if (state.phase === "night" && !state.nightDoneIds.includes(botId) && state.aliveIds.includes(botId)) {
      const role = state.roles[botId];
      const others = state.aliveIds.filter((id) => id !== botId);
      if (!role) return { type: "skip_night" };
      if (isWolfRole(role)) {
        if (state.config.variant === "one_night") {
          return { type: "night_wolf_center", centerIndex: 0 };
        }
        const prey = others.filter((id) => !isWolfRole(state.roles[id]!));
        if (prey.length > 0) return { type: "night_wolf_kill", targetId: pickRandom(prey) };
      }
      if (role === "seer" && others.length > 0) {
        return { type: "night_seer_player", targetId: pickRandom(others) };
      }
      if (role === "doctor") {
        const pool = state.aliveIds.filter((id) => id !== state.lastDoctorTargetId);
        return { type: "night_doctor_protect", targetId: pickRandom(pool.length ? pool : state.aliveIds) };
      }
      if (role === "bodyguard" && others.length > 0) {
        return { type: "night_bodyguard_protect", targetId: pickRandom(others) };
      }
      if (role === "cupid" && !state.cupidDone && state.aliveIds.length >= 2) {
        const picks = shuffle(state.aliveIds).slice(0, 2);
        return { type: "night_cupid_link", targets: [picks[0]!, picks[1]!] };
      }
      if (role === "witch" && state.config.variant === "one_night" && others.length > 0) {
        return { type: "night_witch_swap", centerIndex: 1, targetId: pickRandom(others) };
      }
      return { type: "skip_night" };
    }
    if (state.phase === "day_discussion" && !state.readyToVoteIds.includes(botId)) {
      return { type: "ready_to_vote" };
    }
    if (state.phase === "day_voting" && !state.dayVotes[botId] && state.aliveIds.includes(botId)) {
      const botIsWolf = isWolfRole(state.roles[botId]!);
      const candidates = state.aliveIds.filter((id) => {
        if (id === botId) return false;
        if (botIsWolf && isWolfRole(state.roles[id]!)) return false;
        return true;
      });
      if (candidates.length === 0) return { type: "cast_vote", targetId: "skip" };
      const wolvesAlive = candidates.filter((id) => isWolfRole(state.roles[id]!));
      const targetId =
        !botIsWolf && wolvesAlive.length > 0 && cryptoRandomInt(10) < 5
          ? pickRandom(wolvesAlive)
          : pickRandom(candidates);
      return { type: "cast_vote", targetId };
    }
    return null;
  },

  isMatchOver(state: WerewolfMasterState): boolean {
    return state.phase === "finished";
  },

  getMatchWinners(state: WerewolfMasterState): string[] {
    return state.winnerIds;
  }
};
