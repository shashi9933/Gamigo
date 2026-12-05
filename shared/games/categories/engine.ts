import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt } from "../../random";
import { getBotWordBank, validateCategoryWord } from "./dictionary";
import type {
  CategoriesAction,
  CategoriesCategory,
  CategoriesConfig,
  CategoriesMasterState,
  CategoriesPublicState,
  CategoriesRoundResult
} from "./types";

export const defaultCategoriesConfig: CategoriesConfig = {
  rounds: 3
};

export const CATEGORIES_LIST: CategoriesCategory[] = [
  "Name",
  "Place",
  "Animal",
  "Thing"
];

const LETTER_POOL = [
  "A", "B", "C", "D", "E", "F", "G", "H", "J", "K",
  "L", "M", "N", "O", "P", "R", "S", "T", "W"
];

function pickLetter(used: string[], exclude?: string[]): string {
  const blocked = new Set([...used, ...(exclude ?? [])].map((x) => x.toUpperCase()));
  const fresh = LETTER_POOL.filter((l) => !blocked.has(l));
  const pool =
    fresh.length > 0
      ? fresh
      : LETTER_POOL.filter((l) => !used.includes(l));
  const finalPool = pool.length > 0 ? pool : LETTER_POOL;
  return finalPool[cryptoRandomInt(finalPool.length)]!;
}

function normalizeAnswer(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/\s+/g, " ");
}

function computeRoundResult(state: CategoriesMasterState): CategoriesRoundResult {
  const answers: Record<string, Record<CategoriesCategory, string>> = {};
  const validFlags: Record<string, Record<CategoriesCategory, boolean>> = {};
  const pointsAwarded: Record<string, Record<CategoriesCategory, number>> = {};
  const cellNotes: Record<string, Record<CategoriesCategory, string>> = {};
  const roundTotals: Record<string, number> = {};

  const lockOrdered = [
    ...state.submissionOrder.filter((id) => state.playerOrder.includes(id)),
    ...state.playerOrder.filter((id) => !state.submissionOrder.includes(id))
  ];

  for (const pid of state.playerOrder) {
    answers[pid] = { Name: "", Place: "", Animal: "", Thing: "" };
    validFlags[pid] = { Name: false, Place: false, Animal: false, Thing: false };
    pointsAwarded[pid] = { Name: 0, Place: 0, Animal: 0, Thing: 0 };
    cellNotes[pid] = { Name: "", Place: "", Animal: "", Thing: "" };
    roundTotals[pid] = 0;
  }

  for (const cat of state.categories) {
    const firstLockByWord = new Map<string, string>(); // lowerWord -> first playerId who locked it

    for (const pid of lockOrdered) {
      const text = normalizeAnswer(state.submissions[pid]?.[cat]);
      answers[pid]![cat] = text;
      const check = validateCategoryWord(cat, state.letter, text);
      const isValid = state.validFlags[pid]?.[cat] ?? check.valid;
      validFlags[pid]![cat] = isValid && text.length >= 2;

      if (!validFlags[pid]![cat]) {
        pointsAwarded[pid]![cat] = 0;
        cellNotes[pid]![cat] = state.invalidReasons[pid]?.[cat] || check.reason || "Invalid";
        continue;
      }

      const key = text.toLowerCase();
      const winnerOfWord = firstLockByWord.get(key);
      if (!winnerOfWord) {
        firstLockByWord.set(key, pid);
        pointsAwarded[pid]![cat] = 10;
        cellNotes[pid]![cat] = "+10 Full Marks";
      } else {
        // Locked same word later -> 5 less marks (+5 instead of +10) and explain exact why & where!
        pointsAwarded[pid]![cat] = 5;
        const lockIdx = lockOrdered.indexOf(winnerOfWord) + 1;
        cellNotes[pid]![cat] = `-5 pts: Locked after Seat #${lockIdx} on "${text}"`;
      }
      roundTotals[pid] = (roundTotals[pid] ?? 0) + pointsAwarded[pid]![cat];
    }

    // Tag the first player cleanly if someone else duplicated their word later
    const freqMap = new Map<string, number>();
    for (const pid of lockOrdered) {
      if (!validFlags[pid]![cat]) continue;
      const k = answers[pid]![cat].toLowerCase();
      freqMap.set(k, (freqMap.get(k) ?? 0) + 1);
    }
    for (const pid of lockOrdered) {
      if (!validFlags[pid]![cat]) continue;
      const k = answers[pid]![cat].toLowerCase();
      if ((freqMap.get(k) ?? 0) > 1 && firstLockByWord.get(k) === pid) {
        cellNotes[pid]![cat] = `+10 First Lock! (Kept full marks)`;
      }
    }
  }

  return {
    round: state.round,
    letter: state.letter,
    submissionOrder: lockOrdered,
    answers,
    validFlags,
    pointsAwarded,
    cellNotes,
    roundTotals
  };
}

function enterReviewPhase(state: CategoriesMasterState): CategoriesMasterState {
  const validFlags: Record<string, Record<CategoriesCategory, boolean>> = {};
  const invalidReasons: Record<string, Record<CategoriesCategory, string>> = {};
  for (const pid of state.playerOrder) {
    validFlags[pid] = { Name: false, Place: false, Animal: false, Thing: false };
    invalidReasons[pid] = { Name: "", Place: "", Animal: "", Thing: "" };
    for (const cat of CATEGORIES_LIST) {
      const check = validateCategoryWord(
        cat,
        state.letter,
        state.submissions[pid]?.[cat] ?? ""
      );
      validFlags[pid]![cat] = check.valid;
      invalidReasons[pid]![cat] = check.reason ?? "";
    }
  }
  const staged: CategoriesMasterState = { ...state, validFlags, invalidReasons };
  const result = computeRoundResult(staged);
  return {
    ...staged,
    phase: "review",
    readyNextIds: [],
    lastRoundResult: result,
    lastEvent: `Letter "${state.letter}" locked! First to lock keeps full +10 on shared words.`
  };
}

function finalizeReviewAndAdvance(state: CategoriesMasterState): CategoriesMasterState {
  const result = computeRoundResult(state);
  const nextScores = { ...state.scores };
  const nextLockOrderScore = { ...state.totalLockOrderScore };

  result.submissionOrder.forEach((pid, rankIdx) => {
    nextLockOrderScore[pid] = (nextLockOrderScore[pid] ?? 0) + rankIdx;
  });

  for (const pid of state.playerOrder) {
    nextScores[pid] = (nextScores[pid] ?? 0) + (result.roundTotals[pid] ?? 0);
  }
  const history = [...state.history, result];

  if (state.round >= state.maxRounds) {
    const maxScore = Math.max(...state.playerOrder.map((id) => nextScores[id] ?? 0));
    const topTied = state.playerOrder.filter(
      (id) => (nextScores[id] ?? 0) === maxScore
    );
    let winnerIds = topTied;
    let tieMsg = "";
    if (topTied.length > 1) {
      // Tie-breaker: overall earliest locker gets full win, slower gets -5 tie penalty shown!
      const minRank = Math.min(...topTied.map((id) => nextLockOrderScore[id] ?? 999));
      const fastest = topTied.filter((id) => (nextLockOrderScore[id] ?? 999) === minRank);
      if (fastest.length < topTied.length) {
        winnerIds = fastest;
        for (const id of topTied) {
          if (!fastest.includes(id)) {
            nextScores[id] = Math.max(0, (nextScores[id] ?? 0) - 5);
          }
        }
        tieMsg = " Score tie broken by faster lock (-5 late lock penalty applied)!";
      }
    }
    return {
      ...state,
      phase: "match_over",
      scores: nextScores,
      totalLockOrderScore: nextLockOrderScore,
      lastRoundResult: result,
      history,
      winnerIds,
      lastEvent: `Categories match finished!${tieMsg}`
    };
  }

  const nextLetter = pickLetter(state.usedLetters, state.config._exclude);
  return {
    ...state,
    phase: "answering",
    round: state.round + 1,
    letter: nextLetter,
    usedLetters: [...state.usedLetters, nextLetter],
    submissions: {},
    submissionOrder: [],
    validFlags: {},
    invalidReasons: {},
    readyNextIds: [],
    scores: nextScores,
    totalLockOrderScore: nextLockOrderScore,
    lastRoundResult: result,
    history,
    lastEvent: `Round ${state.round + 1}: New letter is "${nextLetter}"!`
  };
}

export const categoriesModule: GameModule<
  CategoriesMasterState,
  CategoriesAction,
  CategoriesConfig,
  CategoriesPublicState
> = {
  id: "categories",
  minPlayers: 1,
  maxPlayers: 10,
  defaultConfig: defaultCategoriesConfig,

  init(players: Player[], config: CategoriesConfig): CategoriesMasterState {
    const order = players.filter((p) => !p.isSpectator).map((p) => p.id);
    const scores: Record<string, number> = {};
    const totalLockOrderScore: Record<string, number> = {};
    for (const id of order) {
      scores[id] = 0;
      totalLockOrderScore[id] = 0;
    }

    const firstLetter = pickLetter([], config._exclude);
    return {
      playerOrder: order,
      config: {
        rounds: config.rounds === 5 ? 5 : 3,
        _exclude: config._exclude
      },
      phase: "answering",
      round: 1,
      maxRounds: config.rounds === 5 ? 5 : 3,
      usedLetters: [firstLetter],
      letter: firstLetter,
      categories: [...CATEGORIES_LIST],
      submissions: {},
      submissionOrder: [],
      totalLockOrderScore,
      validFlags: {},
      invalidReasons: {},
      readyNextIds: [],
      scores,
      lastRoundResult: null,
      history: [],
      winnerIds: [],
      lastEvent: `Round 1 started! Letter is "${firstLetter}". Lock fast to secure full marks!`
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase === "match_over") return "Match has ended.";
    if (!state.playerOrder.includes(playerId)) return "Not an active player.";

    if (action.type === "submit_answers") {
      if (state.phase !== "answering") return "Answering phase has closed.";
      if (state.submissions[playerId]) return "Already submitted for this round.";
      return null;
    }

    if (action.type === "toggle_valid") {
      if (state.phase !== "review") return "Disputes are only open during review.";
      if (!state.playerOrder.includes(action.targetPlayerId)) return "Unknown player.";
      if (!state.categories.includes(action.category)) return "Invalid category.";
      return null;
    }

    if (action.type === "ready_next") {
      if (state.phase !== "review") return "Round is not in review.";
      return null;
    }

    return "Invalid action.";
  },

  applyAction(state, playerId, action): CategoriesMasterState {
    if (action.type === "submit_answers") {
      const cleaned: Record<CategoriesCategory, string> = {
        Name: normalizeAnswer(action.answers.Name).slice(0, 28),
        Place: normalizeAnswer(action.answers.Place).slice(0, 28),
        Animal: normalizeAnswer(action.answers.Animal).slice(0, 28),
        Thing: normalizeAnswer(action.answers.Thing).slice(0, 28)
      };
      const submissions = { ...state.submissions, [playerId]: cleaned };
      const submissionOrder = state.submissionOrder.includes(playerId)
        ? state.submissionOrder
        : [...state.submissionOrder, playerId];
      const allSubmitted = state.playerOrder.every((id) => Boolean(submissions[id]));
      if (allSubmitted) {
        return enterReviewPhase({ ...state, submissions, submissionOrder });
      }
      return {
        ...state,
        submissions,
        submissionOrder,
        lastEvent: `${submissionOrder.length}/${state.playerOrder.length} locked answers!`
      };
    }

    if (action.type === "toggle_valid") {
      const current = state.validFlags[action.targetPlayerId]?.[action.category] ?? false;
      const targetFlags = {
        ...(state.validFlags[action.targetPlayerId] ?? {
          Name: false,
          Place: false,
          Animal: false,
          Thing: false
        }),
        [action.category]: !current
      };
      const targetReasons = {
        ...(state.invalidReasons[action.targetPlayerId] ?? {
          Name: "",
          Place: "",
          Animal: "",
          Thing: ""
        }),
        [action.category]: !current ? "" : "Disputed invalid by table"
      };
      const nextState: CategoriesMasterState = {
        ...state,
        validFlags: {
          ...state.validFlags,
          [action.targetPlayerId]: targetFlags
        },
        invalidReasons: {
          ...state.invalidReasons,
          [action.targetPlayerId]: targetReasons
        }
      };
      return {
        ...nextState,
        lastRoundResult: computeRoundResult(nextState),
        lastEvent: `Validity toggled for ${action.category}.`
      };
    }

    if (action.type === "ready_next") {
      const readyNextIds = state.readyNextIds.includes(playerId)
        ? state.readyNextIds
        : [...state.readyNextIds, playerId];
      if (readyNextIds.length >= state.playerOrder.length) {
        return finalizeReviewAndAdvance({ ...state, readyNextIds });
      }
      return {
        ...state,
        readyNextIds
      };
    }

    return state;
  },

  onTimeout(state): CategoriesMasterState {
    if (state.phase === "match_over") return state;
    if (state.phase === "answering") {
      const submissions = { ...state.submissions };
      const submissionOrder = [...state.submissionOrder];
      for (const pid of state.playerOrder) {
        if (!submissions[pid]) {
          submissions[pid] = { Name: "", Place: "", Animal: "", Thing: "" };
          submissionOrder.push(pid);
        }
      }
      return enterReviewPhase({ ...state, submissions, submissionOrder });
    }
    return finalizeReviewAndAdvance(state);
  },

  sanitizeForPlayer(state, viewerId): CategoriesPublicState {
    return {
      game: "categories",
      config: state.config,
      phase: state.phase,
      playerOrder: state.playerOrder,
      round: state.round,
      maxRounds: state.maxRounds,
      letter: state.letter,
      usedLetters: state.usedLetters,
      categories: state.categories,
      submittedIds: Object.keys(state.submissions),
      submissionOrder: state.submissionOrder,
      mySubmission: state.submissions[viewerId] ?? null,
      readyNextIds: state.readyNextIds,
      scores: state.scores,
      lastRoundResult: state.lastRoundResult,
      history: state.history,
      winnerIds: state.winnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): CategoriesAction | null {
    if (state.phase === "answering" && !state.submissions[botId]) {
      const names = getBotWordBank("Name", state.letter);
      const places = getBotWordBank("Place", state.letter);
      const animals = getBotWordBank("Animal", state.letter);
      const things = getBotWordBank("Thing", state.letter);
      return {
        type: "submit_answers",
        answers: {
          Name: names[cryptoRandomInt(names.length)]!,
          Place: places[cryptoRandomInt(places.length)]!,
          Animal: animals[cryptoRandomInt(animals.length)]!,
          Thing: things[cryptoRandomInt(things.length)]!
        }
      };
    }
    if (state.phase === "review" && !state.readyNextIds.includes(botId)) {
      return { type: "ready_next" };
    }
    return null;
  },

  getBotDelayMs: () => 2400,
  getActiveTurnPlayerIds: (state) => {
    if (state.phase === "answering") {
      return state.playerOrder.filter((id) => !state.submissions[id]);
    }
    if (state.phase === "review") {
      return state.playerOrder.filter((id) => !state.readyNextIds.includes(id));
    }
    return [];
  },
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
