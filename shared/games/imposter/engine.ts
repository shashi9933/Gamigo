import type { GameModule, Player } from "../../engine";
import { cryptoRandomId, cryptoRandomInt } from "../../random";
import type {
  ImposterAction,
  ImposterConfig,
  ImposterMasterState,
  ImposterPublicState
} from "./types";
import {
  IMPOSTER_BOT_BLUFF_CLUES,
  IMPOSTER_CATEGORY_LABELS,
  IMPOSTER_IMAGE_BANK,
  IMPOSTER_QUESTION_BANK,
  IMPOSTER_WORD_BANK
} from "./words";

export const defaultImposterConfig: ImposterConfig = {
  imposterCount: 1,
  category: "all",
  clueRounds: 1,
  discussionSeconds: 60,
  votingMode: "public",
  finalGuessEnabled: true,
  difficulty: "easy",
  variant: "hint",
  customWords: []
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

function getCurrentCluePlayerId(state: ImposterMasterState): string | null {
  if (state.phase !== "clues") return null;
  const activeOrder = state.playerOrder.filter((id) => state.aliveIds.includes(id));
  return activeOrder[state.turnInRoundIndex] ?? null;
}

function finishMatch(
  state: ImposterMasterState,
  winningTeam: "crew" | "imposters",
  endReason: string
): ImposterMasterState {
  const imposterSet = new Set(state.imposterIds);
  const winnerIds = state.playerOrder.filter((id) =>
    winningTeam === "imposters" ? imposterSet.has(id) : !imposterSet.has(id)
  );
  const nextScores = { ...state.scores };
  for (const id of state.playerOrder) {
    const won = winnerIds.includes(id);
    nextScores[id] = (nextScores[id] ?? 0) + (won ? 100 : 20);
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

function resolveVotingOutcome(state: ImposterMasterState): ImposterMasterState {
  const tally = new Map<string, number>();
  for (const target of Object.values(state.votes)) {
    tally.set(target, (tally.get(target) ?? 0) + 1);
  }

  let topTarget: string | null = null;
  let topCount = 0;
  let tied = false;

  for (const [target, count] of tally.entries()) {
    if (count > topCount) {
      topTarget = target;
      topCount = count;
      tied = false;
    } else if (count === topCount && count > 0) {
      tied = true;
    }
  }

  if (!topTarget || topTarget === "skip" || tied) {
    return finishMatch(
      state,
      "imposters",
      tied ? "Vote ended in a tie — the Imposter escaped!" : "Town skipped the vote — the Imposter escaped!"
    );
  }

  const imposterSet = new Set(state.imposterIds);
  const nextAlive = state.aliveIds.filter((id) => id !== topTarget);
  const nextEliminated = [...state.eliminatedIds, topTarget];
  const remainingImposters = nextAlive.filter((id) => imposterSet.has(id));
  const remainingCrew = nextAlive.filter((id) => !imposterSet.has(id));

  if (imposterSet.has(topTarget)) {
    if (remainingImposters.length === 0) {
      if (state.config.finalGuessEnabled && state.config.variant !== "question") {
        return {
          ...state,
          phase: "final_guess",
          aliveIds: nextAlive,
          eliminatedIds: nextEliminated,
          caughtImposterId: topTarget,
          endReason: "Imposter caught! Waiting for their final word guess..."
        };
      }
      return finishMatch(
        {
          ...state,
          aliveIds: nextAlive,
          eliminatedIds: nextEliminated,
          caughtImposterId: topTarget
        },
        "crew",
        "Crewmates caught every Imposter!"
      );
    }

    if (remainingImposters.length >= remainingCrew.length) {
      return finishMatch(
        {
          ...state,
          aliveIds: nextAlive,
          eliminatedIds: nextEliminated,
          caughtImposterId: topTarget
        },
        "imposters",
        "One Imposter was caught, but the remaining Imposters control the room!"
      );
    }

    // Multi-imposter match continues for remaining suspects
    return {
      ...state,
      phase: "discussion",
      aliveIds: nextAlive,
      eliminatedIds: nextEliminated,
      caughtImposterId: topTarget,
      votes: {},
      readyToVoteIds: [],
      endReason: "One Imposter caught! Keep hunting — another Imposter is still hidden."
    };
  }

  // Innocent player voted out
  if (remainingImposters.length >= remainingCrew.length || state.imposterIds.length === 1) {
    return finishMatch(
      {
        ...state,
        aliveIds: nextAlive,
        eliminatedIds: nextEliminated
      },
      "imposters",
      "An innocent Crewmate was voted out — the Imposter wins!"
    );
  }

  return {
    ...state,
    phase: "discussion",
    aliveIds: nextAlive,
    eliminatedIds: nextEliminated,
    votes: {},
    readyToVoteIds: [],
    endReason: "Innocent voted out! Discuss carefully before the next vote."
  };
}

function advanceClueTurn(state: ImposterMasterState): ImposterMasterState {
  const activeOrder = state.playerOrder.filter((id) => state.aliveIds.includes(id));
  const nextIdx = state.turnInRoundIndex + 1;
  if (nextIdx < activeOrder.length) {
    return {
      ...state,
      turnInRoundIndex: nextIdx
    };
  }
  if (state.clueRound < state.config.clueRounds) {
    return {
      ...state,
      clueRound: state.clueRound + 1,
      turnInRoundIndex: 0
    };
  }
  return {
    ...state,
    phase: "discussion",
    readyToVoteIds: [],
    endReason: null,
    phaseDeadlineMs: Date.now() + state.config.discussionSeconds * 1000
  };
}

export const imposterModule: GameModule<
  ImposterMasterState,
  ImposterAction,
  ImposterConfig,
  ImposterPublicState
> = {
  id: "imposter",
  minPlayers: 3,
  maxPlayers: 12,
  defaultConfig: defaultImposterConfig,

  init(players: Player[], config: ImposterConfig): ImposterMasterState {
    const order = shuffle(players.map((p) => p.id));
    const maxAllowedImposters = Math.max(1, Math.min(3, Math.floor((order.length - 1) / 2)));
    const imposterCount = Math.max(1, Math.min(config.imposterCount, maxAllowedImposters));
    const imposterIds = shuffle(order).slice(0, imposterCount);

    const rawExclude = ((config as { _exclude?: string[] })?._exclude ?? []).map((x) =>
      x.toUpperCase()
    );
    const excludeSet = new Set(rawExclude);

    let categoryLabel = "General";
    let secretWord = "PIZZA";
    let crewQuestion = "";
    let imposterQuestion = "";
    let secretImageId: string | null = null;
    let secretImageUrl: string | null = null;
    let botClueHints: string[] = [];

    if (config.variant === "question") {
      const pool =
        config.category === "all"
          ? IMPOSTER_QUESTION_BANK
          : IMPOSTER_QUESTION_BANK.filter((q) => q.category === config.category);
      const basePool = pool.length > 0 ? pool : IMPOSTER_QUESTION_BANK;
      const freshPool = basePool.filter((q) => !excludeSet.has(q.crewQuestion.toUpperCase()));
      const picked = pickRandom(freshPool.length > 0 ? freshPool : basePool);
      categoryLabel = IMPOSTER_CATEGORY_LABELS[picked.category];
      crewQuestion = picked.crewQuestion;
      imposterQuestion = picked.imposterQuestion;
      secretWord = "QUESTION_MODE";
      botClueHints = ["Pizza", "Tokyo", "Inception", "Dolphin", "Tennis", "Einstein"];
    } else if (config.variant === "image") {
      const pool =
        config.category === "all"
          ? IMPOSTER_IMAGE_BANK
          : IMPOSTER_IMAGE_BANK.filter((img) => img.category === config.category);
      const basePool = pool.length > 0 ? pool : IMPOSTER_IMAGE_BANK;
      const freshPool = basePool.filter((img) => !excludeSet.has(img.id.toUpperCase()) && !excludeSet.has(img.word.toUpperCase()));
      const picked = pickRandom(freshPool.length > 0 ? freshPool : basePool);
      categoryLabel = IMPOSTER_CATEGORY_LABELS[picked.category];
      secretWord = picked.word;
      secretImageId = picked.id;
      secretImageUrl = picked.imageUrl;
      botClueHints = picked.clues;
    } else {
      const cleanedCustom = (config.customWords ?? [])
        .map((w) => w.trim().slice(0, 32))
        .filter((w) => w.length >= 2)
        .slice(0, 24);
      if (cleanedCustom.length > 0) {
        categoryLabel = "Custom Pack";
        const freshCustom = cleanedCustom.filter((w) => !excludeSet.has(w.toUpperCase()));
        secretWord = pickRandom(freshCustom.length > 0 ? freshCustom : cleanedCustom).toUpperCase();
        botClueHints = ["Classic", "Iconic", "Famous", "Bold", "Unique"];
      } else {
        let pool = IMPOSTER_WORD_BANK.filter(
          (w) =>
            (config.category === "all" || w.category === config.category) &&
            w.difficulty === config.difficulty
        );
        if (pool.length === 0) {
          pool = IMPOSTER_WORD_BANK.filter(
            (w) => config.category === "all" || w.category === config.category
          );
        }
        if (pool.length === 0) pool = IMPOSTER_WORD_BANK;
        const freshPool = pool.filter((w) => !excludeSet.has(w.word.toUpperCase()));
        const picked = pickRandom(freshPool.length > 0 ? freshPool : pool);
        categoryLabel = IMPOSTER_CATEGORY_LABELS[picked.category];
        secretWord = picked.word;
        botClueHints = picked.clues;
      }
    }

    const botConfirmedIds = players.filter((p) => p.isBot).map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const id of order) scores[id] = 0;

    return {
      config: { ...config, imposterCount: imposterCount as 1 | 2 | 3 },
      phase: botConfirmedIds.length === order.length ? "clues" : "role_reveal",
      playerOrder: order,
      aliveIds: order,
      eliminatedIds: [],
      imposterIds,
      caughtImposterId: null,
      categoryLabel,
      secretWord,
      crewQuestion,
      imposterQuestion,
      secretImageId,
      secretImageUrl,
      clueRound: 1,
      turnInRoundIndex: 0,
      roleConfirmedIds: botConfirmedIds,
      clues: [],
      debateMessages: [],
      readyToVoteIds: [],
      votes: {},
      finalGuess: null,
      winningTeam: null,
      winnerIds: [],
      endReason: null,
      scores,
      phaseDeadlineMs:
        botConfirmedIds.length === order.length ? null : Date.now() + 18_000,
      botClueHints
    };
  },

  validateAction(state: ImposterMasterState, playerId: string, action: ImposterAction): string | null {
    if (state.phase === "finished") return "Match is already finished.";
    const isAlive = state.aliveIds.includes(playerId);

    switch (action.type) {
      case "confirm_role": {
        if (state.phase !== "role_reveal") return "Not in role reveal phase.";
        if (!state.playerOrder.includes(playerId)) return "Spectators cannot confirm roles.";
        return null;
      }
      case "submit_clue": {
        if (state.phase !== "clues") return "Not in clue phase.";
        if (!isAlive) return "Eliminated players cannot submit clues.";
        if (getCurrentCluePlayerId(state) !== playerId) return "Wait for your clue turn.";
        const cleaned = action.text.trim();
        if (!action.spokenOnVoice && cleaned.length === 0) {
          return "Enter a clue or mark it spoken on voice.";
        }
        if (cleaned.length > 48) return "Keep your clue under 48 characters.";
        if (
          state.config.variant !== "question" &&
          cleaned.toUpperCase() === state.secretWord.toUpperCase()
        ) {
          return "Don't type the exact secret word as your clue!";
        }
        return null;
      }
      case "send_debate": {
        if (state.phase !== "discussion" && state.phase !== "voting") {
          return "Discussion board is active during discussion and voting.";
        }
        if (!isAlive) return "Eliminated players cannot debate.";
        const cleaned = action.text.trim();
        if (!cleaned || cleaned.length > 140) return "Message must be 1–140 characters.";
        return null;
      }
      case "ready_to_vote": {
        if (state.phase !== "discussion") return "Not in discussion phase.";
        if (!isAlive) return "Only active players can vote ready.";
        return null;
      }
      case "force_start_vote": {
        if (state.phase !== "discussion") return "Not in discussion phase.";
        if (!state.playerOrder.includes(playerId)) return "Invalid player.";
        return null;
      }
      case "cast_vote": {
        if (state.phase !== "voting") return "Voting is not open right now.";
        if (!isAlive) return "Eliminated players cannot vote.";
        if (action.targetId !== "skip" && !state.aliveIds.includes(action.targetId)) {
          return "Invalid vote target.";
        }
        if (action.targetId === playerId) return "You cannot vote for yourself.";
        return null;
      }
      case "submit_final_guess": {
        if (state.phase !== "final_guess") return "Not in final guess phase.";
        if (state.caughtImposterId !== playerId) {
          return "Only the caught Imposter can make the final guess.";
        }
        if (!action.guess.trim()) return "Enter your word guess.";
        return null;
      }
    }
  },

  applyAction(state: ImposterMasterState, playerId: string, action: ImposterAction): ImposterMasterState {
    switch (action.type) {
      case "confirm_role": {
        if (state.roleConfirmedIds.includes(playerId)) return state;
        const nextConfirmed = [...state.roleConfirmedIds, playerId];
        const allReady = state.aliveIds.every((id) => nextConfirmed.includes(id));
        return {
          ...state,
          roleConfirmedIds: nextConfirmed,
          phase: allReady ? "clues" : state.phase,
          phaseDeadlineMs: allReady ? null : state.phaseDeadlineMs
        };
      }
      case "submit_clue": {
        const entry = {
          id: `clue_${cryptoRandomId(6)}`,
          playerId,
          round: state.clueRound,
          text: action.spokenOnVoice
            ? "🎙️ Spoken on Voice"
            : action.text.trim().slice(0, 48),
          ...(action.spokenOnVoice ? { spokenOnVoice: true } : {}),
          timestamp: Date.now()
        };
        return advanceClueTurn({
          ...state,
          clues: [...state.clues, entry]
        });
      }
      case "send_debate": {
        return {
          ...state,
          debateMessages: [
            ...state.debateMessages.slice(-49),
            {
              id: `deb_${cryptoRandomId(6)}`,
              playerId,
              text: action.text.trim().slice(0, 140),
              timestamp: Date.now()
            }
          ]
        };
      }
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
            votes: {},
            phaseDeadlineMs: Date.now() + 45_000
          };
        }
        return {
          ...state,
          readyToVoteIds: nextReady
        };
      }
      case "force_start_vote": {
        return {
          ...state,
          phase: "voting",
          votes: {},
          phaseDeadlineMs: Date.now() + 45_000
        };
      }
      case "cast_vote": {
        const nextVotes = { ...state.votes, [playerId]: action.targetId };
        const nextState = { ...state, votes: nextVotes };
        const allVoted = state.aliveIds.every((id) => Boolean(nextVotes[id]));
        if (allVoted) {
          return resolveVotingOutcome(nextState);
        }
        return nextState;
      }
      case "submit_final_guess": {
        const guessClean = action.guess.trim();
        const isCorrect =
          guessClean.toUpperCase() === state.secretWord.toUpperCase();
        return finishMatch(
          {
            ...state,
            finalGuess: guessClean
          },
          isCorrect ? "imposters" : "crew",
          isCorrect
            ? `Imposter guessed "${state.secretWord}" and stole the win!`
            : `Imposter guessed "${guessClean}" (wrong — word was ${state.secretWord}). Crew wins!`
        );
      }
    }
  },

  onTimeout(state: ImposterMasterState): ImposterMasterState {
    if (state.phase === "role_reveal") {
      return { ...state, phase: "clues", phaseDeadlineMs: null };
    }
    if (state.phase === "clues") {
      const pid = getCurrentCluePlayerId(state);
      if (!pid) {
        return {
          ...state,
          phase: "discussion",
          phaseDeadlineMs: Date.now() + state.config.discussionSeconds * 1000
        };
      }
      return advanceClueTurn({
        ...state,
        clues: [
          ...state.clues,
          {
            id: `clue_${cryptoRandomId(6)}`,
            playerId: pid,
            round: state.clueRound,
            text: "Passed (Timed Out)",
            timestamp: Date.now()
          }
        ]
      });
    }
    if (state.phase === "discussion") {
      return {
        ...state,
        phase: "voting",
        votes: {},
        phaseDeadlineMs: Date.now() + 45_000
      };
    }
    if (state.phase === "voting") {
      const filledVotes = { ...state.votes };
      for (const id of state.aliveIds) {
        if (!filledVotes[id]) filledVotes[id] = "skip";
      }
      return resolveVotingOutcome({ ...state, votes: filledVotes });
    }
    if (state.phase === "final_guess") {
      return finishMatch(
        state,
        "crew",
        `Imposter ran out of time to guess "${state.secretWord}" — Crew wins!`
      );
    }
    return state;
  },

  sanitizeForPlayer(state: ImposterMasterState, viewerId: string): ImposterPublicState {
    const isFinished = state.phase === "finished";
    const isImposter = state.imposterIds.includes(viewerId);
    const isCrew = state.playerOrder.includes(viewerId) && !isImposter;
    const myRole: ImposterPublicState["myRole"] = !state.playerOrder.includes(viewerId)
      ? "spectator"
      : isImposter
        ? "imposter"
        : "crew";

    const revealedEliminatedImposters = state.eliminatedIds.filter((id) =>
      state.imposterIds.includes(id)
    );
    const knownImposterIds = isFinished
      ? state.imposterIds
      : isImposter
        ? state.imposterIds
        : revealedEliminatedImposters;

    const showCategoryToImposter = state.config.variant !== "blind";
    const categoryLabel =
      isFinished || isCrew || (isImposter && showCategoryToImposter)
        ? state.categoryLabel
        : null;

    const canSeeSecret = isFinished || isCrew;
    const secretWord =
      canSeeSecret && state.config.variant !== "question" ? state.secretWord : null;
    const secretImageUrl =
      canSeeSecret && state.config.variant === "image" ? state.secretImageUrl : null;

    const myPrompt =
      state.config.variant === "question"
        ? isImposter
          ? state.imposterQuestion
          : isCrew
            ? state.crewQuestion
            : null
        : null;

    const currentCluePlayerId = getCurrentCluePlayerId(state);
    const usedClues = new Set(state.clues.map((c) => c.text.toUpperCase()));
    const clueSuggestions =
      state.phase === "clues" &&
      currentCluePlayerId === viewerId &&
      isCrew &&
      state.config.variant !== "question"
        ? state.botClueHints.filter((h) => !usedClues.has(h.toUpperCase())).slice(0, 3)
        : [];

    const revealedVotes =
      isFinished || state.config.votingMode === "public" ? state.votes : null;

    return {
      config: state.config,
      phase: state.phase,
      playerOrder: state.playerOrder,
      aliveIds: state.aliveIds,
      eliminatedIds: state.eliminatedIds,
      myRole,
      knownImposterIds,
      categoryLabel,
      secretWord,
      myPrompt,
      revealedCrewQuestion: isFinished && state.config.variant === "question" ? state.crewQuestion : null,
      revealedImposterQuestion: isFinished && state.config.variant === "question" ? state.imposterQuestion : null,
      secretImageUrl,
      clueSuggestions,
      clueRound: state.clueRound,
      currentCluePlayerId,
      roleConfirmedIds: state.roleConfirmedIds,
      clues: state.clues,
      debateMessages: state.debateMessages,
      readyToVoteIds: state.readyToVoteIds,
      votedPlayerIds: Object.keys(state.votes),
      myVote: state.votes[viewerId] ?? null,
      revealedVotes,
      caughtImposterId: state.caughtImposterId,
      finalGuess: state.finalGuess,
      winningTeam: state.winningTeam,
      winnerIds: state.winnerIds,
      endReason: state.endReason,
      scores: state.scores
    };
  },

  getActiveTurnPlayerIds(state: ImposterMasterState): string[] {
    if (state.phase === "role_reveal") {
      return state.aliveIds.filter((id) => !state.roleConfirmedIds.includes(id));
    }
    if (state.phase === "clues") {
      const pid = getCurrentCluePlayerId(state);
      return pid ? [pid] : [];
    }
    if (state.phase === "discussion") {
      return state.aliveIds.filter((id) => !state.readyToVoteIds.includes(id));
    }
    if (state.phase === "voting") {
      return state.aliveIds.filter((id) => !state.votes[id]);
    }
    if (state.phase === "final_guess" && state.caughtImposterId) {
      return [state.caughtImposterId];
    }
    return [];
  },

  getBotDelayMs(state: ImposterMasterState): number {
    if (state.phase === "clues") return 1850;
    if (state.phase === "voting") return 1700;
    return 1800;
  },

  getDeadlineMs(state: ImposterMasterState): number | null {
    if (state.phase === "clues" || state.phase === "finished") return null;
    return state.phaseDeadlineMs;
  },

  getBotAction(state: ImposterMasterState, botId: string): ImposterAction | null {
    if (state.phase === "role_reveal" && !state.roleConfirmedIds.includes(botId)) {
      return { type: "confirm_role" };
    }
    if (state.phase === "clues" && getCurrentCluePlayerId(state) === botId) {
      const isImposter = state.imposterIds.includes(botId);
      const used = new Set(state.clues.map((c) => c.text.toUpperCase()));
      const pool = isImposter ? IMPOSTER_BOT_BLUFF_CLUES : state.botClueHints;
      const unused = pool.filter((w) => !used.has(w.toUpperCase()));
      const text = pickRandom(unused.length > 0 ? unused : pool);
      return { type: "submit_clue", text };
    }
    if (state.phase === "discussion" && !state.readyToVoteIds.includes(botId)) {
      return { type: "ready_to_vote" };
    }
    if (state.phase === "voting" && !state.votes[botId]) {
      const isImposter = state.imposterIds.includes(botId);
      const candidates = state.aliveIds.filter((id) => {
        if (id === botId) return false;
        if (isImposter && state.imposterIds.includes(id)) return false;
        return true;
      });
      if (candidates.length === 0) return { type: "cast_vote", targetId: "skip" };
      // Crew bots lean slightly toward actual imposters so solo bot games feel responsive
      const impostersAlive = candidates.filter((id) => state.imposterIds.includes(id));
      const targetId =
        !isImposter && impostersAlive.length > 0 && cryptoRandomInt(10) < 6
          ? pickRandom(impostersAlive)
          : pickRandom(candidates);
      return { type: "cast_vote", targetId };
    }
    if (state.phase === "final_guess" && state.caughtImposterId === botId) {
      const decoyWords = IMPOSTER_WORD_BANK.filter(
        (w) => IMPOSTER_CATEGORY_LABELS[w.category] === state.categoryLabel
      ).map((w) => w.word);
      const guess =
        decoyWords.length > 0 && cryptoRandomInt(4) === 0
          ? state.secretWord
          : pickRandom(decoyWords.length > 0 ? decoyWords : ["PIZZA", "AIRPORT", "PENGUIN"]);
      return { type: "submit_final_guess", guess };
    }
    return null;
  },

  isMatchOver(state: ImposterMasterState): boolean {
    return state.phase === "finished";
  },

  getMatchWinners(state: ImposterMasterState): string[] {
    return state.winnerIds;
  }
};
