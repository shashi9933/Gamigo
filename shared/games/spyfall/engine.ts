import type { GameModule, Player } from "../../engine";
import { cryptoRandomId, cryptoRandomInt } from "../../random";
import {
  getSpyfallLocationsForPack,
  SPYFALL_BOT_QUESTIONS,
  SPYFALL_BOT_SPY_ANSWERS,
  SPYFALL_LOCATIONS,
  SPYFALL_QUESTION_SUGGESTIONS
} from "./locations";
import type {
  SpyfallAction,
  SpyfallConfig,
  SpyfallMasterState,
  SpyfallPublicState
} from "./types";

export const defaultSpyfallConfig: SpyfallConfig = {
  spyCount: 1,
  durationMinutes: 5,
  locationHints: true,
  finalSpyGuess: true,
  pack: "all",
  customLocations: []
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

function finishSpyfall(
  state: SpyfallMasterState,
  winningTeam: "agents" | "spies",
  endReason: string
): SpyfallMasterState {
  const spySet = new Set(state.spyIds);
  const winnerIds = state.playerOrder.filter((id) =>
    winningTeam === "spies" ? spySet.has(id) : !spySet.has(id)
  );
  const nextScores = { ...state.scores };
  for (const id of state.playerOrder) {
    const won = winnerIds.includes(id);
    nextScores[id] = (nextScores[id] ?? 0) + (won ? 100 : 20);
  }
  return {
    ...state,
    phase: "finished",
    roundEndsAt: null,
    remainingRoundMs: 0,
    winningTeam,
    winnerIds,
    endReason,
    scores: nextScores
  };
}

function resolveAccusation(state: SpyfallMasterState): SpyfallMasterState {
  const accusedId = state.accusedId;
  if (!accusedId) return { ...state, phase: "questioning" };

  const eligibleVoters = state.playerOrder.filter((id) => id !== accusedId);
  const guiltyCount = eligibleVoters.filter((id) => state.accusationVotes[id] === true).length;
  const required = Math.max(1, Math.ceil(eligibleVoters.length / 2));

  if (guiltyCount < required) {
    // Failed accusation — resume round clock
    const now = Date.now();
    return {
      ...state,
      phase: "questioning",
      accuserId: null,
      accusedId: null,
      accusationVotes: {},
      roundEndsAt: now + Math.max(15_000, state.remainingRoundMs)
    };
  }

  // Majority indicted accusedId!
  const isSpy = state.spyIds.includes(accusedId);
  if (!isSpy) {
    return finishSpyfall(
      state,
      "spies",
      "The town indicted an innocent Agent — the Spy wins!"
    );
  }

  const nextEliminatedSpies = state.eliminatedSpyIds.includes(accusedId)
    ? state.eliminatedSpyIds
    : [...state.eliminatedSpyIds, accusedId];
  const remainingSpies = state.spyIds.filter((id) => !nextEliminatedSpies.includes(id));

  if (remainingSpies.length === 0) {
    if (state.config.finalSpyGuess) {
      return {
        ...state,
        phase: "spy_final_guess",
        caughtSpyId: accusedId,
        eliminatedSpyIds: nextEliminatedSpies,
        accuserId: null,
        accusedId: null,
        accusationVotes: {},
        roundEndsAt: Date.now() + 25_000,
        endReason: "Spy caught! One last chance to guess the location..."
      };
    }
    return finishSpyfall(
      { ...state, caughtSpyId: accusedId, eliminatedSpyIds: nextEliminatedSpies },
      "agents",
      "Every Spy was uncovered! Team Location wins!"
    );
  }

  // Multi-spy match continues for the remaining spy
  const now = Date.now();
  return {
    ...state,
    phase: "questioning",
    caughtSpyId: accusedId,
    eliminatedSpyIds: nextEliminatedSpies,
    accuserId: null,
    accusedId: null,
    accusationVotes: {},
    roundEndsAt: now + Math.max(20_000, state.remainingRoundMs),
    endReason: "One Spy caught! Another Spy is still hidden."
  };
}

export const spyfallModule: GameModule<
  SpyfallMasterState,
  SpyfallAction,
  SpyfallConfig,
  SpyfallPublicState
> = {
  id: "spyfall",
  minPlayers: 3,
  maxPlayers: 8,
  defaultConfig: defaultSpyfallConfig,

  init(players: Player[], config: SpyfallConfig): SpyfallMasterState {
    const order = shuffle(players.map((p) => p.id));
    const maxAllowedSpies = order.length >= 5 ? 2 : 1;
    const spyCount = Math.max(1, Math.min(config.spyCount, maxAllowedSpies)) as 1 | 2;
    const spyIds = shuffle(order).slice(0, spyCount);

    const packLocations = getSpyfallLocationsForPack(config.pack);
    const cleanedCustomLocs = (config.customLocations ?? [])
      .map((name) => name.trim().slice(0, 32))
      .filter((name) => name.length >= 2)
      .slice(0, 16);
    const customDefs = cleanedCustomLocs.map((name, idx) => ({
      id: `custom_${idx}`,
      name,
      pack: "city" as const,
      emoji: "📍",
      accentHex: "#22D3EE",
      roles: ["Insider", "Host", "Regular", "Visitor", "Staff", "Security", "Manager", "Guest"],
      botAnswers: ["Lots of familiar faces here.", "You'd recognize it right away!", "Definitely a memorable spot.", "People always talk about this place."]
    }));
    const customLocationNames: Record<string, string> = {};
    for (const c of customDefs) customLocationNames[c.id] = c.name;

    const excludeSet = new Set(
      ((config as { _exclude?: string[] })?._exclude ?? []).map((x) => x.toLowerCase())
    );
    const allLocations = customDefs.length > 0 ? [...customDefs, ...packLocations.slice(0, Math.max(4, 12 - customDefs.length))] : packLocations;
    const freshCustom = customDefs.filter((l) => !excludeSet.has(l.id.toLowerCase()));
    const freshAll = allLocations.filter((l) => !excludeSet.has(l.id.toLowerCase()));
    const chosenLocation =
      customDefs.length > 0 && cryptoRandomInt(2) === 0
        ? pickRandom(freshCustom.length > 0 ? freshCustom : customDefs)
        : pickRandom(freshAll.length > 0 ? freshAll : allLocations);
    const rolesPool = shuffle(chosenLocation.roles);

    const locationRoles: Record<string, string> = {};
    let roleIdx = 0;
    for (const id of order) {
      if (!spyIds.includes(id)) {
        locationRoles[id] = config.locationHints
          ? rolesPool[roleIdx % rolesPool.length]!
          : "Insider";
        roleIdx++;
      }
    }

    const botConfirmedIds = players.filter((p) => p.isBot).map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const id of order) scores[id] = 0;

    const totalMs = config.durationMinutes * 60_000;
    const allReady = botConfirmedIds.length === order.length;

    return {
      config: { ...config, spyCount },
      phase: allReady ? "questioning" : "role_reveal",
      playerOrder: order,
      spyIds,
      locationRoles,
      secretLocationId: chosenLocation.id,
      availableLocationIds: allLocations.map((l) => l.id),
      customLocationNames,
      roleConfirmedIds: botConfirmedIds,
      currentQuestionerId: order[0]!,
      lastQuestionerId: null,
      pendingTargetId: null,
      qaHistory: [],
      accuserId: null,
      accusedId: null,
      accusationVotes: {},
      caughtSpyId: null,
      eliminatedSpyIds: [],
      guessedLocationId: null,
      roundEndsAt: allReady ? Date.now() + totalMs : null,
      remainingRoundMs: totalMs,
      winningTeam: null,
      winnerIds: [],
      endReason: null,
      scores
    };
  },

  validateAction(state: SpyfallMasterState, playerId: string, action: SpyfallAction): string | null {
    if (state.phase === "finished") return "Match is already finished.";
    if (!state.playerOrder.includes(playerId)) return "Spectators cannot play.";

    switch (action.type) {
      case "confirm_role": {
        if (state.phase !== "role_reveal") return "Not in role reveal phase.";
        return null;
      }
      case "ask_question": {
        if (state.phase !== "questioning") return "Not in questioning phase.";
        if (state.pendingTargetId) return "Waiting for an answer to the current question.";
        if (state.currentQuestionerId !== playerId) return "It's another player's turn to ask.";
        if (action.targetId === playerId || !state.playerOrder.includes(action.targetId)) {
          return "Choose another player to question.";
        }
        if (
          state.playerOrder.length >= 3 &&
          action.targetId === state.lastQuestionerId
        ) {
          return "Cannot immediately ask the player who just questioned you.";
        }
        if (!action.spokenOnVoice && !action.question.trim()) {
          return "Type a question or pick a suggestion.";
        }
        if (action.question.trim().length > 140) return "Keep questions under 140 characters.";
        return null;
      }
      case "answer_question": {
        if (state.phase !== "questioning") return "Not in questioning phase.";
        if (state.pendingTargetId !== playerId) return "You are not answering right now.";
        if (!action.spokenOnVoice && !action.answer.trim()) {
          return "Enter an answer or mark it spoken on voice.";
        }
        if (action.answer.trim().length > 140) return "Keep answers under 140 characters.";
        return null;
      }
      case "start_accusation": {
        if (state.phase !== "questioning") return "Can only accuse during questioning.";
        if (state.eliminatedSpyIds.includes(playerId)) return "Caught spies cannot accuse.";
        if (
          action.suspectId === playerId ||
          !state.playerOrder.includes(action.suspectId) ||
          state.eliminatedSpyIds.includes(action.suspectId)
        ) {
          return "Choose another active player to accuse.";
        }
        return null;
      }
      case "vote_accusation": {
        if (state.phase !== "accusation_vote") return "No accusation vote in progress.";
        if (playerId === state.accusedId) return "The accused player cannot vote.";
        return null;
      }
      case "spy_reveal_guess": {
        if (state.phase !== "questioning") return "Can only reveal & guess during questioning.";
        if (!state.spyIds.includes(playerId) || state.eliminatedSpyIds.includes(playerId)) {
          return "Only an active Spy can reveal and guess the location.";
        }
        if (!state.availableLocationIds.includes(action.locationId)) {
          return "Invalid location choice.";
        }
        return null;
      }
      case "submit_final_guess": {
        if (state.phase !== "spy_final_guess") return "Not in final spy guess phase.";
        if (state.caughtSpyId !== playerId) {
          return "Only the caught Spy can make the final location guess.";
        }
        if (!state.availableLocationIds.includes(action.locationId)) {
          return "Invalid location choice.";
        }
        return null;
      }
    }
  },

  applyAction(state: SpyfallMasterState, playerId: string, action: SpyfallAction): SpyfallMasterState {
    const now = Date.now();
    if (
      state.phase === "questioning" &&
      state.roundEndsAt !== null &&
      now >= state.roundEndsAt &&
      action.type !== "spy_reveal_guess"
    ) {
      return finishSpyfall(state, "spies", "Time expired — the Spy stayed hidden and wins!");
    }

    switch (action.type) {
      case "confirm_role": {
        if (state.roleConfirmedIds.includes(playerId)) return state;
        const nextConfirmed = [...state.roleConfirmedIds, playerId];
        const allReady = state.playerOrder.every((id) => nextConfirmed.includes(id));
        return {
          ...state,
          roleConfirmedIds: nextConfirmed,
          phase: allReady ? "questioning" : state.phase,
          roundEndsAt: allReady ? now + state.remainingRoundMs : state.roundEndsAt
        };
      }
      case "ask_question": {
        const entry = {
          id: `qa_${cryptoRandomId(6)}`,
          questionerId: playerId,
          targetId: action.targetId,
          question: action.spokenOnVoice
            ? "🎙️ Asked a question on Voice"
            : action.question.trim().slice(0, 140),
          answer: null,
          ...(action.spokenOnVoice ? { spokenOnVoice: true } : {}),
          askedAt: now,
          answeredAt: null
        };
        return {
          ...state,
          pendingTargetId: action.targetId,
          qaHistory: [...state.qaHistory.slice(-39), entry]
        };
      }
      case "answer_question": {
        const lastIdx = state.qaHistory.length - 1;
        const updatedHistory = state.qaHistory.map((item, i) =>
          i === lastIdx
            ? {
                ...item,
                answer: action.spokenOnVoice
                  ? "🎙️ Answered on Voice"
                  : action.answer.trim().slice(0, 140),
                answeredAt: now
              }
            : item
        );
        return {
          ...state,
          lastQuestionerId: state.currentQuestionerId,
          currentQuestionerId: playerId,
          pendingTargetId: null,
          qaHistory: updatedHistory
        };
      }
      case "start_accusation": {
        const remMs =
          state.roundEndsAt !== null
            ? Math.max(10_000, state.roundEndsAt - now)
            : state.remainingRoundMs;
        return {
          ...state,
          phase: "accusation_vote",
          accuserId: playerId,
          accusedId: action.suspectId,
          accusationVotes: { [playerId]: true },
          remainingRoundMs: remMs,
          roundEndsAt: now + 25_000
        };
      }
      case "vote_accusation": {
        const nextVotes = { ...state.accusationVotes, [playerId]: action.guilty };
        const nextState = { ...state, accusationVotes: nextVotes };
        const eligible = state.playerOrder.filter((id) => id !== state.accusedId);
        if (eligible.every((id) => nextVotes[id] !== undefined)) {
          return resolveAccusation(nextState);
        }
        return nextState;
      }
      case "spy_reveal_guess":
      case "submit_final_guess": {
        const correct = action.locationId === state.secretLocationId;
        const locName =
          state.customLocationNames[state.secretLocationId] ??
          SPYFALL_LOCATIONS.find((l) => l.id === state.secretLocationId)?.name ??
          state.secretLocationId;
        const guessedName =
          state.customLocationNames[action.locationId] ??
          SPYFALL_LOCATIONS.find((l) => l.id === action.locationId)?.name ??
          action.locationId;
        return finishSpyfall(
          { ...state, guessedLocationId: action.locationId },
          correct ? "spies" : "agents",
          correct
            ? `The Spy correctly identified "${locName}" and wins!`
            : `Spy guessed "${guessedName}", but it was "${locName}". Agents win!`
        );
      }
    }
  },

  onTimeout(state: SpyfallMasterState): SpyfallMasterState {
    const now = Date.now();
    if (state.phase === "role_reveal") {
      return {
        ...state,
        phase: "questioning",
        roundEndsAt: now + state.remainingRoundMs
      };
    }
    if (state.phase === "questioning") {
      if (state.roundEndsAt !== null && now >= state.roundEndsAt) {
        return finishSpyfall(state, "spies", "Time ran out — the Spy escaped!");
      }
      if (state.pendingTargetId) {
        // Auto-pass stalled answer so Q&A continues smoothly
        const target = state.pendingTargetId;
        return spyfallModule.applyAction(state, target, {
          type: "answer_question",
          answer: "No comment!"
        });
      }
      const others = state.playerOrder.filter(
        (id) =>
          id !== state.currentQuestionerId &&
          (state.playerOrder.length < 3 || id !== state.lastQuestionerId)
      );
      if (others.length > 0) {
        return spyfallModule.applyAction(state, state.currentQuestionerId, {
          type: "ask_question",
          targetId: pickRandom(others),
          question: pickRandom(SPYFALL_BOT_QUESTIONS)
        });
      }
      return state;
    }
    if (state.phase === "accusation_vote") {
      const filled = { ...state.accusationVotes };
      for (const id of state.playerOrder) {
        if (id !== state.accusedId && filled[id] === undefined) {
          filled[id] = false;
        }
      }
      return resolveAccusation({ ...state, accusationVotes: filled });
    }
    if (state.phase === "spy_final_guess") {
      const locName =
        state.customLocationNames[state.secretLocationId] ??
        SPYFALL_LOCATIONS.find((l) => l.id === state.secretLocationId)?.name ??
        state.secretLocationId;
      return finishSpyfall(
        state,
        "agents",
        `Spy ran out of time! Location was "${locName}". Agents win!`
      );
    }
    return state;
  },

  sanitizeForPlayer(state: SpyfallMasterState, viewerId: string): SpyfallPublicState {
    const isFinished = state.phase === "finished";
    const isSpy = state.spyIds.includes(viewerId);
    const isAgent = state.playerOrder.includes(viewerId) && !isSpy;
    const myRole: SpyfallPublicState["myRole"] = !state.playerOrder.includes(viewerId)
      ? "spectator"
      : isSpy
        ? "spy"
        : "agent";

    const locDef = SPYFALL_LOCATIONS.find((l) => l.id === state.secretLocationId);
    const resolvedLocName =
      state.customLocationNames[state.secretLocationId] ?? locDef?.name ?? state.secretLocationId;
    const showLocation = isFinished || isAgent;

    const knownSpyIds = isFinished
      ? state.spyIds
      : isSpy
        ? state.spyIds
        : state.eliminatedSpyIds;

    const showSuggestions =
      state.phase === "questioning" &&
      !state.pendingTargetId &&
      state.currentQuestionerId === viewerId;

    return {
      config: state.config,
      phase: state.phase,
      playerOrder: state.playerOrder,
      myRole,
      secretLocationId: showLocation ? state.secretLocationId : null,
      secretLocationName: showLocation ? resolvedLocName : null,
      myLocationRole: isAgent || isFinished ? (state.locationRoles[viewerId] ?? null) : null,
      knownSpyIds,
      eliminatedSpyIds: state.eliminatedSpyIds,
      availableLocationIds: state.availableLocationIds,
      customLocationNames: state.customLocationNames,
      roleConfirmedIds: state.roleConfirmedIds,
      currentQuestionerId: state.currentQuestionerId,
      pendingTargetId: state.pendingTargetId,
      qaHistory: state.qaHistory,
      questionSuggestions: showSuggestions ? SPYFALL_QUESTION_SUGGESTIONS.slice(0, 4) : [],
      accuserId: state.accuserId,
      accusedId: state.accusedId,
      accusationVotedIds: Object.keys(state.accusationVotes),
      myAccusationVote:
        state.accusationVotes[viewerId] !== undefined
          ? state.accusationVotes[viewerId]!
          : null,
      caughtSpyId: state.caughtSpyId,
      guessedLocationId: state.guessedLocationId,
      roundEndsAt: state.roundEndsAt,
      remainingRoundMs:
        state.roundEndsAt !== null
          ? Math.max(0, state.roundEndsAt - Date.now())
          : state.remainingRoundMs,
      winningTeam: state.winningTeam,
      winnerIds: state.winnerIds,
      endReason: state.endReason,
      scores: state.scores
    };
  },

  getActiveTurnPlayerIds(state: SpyfallMasterState): string[] {
    if (state.phase === "role_reveal") {
      return state.playerOrder.filter((id) => !state.roleConfirmedIds.includes(id));
    }
    if (state.phase === "questioning") {
      return state.pendingTargetId ? [state.pendingTargetId] : [state.currentQuestionerId];
    }
    if (state.phase === "accusation_vote") {
      return state.playerOrder.filter(
        (id) => id !== state.accusedId && state.accusationVotes[id] === undefined
      );
    }
    if (state.phase === "spy_final_guess" && state.caughtSpyId) {
      return [state.caughtSpyId];
    }
    return [];
  },

  getDeadlineMs(state: SpyfallMasterState): number | null {
    if (state.phase === "role_reveal") return Date.now() + 18_000;
    return state.roundEndsAt;
  },

  getBotDelayMs(state: SpyfallMasterState): number {
    if (state.phase === "accusation_vote") return 1750;
    if (state.phase === "questioning") return 1900;
    return 1800;
  },

  getBotAction(state: SpyfallMasterState, botId: string): SpyfallAction | null {
    if (state.phase === "role_reveal" && !state.roleConfirmedIds.includes(botId)) {
      return { type: "confirm_role" };
    }
    if (state.phase === "questioning") {
      if (state.pendingTargetId === botId) {
        const isSpy = state.spyIds.includes(botId);
        const locDef = SPYFALL_LOCATIONS.find((l) => l.id === state.secretLocationId);
        const answer = isSpy
          ? pickRandom(SPYFALL_BOT_SPY_ANSWERS)
          : pickRandom(locDef?.botAnswers ?? SPYFALL_BOT_SPY_ANSWERS);
        return { type: "answer_question", answer };
      }
      if (!state.pendingTargetId && state.currentQuestionerId === botId) {
        // After 5+ Q&A turns, an agent bot may occasionally call a vote on a suspect (or spy on low time guesses)
        if (
          state.spyIds.includes(botId) &&
          state.qaHistory.length >= 6 &&
          state.roundEndsAt !== null &&
          state.roundEndsAt - Date.now() < 25_000
        ) {
          return {
            type: "spy_reveal_guess",
            locationId: pickRandom(state.availableLocationIds)
          };
        }
        const validTargets = state.playerOrder.filter(
          (id) =>
            id !== botId &&
            (state.playerOrder.length < 3 || id !== state.lastQuestionerId)
        );
        const targetId = pickRandom(validTargets.length > 0 ? validTargets : state.playerOrder.filter((id) => id !== botId));
        return {
          type: "ask_question",
          targetId,
          question: pickRandom(SPYFALL_BOT_QUESTIONS)
        };
      }
    }
    if (
      state.phase === "accusation_vote" &&
      botId !== state.accusedId &&
      state.accusationVotes[botId] === undefined
    ) {
      const accusedIsSpy = Boolean(state.accusedId && state.spyIds.includes(state.accusedId));
      const botIsSpy = state.spyIds.includes(botId);
      const guilty = botIsSpy ? !accusedIsSpy : accusedIsSpy || cryptoRandomInt(4) === 0;
      return { type: "vote_accusation", guilty };
    }
    if (state.phase === "spy_final_guess" && state.caughtSpyId === botId) {
      const guessId =
        cryptoRandomInt(4) === 0
          ? state.secretLocationId
          : pickRandom(state.availableLocationIds);
      return { type: "submit_final_guess", locationId: guessId };
    }
    return null;
  },

  isMatchOver(state: SpyfallMasterState): boolean {
    return state.phase === "finished";
  },

  getMatchWinners(state: SpyfallMasterState): string[] {
    return state.winnerIds;
  }
};
