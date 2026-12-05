import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt } from "../../random";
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

const BOT_ANSWERS: Record<string, Record<CategoriesCategory, string[]>> = {
  A: {
    Name: ["Alice", "Arjun", "Aaron"],
    Place: ["Athens", "Australia", "Austin"],
    Animal: ["Antelope", "Alligator", "Alpaca"],
    Thing: ["Anchor", "Atlas", "Apron"]
  },
  B: {
    Name: ["Bruno", "Bella", "Ben"],
    Place: ["Brazil", "Boston", "Berlin"],
    Animal: ["Bear", "Beaver", "Bison"],
    Thing: ["Bridge", "Backpack", "Bottle"]
  },
  C: {
    Name: ["Clara", "Carlos", "Chloe"],
    Place: ["Cairo", "Canada", "Chicago"],
    Animal: ["Camel", "Cheetah", "Cobra"],
    Thing: ["Compass", "Camera", "Candle"]
  },
  D: {
    Name: ["David", "Diana", "Dev"],
    Place: ["Delhi", "Denver", "Denmark"],
    Animal: ["Dolphin", "Deer", "Duck"],
    Thing: ["Drum", "Diamond", "Desk"]
  },
  E: {
    Name: ["Elena", "Ethan", "Eva"],
    Place: ["Egypt", "Edinburgh", "Ecuador"],
    Animal: ["Eagle", "Elephant", "Emu"],
    Thing: ["Envelope", "Engine", "Easel"]
  },
  F: {
    Name: ["Felix", "Fiona", "Farah"],
    Place: ["France", "Florence", "Finland"],
    Animal: ["Falcon", "Fox", "Flamingo"],
    Thing: ["Flute", "Flashlight", "Fountain"]
  },
  G: {
    Name: ["Grace", "Gavin", "Gita"],
    Place: ["Greece", "Geneva", "Germany"],
    Animal: ["Giraffe", "Gazelle", "Gorilla"],
    Thing: ["Guitar", "Globe", "Glove"]
  },
  H: {
    Name: ["Hannah", "Hugo", "Hari"],
    Place: ["Hawaii", "Helsinki", "Hungary"],
    Animal: ["Hawk", "Hippo", "Hedgehog"],
    Thing: ["Hammer", "Helmet", "Hourglass"]
  },
  J: {
    Name: ["Julia", "Jason", "Jai"],
    Place: ["Japan", "Jamaica", "Jakarta"],
    Animal: ["Jaguar", "Jackal", "Jellyfish"],
    Thing: ["Jacket", "Journal", "Jewel"]
  },
  K: {
    Name: ["Kabir", "Kate", "Ken"],
    Place: ["Kenya", "Kyoto", "Korea"],
    Animal: ["Kangaroo", "Koala", "Kingfisher"],
    Thing: ["Kettle", "Keychain", "Kite"]
  },
  L: {
    Name: ["Liam", "Luna", "Leo"],
    Place: ["London", "Lisbon", "Lebanon"],
    Animal: ["Leopard", "Llama", "Lobster"],
    Thing: ["Lantern", "Ladder", "Locket"]
  },
  M: {
    Name: ["Maya", "Marco", "Meera"],
    Place: ["Madrid", "Mexico", "Mumbai"],
    Animal: ["Meerkat", "Monkey", "Moose"],
    Thing: ["Mirror", "Magnet", "Microscope"]
  },
  N: {
    Name: ["Nora", "Noah", "Nikhil"],
    Place: ["Norway", "Nepal", "Nairobi"],
    Animal: ["Narwhal", "Newt", "Nightingale"],
    Thing: ["Notebook", "Necklace", "Needle"]
  },
  O: {
    Name: ["Oliver", "Olivia", "Omar"],
    Place: ["Oslo", "Oman", "Orlando"],
    Animal: ["Octopus", "Otter", "Ostrich"],
    Thing: ["Organ", "Oar", "Ornament"]
  },
  P: {
    Name: ["Priya", "Peter", "Paula"],
    Place: ["Paris", "Peru", "Prague"],
    Animal: ["Panther", "Penguin", "Parrot"],
    Thing: ["Piano", "Pillow", "Passport"]
  },
  R: {
    Name: ["Rohan", "Ruby", "Ryan"],
    Place: ["Rome", "Russia", "Reno"],
    Animal: ["Rabbit", "Raccoon", "Rhino"],
    Thing: ["Rocket", "Radio", "Ribbon"]
  },
  S: {
    Name: ["Sofia", "Sam", "Sora"],
    Place: ["Spain", "Seattle", "Sydney"],
    Animal: ["Seal", "Sparrow", "Sloth"],
    Thing: ["Suitcase", "Scooter", "Sundial"]
  },
  T: {
    Name: ["Tara", "Theo", "Tom"],
    Place: ["Tokyo", "Toronto", "Turkey"],
    Animal: ["Tiger", "Turtle", "Toucan"],
    Thing: ["Telescope", "Teapot", "Trophy"]
  },
  W: {
    Name: ["Will", "Wendy", "Waqar"],
    Place: ["Wales", "Warsaw", "Wellington"],
    Animal: ["Whale", "Wolf", "Walrus"],
    Thing: ["Watch", "Whistle", "Wheel"]
  }
};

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

function defaultValidForAnswer(answer: string, letter: string): boolean {
  const clean = normalizeAnswer(answer);
  if (clean.length < 2) return false;
  return clean[0]!.toUpperCase() === letter.toUpperCase();
}

function computeRoundResult(state: CategoriesMasterState): CategoriesRoundResult {
  const answers: Record<string, Record<CategoriesCategory, string>> = {};
  const validFlags: Record<string, Record<CategoriesCategory, boolean>> = {};
  const pointsAwarded: Record<string, Record<CategoriesCategory, number>> = {};
  const roundTotals: Record<string, number> = {};

  for (const pid of state.playerOrder) {
    answers[pid] = { Name: "", Place: "", Animal: "", Thing: "" };
    validFlags[pid] = { Name: false, Place: false, Animal: false, Thing: false };
    pointsAwarded[pid] = { Name: 0, Place: 0, Animal: 0, Thing: 0 };
    roundTotals[pid] = 0;
  }

  for (const cat of state.categories) {
    const counts = new Map<string, number>();
    for (const pid of state.playerOrder) {
      const text = normalizeAnswer(state.submissions[pid]?.[cat]);
      answers[pid]![cat] = text;
      const isValid = state.validFlags[pid]?.[cat] ?? defaultValidForAnswer(text, state.letter);
      validFlags[pid]![cat] = isValid && text.length >= 2;
      if (validFlags[pid]![cat]) {
        const key = text.toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }

    for (const pid of state.playerOrder) {
      if (!validFlags[pid]![cat]) {
        pointsAwarded[pid]![cat] = 0;
        continue;
      }
      const key = answers[pid]![cat].toLowerCase();
      const freq = counts.get(key) ?? 1;
      const pts = freq > 1 ? 5 : 10;
      pointsAwarded[pid]![cat] = pts;
      roundTotals[pid] = (roundTotals[pid] ?? 0) + pts;
    }
  }

  return {
    round: state.round,
    letter: state.letter,
    answers,
    validFlags,
    pointsAwarded,
    roundTotals
  };
}

function enterReviewPhase(state: CategoriesMasterState): CategoriesMasterState {
  const validFlags: Record<string, Record<CategoriesCategory, boolean>> = {};
  for (const pid of state.playerOrder) {
    validFlags[pid] = {
      Name: defaultValidForAnswer(state.submissions[pid]?.Name ?? "", state.letter),
      Place: defaultValidForAnswer(state.submissions[pid]?.Place ?? "", state.letter),
      Animal: defaultValidForAnswer(state.submissions[pid]?.Animal ?? "", state.letter),
      Thing: defaultValidForAnswer(state.submissions[pid]?.Thing ?? "", state.letter)
    };
  }
  const staged = { ...state, validFlags };
  const result = computeRoundResult(staged);
  return {
    ...staged,
    phase: "review",
    readyNextIds: [],
    lastRoundResult: result,
    lastEvent: `Letter "${state.letter}" locked! Review answers & scores.`
  };
}

function finalizeReviewAndAdvance(state: CategoriesMasterState): CategoriesMasterState {
  const result = computeRoundResult(state);
  const nextScores = { ...state.scores };
  for (const pid of state.playerOrder) {
    nextScores[pid] = (nextScores[pid] ?? 0) + (result.roundTotals[pid] ?? 0);
  }
  const history = [...state.history, result];

  if (state.round >= state.maxRounds) {
    const maxScore = Math.max(...state.playerOrder.map((id) => nextScores[id] ?? 0));
    const winnerIds = state.playerOrder.filter(
      (id) => (nextScores[id] ?? 0) === maxScore
    );
    return {
      ...state,
      phase: "match_over",
      scores: nextScores,
      lastRoundResult: result,
      history,
      winnerIds,
      lastEvent: "Categories match finished! Winner crowned."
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
    validFlags: {},
    readyNextIds: [],
    scores: nextScores,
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
    for (const id of order) scores[id] = 0;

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
      validFlags: {},
      readyNextIds: [],
      scores,
      lastRoundResult: null,
      history: [],
      winnerIds: [],
      lastEvent: `Round 1 started! Letter is "${firstLetter}".`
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
      const allSubmitted = state.playerOrder.every((id) => Boolean(submissions[id]));
      if (allSubmitted) {
        return enterReviewPhase({ ...state, submissions });
      }
      return {
        ...state,
        submissions,
        lastEvent: `${Object.keys(submissions).length}/${state.playerOrder.length} players submitted.`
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
      const nextState: CategoriesMasterState = {
        ...state,
        validFlags: {
          ...state.validFlags,
          [action.targetPlayerId]: targetFlags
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
      for (const pid of state.playerOrder) {
        if (!submissions[pid]) {
          submissions[pid] = { Name: "", Place: "", Animal: "", Thing: "" };
        }
      }
      return enterReviewPhase({ ...state, submissions });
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
      const bank = BOT_ANSWERS[state.letter] ?? BOT_ANSWERS["A"]!;
      return {
        type: "submit_answers",
        answers: {
          Name: bank.Name[cryptoRandomInt(bank.Name.length)]!,
          Place: bank.Place[cryptoRandomInt(bank.Place.length)]!,
          Animal: bank.Animal[cryptoRandomInt(bank.Animal.length)]!,
          Thing: bank.Thing[cryptoRandomInt(bank.Thing.length)]!
        }
      };
    }
    if (state.phase === "review" && !state.readyNextIds.includes(botId)) {
      return { type: "ready_next" };
    }
    return null;
  },

  getBotDelayMs: () => 900,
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
