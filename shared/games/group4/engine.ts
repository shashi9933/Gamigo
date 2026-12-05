import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import type {
  Group4Action,
  Group4Config,
  Group4Group,
  Group4MasterState,
  Group4PlayerProgress,
  Group4PublicState,
  Group4Puzzle
} from "./types";

export const defaultGroup4Config: Group4Config = {
  mode: "standard"
};

export const GROUP4_PUZZLES: Group4Puzzle[] = [
  {
    id: "p1",
    groups: [
      { id: "g1", title: "Citrus Fruits", level: 1, color: "amber", words: ["LEMON", "LIME", "ORANGE", "POMELO"] },
      { id: "g2", title: "Chess Pieces", level: 2, color: "emerald", words: ["KING", "QUEEN", "ROOK", "BISHOP"] },
      { id: "g3", title: "Planets", level: 3, color: "cyan", words: ["MARS", "VENUS", "SATURN", "MERCURY"] },
      { id: "g4", title: "___ Card", level: 4, color: "violet", words: ["WILD", "CREDIT", "FLASH", "GREETING"] }
    ]
  },
  {
    id: "p2",
    groups: [
      { id: "g1", title: "Hot Drinks", level: 1, color: "amber", words: ["TEA", "COFFEE", "COCOA", "CHAI"] },
      { id: "g2", title: "Musical Instruments", level: 2, color: "emerald", words: ["PIANO", "FLUTE", "DRUM", "VIOLIN"] },
      { id: "g3", title: "Olympic Events", level: 3, color: "cyan", words: ["FENCING", "ROWING", "DIVING", "BOXING"] },
      { id: "g4", title: "Board Game Currencies", level: 4, color: "violet", words: ["TOKEN", "COIN", "CHIP", "GEM"] }
    ]
  },
  {
    id: "p3",
    groups: [
      { id: "g1", title: "Weather Phenomena", level: 1, color: "amber", words: ["THUNDER", "FOG", "HAIL", "SLEET"] },
      { id: "g2", title: "Kitchen Appliances", level: 2, color: "emerald", words: ["TOASTER", "BLENDER", "OVEN", "MIXER"] },
      { id: "g3", title: "Greek Alphabet", level: 3, color: "cyan", words: ["ALPHA", "BETA", "DELTA", "OMEGA"] },
      { id: "g4", title: "Words After GREEN", level: 4, color: "violet", words: ["HOUSE", "THUMB", "LIGHT", "BELT"] }
    ]
  },
  {
    id: "p4",
    groups: [
      { id: "g1", title: "Ocean Creatures", level: 1, color: "amber", words: ["WHALE", "OCTOPUS", "SHARK", "SEAL"] },
      { id: "g2", title: "Car Parts", level: 2, color: "emerald", words: ["CLUTCH", "PISTON", "FENDER", "TRUNK"] },
      { id: "g3", title: "Precious Stones", level: 3, color: "cyan", words: ["RUBY", "EMERALD", "TOPAZ", "OPAL"] },
      { id: "g4", title: "Things That Bounce", level: 4, color: "violet", words: ["CHECK", "BALL", "IDEA", "ECHO"] }
    ]
  },
  {
    id: "p5",
    groups: [
      { id: "g1", title: "Bakery Treats", level: 1, color: "amber", words: ["MUFFIN", "DONUT", "CROISSANT", "BAGEL"] },
      { id: "g2", title: "Dance Styles", level: 2, color: "emerald", words: ["SALSA", "TANGO", "WALTZ", "BALLET"] },
      { id: "g3", title: "Software Terms", level: 3, color: "cyan", words: ["CACHE", "THREAD", "KERNEL", "SOCKET"] },
      { id: "g4", title: "___ Key", level: 4, color: "violet", words: ["MASTER", "MONKEY", "SHIFT", "TURKEY"] }
    ]
  },
  {
    id: "p6",
    groups: [
      { id: "g1", title: "Footwear", level: 1, color: "amber", words: ["SANDAL", "BOOT", "LOAFER", "SNEAKER"] },
      { id: "g2", title: "Camping Gear", level: 2, color: "emerald", words: ["TENT", "LANTERN", "THERMOS", "COMPASS"] },
      { id: "g3", title: "Card Suites & Games", level: 3, color: "cyan", words: ["SPADE", "HEART", "DIAMOND", "CLUB"] },
      { id: "g4", title: "Fire ___", level: 4, color: "violet", words: ["FLY", "TRUCK", "PLACE", "WORKS"] }
    ]
  },
  {
    id: "p7",
    groups: [
      { id: "g1", title: "Berries", level: 1, color: "amber", words: ["CHERRY", "PLUM", "GRAPE", "BERRY"] },
      { id: "g2", title: "Tree Types", level: 2, color: "emerald", words: ["MAPLE", "CEDAR", "BIRCH", "WILLOW"] },
      { id: "g3", title: "Detective Clues", level: 3, color: "cyan", words: ["ALIBI", "MOTIVE", "PRINT", "WITNESS"] },
      { id: "g4", title: "Star ___", level: 4, color: "violet", words: ["DUST", "FISH", "GAZE", "LIGHT"] }
    ]
  },
  {
    id: "p8",
    groups: [
      { id: "g1", title: "Shapes", level: 1, color: "amber", words: ["CUBE", "PRISM", "SPHERE", "CONE"] },
      { id: "g2", title: "Currencies", level: 2, color: "emerald", words: ["RUPEE", "YEN", "EURO", "POUND"] },
      { id: "g3", title: "Photography Gear", level: 3, color: "cyan", words: ["LENS", "TRIPOD", "SHUTTER", "FILTER"] },
      { id: "g4", title: "Cold ___", level: 4, color: "violet", words: ["BREW", "SNAP", "SHOULDER", "CASE"] }
    ]
  },
  {
    id: "p9",
    groups: [
      { id: "g1", title: "Spices", level: 1, color: "amber", words: ["CUMIN", "PEPPER", "SAFFRON", "CLOVE"] },
      { id: "g2", title: "Timepieces", level: 2, color: "emerald", words: ["WATCH", "CLOCK", "SUNDIAL", "TIMER"] },
      { id: "g3", title: "Jazz Greats Instruments", level: 3, color: "cyan", words: ["TRUMPET", "SAX", "BASS", "CYMBAL"] },
      { id: "g4", title: "Break ___", level: 4, color: "violet", words: ["FAST", "WATER", "DOWN", "THROUGH"] }
    ]
  },
  {
    id: "p10",
    groups: [
      { id: "g1", title: "Reptiles", level: 1, color: "amber", words: ["GECKO", "IGUANA", "PYTHON", "TURTLE"] },
      { id: "g2", title: "Office Supplies", level: 2, color: "emerald", words: ["STAPLER", "CLIP", "FOLDER", "MARKER"] },
      { id: "g3", title: "Spacecraft Parts", level: 3, color: "cyan", words: ["BOOSTER", "CAPSULE", "NOZZLE", "THRUSTER"] },
      { id: "g4", title: "Gold ___", level: 4, color: "violet", words: ["MINE", "RUSH", "MEDAL", "FISH"] }
    ]
  },
  {
    id: "p11",
    groups: [
      { id: "g1", title: "Fabrics", level: 1, color: "amber", words: ["SILK", "DENIM", "LINEN", "VELVET"] },
      { id: "g2", title: "Mountain Features", level: 2, color: "emerald", words: ["SUMMIT", "RIDGE", "VALLEY", "GLACIER"] },
      { id: "g3", title: "Math Operations", level: 3, color: "cyan", words: ["SUM", "FACTOR", "ROOT", "RATIO"] },
      { id: "g4", title: "Black ___", level: 4, color: "violet", words: ["JACK", "HOLE", "BIRD", "SMITH"] }
    ]
  },
  {
    id: "p12",
    groups: [
      { id: "g1", title: "Pasta Shapes", level: 1, color: "amber", words: ["PENNE", "FUSILLI", "RAVIOLI", "GNOCCHI"] },
      { id: "g2", title: "Pirate Lore", level: 2, color: "emerald", words: ["ANCHOR", "GALLEON", "PARROT", "COMPASS"] },
      { id: "g3", title: "Cinema Roles", level: 3, color: "cyan", words: ["DIRECTOR", "GAFFER", "EDITOR", "STUNT"] },
      { id: "g4", title: "Paper ___", level: 4, color: "violet", words: ["BACK", "WEIGHT", "TRAIL", "CLIP"] }
    ]
  }
];

function pickPuzzle(exclude?: string[]): Group4Puzzle {
  const blocked = new Set(exclude ?? []);
  const fresh = GROUP4_PUZZLES.filter((p) => !blocked.has(p.id));
  const pool = fresh.length > 0 ? fresh : GROUP4_PUZZLES;
  return pool[cryptoRandomInt(pool.length)]!;
}

function finalizeMatchIfDone(state: Group4MasterState): Group4MasterState {
  const allDone = state.playerOrder.every((id) => state.progress[id]?.finished);
  if (!allDone) return state;

  const maxScore = Math.max(
    ...state.playerOrder.map((id) => state.progress[id]?.score ?? 0)
  );
  const winnerIds = state.playerOrder.filter(
    (id) => (state.progress[id]?.score ?? 0) === maxScore
  );
  return {
    ...state,
    phase: "match_over",
    winnerIds,
    lastEvent: "Puzzle race complete! All 4 groups revealed."
  };
}

export const group4Module: GameModule<
  Group4MasterState,
  Group4Action,
  Group4Config,
  Group4PublicState
> = {
  id: "group4",
  minPlayers: 1,
  maxPlayers: 10,
  defaultConfig: defaultGroup4Config,

  init(players: Player[], config: Group4Config): Group4MasterState {
    const order = players.filter((p) => !p.isSpectator).map((p) => p.id);
    const puzzle = pickPuzzle(config._exclude);
    const allWords = puzzle.groups.flatMap((g) => g.words);
    const progress: Record<string, Group4PlayerProgress> = {};

    for (const id of order) {
      progress[id] = {
        remainingWords: cryptoShuffle([...allWords]),
        solvedGroups: [],
        mistakes: 0,
        maxMistakes: 4,
        finished: false,
        won: false,
        score: 0,
        lastFeedback: null
      };
    }

    return {
      playerOrder: order,
      config: { mode: "standard", _exclude: config._exclude },
      phase: "playing",
      puzzle,
      progress,
      winnerIds: [],
      lastEvent: "Find the 4 hidden groups of 4 connected words!"
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase === "match_over") return "Match has ended.";
    const prog = state.progress[playerId];
    if (!prog) return "Not an active player.";
    if (prog.finished) return "You already finished the puzzle.";

    if (action.type === "shuffle") return null;

    if (action.type === "submit_group") {
      if (!Array.isArray(action.words) || action.words.length !== 4) {
        return "Select exactly 4 words.";
      }
      const unique = new Set(action.words);
      if (unique.size !== 4) return "Select 4 distinct words.";
      for (const w of action.words) {
        if (!prog.remainingWords.includes(w)) return "Selected word already solved.";
      }
      return null;
    }

    return "Invalid action.";
  },

  applyAction(state, playerId, action): Group4MasterState {
    const prog = state.progress[playerId];
    if (!prog) return state;

    if (action.type === "shuffle") {
      return {
        ...state,
        progress: {
          ...state.progress,
          [playerId]: {
            ...prog,
            remainingWords: cryptoShuffle([...prog.remainingWords])
          }
        }
      };
    }

    if (action.type === "submit_group") {
      const selectedSet = new Set(action.words);
      const solvedIds = new Set(prog.solvedGroups.map((g) => g.id));
      const unsolvedGroups = state.puzzle.groups.filter((g) => !solvedIds.has(g.id));

      const matched = unsolvedGroups.find((g) =>
        g.words.every((w) => selectedSet.has(w))
      );

      if (matched) {
        const solvedGroups = [...prog.solvedGroups, matched];
        const remainingWords = prog.remainingWords.filter(
          (w) => !matched.words.includes(w)
        );
        const solvedAll = solvedGroups.length === 4;
        const livesLeft = prog.maxMistakes - prog.mistakes;
        const score = solvedAll
          ? 400 + livesLeft * 50
          : solvedGroups.length * 100;

        const nextProg: Group4PlayerProgress = {
          ...prog,
          solvedGroups,
          remainingWords,
          finished: solvedAll,
          won: solvedAll,
          score,
          lastFeedback: "correct"
        };
        return finalizeMatchIfDone({
          ...state,
          progress: { ...state.progress, [playerId]: nextProg },
          lastEvent: solvedAll
            ? "Solved all 4 groups!"
            : `Found group: ${matched.title}!`
        });
      }

      const isOneAway = unsolvedGroups.some(
        (g) => g.words.filter((w) => selectedSet.has(w)).length === 3
      );
      const mistakes = prog.mistakes + 1;
      const outOfLives = mistakes >= prog.maxMistakes;
      const score = prog.solvedGroups.length * 100;

      const nextProg: Group4PlayerProgress = {
        ...prog,
        mistakes,
        finished: outOfLives,
        won: false,
        score,
        lastFeedback: isOneAway ? "one_away" : "incorrect"
      };
      return finalizeMatchIfDone({
        ...state,
        progress: { ...state.progress, [playerId]: nextProg },
        lastEvent: isOneAway ? "One away!" : "Not a group — keep searching."
      });
    }

    return state;
  },

  onTimeout(state): Group4MasterState {
    if (state.phase === "match_over") return state;
    const nextProgress: Record<string, Group4PlayerProgress> = {};
    for (const pid of state.playerOrder) {
      const p = state.progress[pid]!;
      nextProgress[pid] = p.finished ? p : { ...p, finished: true };
    }
    return finalizeMatchIfDone({ ...state, progress: nextProgress });
  },

  sanitizeForPlayer(state, viewerId): Group4PublicState {
    const leaderboard = state.playerOrder
      .map((pid) => {
        const p = state.progress[pid]!;
        return {
          playerId: pid,
          solvedCount: p.solvedGroups.length,
          mistakes: p.mistakes,
          finished: p.finished,
          won: p.won,
          score: p.score
        };
      })
      .sort((a, b) => b.score - a.score || a.mistakes - b.mistakes);

    return {
      game: "group4",
      config: state.config,
      phase: state.phase,
      playerOrder: state.playerOrder,
      puzzleId: state.puzzle.id,
      myProgress: state.progress[viewerId] ?? null,
      leaderboard,
      revealedGroups:
        state.phase === "match_over" ? state.puzzle.groups : null,
      winnerIds: state.winnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): Group4Action | null {
    const prog = state.progress[botId];
    if (!prog || prog.finished) return null;

    const solvedIds = new Set(prog.solvedGroups.map((g) => g.id));
    const remainingGroups = state.puzzle.groups.filter((g) => !solvedIds.has(g.id));
    if (remainingGroups.length === 0) return null;

    // 70% accuracy so bots challenge human players fairly
    if (cryptoRandomInt(10) < 7) {
      return { type: "submit_group", words: [...remainingGroups[0]!.words] };
    }
    const shuffled = cryptoShuffle([...prog.remainingWords]);
    return { type: "submit_group", words: shuffled.slice(0, 4) };
  },

  getBotDelayMs: () => 2200,
  getActiveTurnPlayerIds: (state) =>
    state.phase === "playing"
      ? state.playerOrder.filter((id) => !state.progress[id]?.finished)
      : [],
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
