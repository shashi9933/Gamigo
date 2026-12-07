import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import type {
  GarticAction,
  GarticBook,
  GarticConfig,
  GarticMasterState,
  GarticPublicState
} from "./types";

export const defaultGarticConfig: GarticConfig = {
  totalSteps: 3
};

const QUICK_PROMPTS = [
  "A penguin riding a skateboard",
  "A wizard making pizza",
  "An astronaut eating tacos",
  "A pirate chasing a chicken",
  "A robot walking a dragon",
  "A cat DJing at a club",
  "A ninja baking cupcakes",
  "A dinosaur playing tennis",
  "An octopus driving a taxi",
  "A snowman at the beach",
  "A frog wearing a gold crown",
  "A shark brushing its teeth"
];

function assignedBookIdx(playerIdx: number, step: number, count: number): number {
  return (playerIdx + step) % count;
}

function advanceStepOrFinish(state: GarticMasterState): GarticMasterState {
  const nextStep = state.currentStep + 1;
  if (nextStep >= state.maxSteps) {
    return {
      ...state,
      phase: "reveal",
      currentStep: nextStep,
      submittedIds: [],
      revealBookIndex: 0,
      lastEvent: "Draw Chain complete! Viewing the hilarious transformations!"
    };
  }
  const nextPhase = nextStep % 2 === 1 ? "drawing" : "guessing";
  return {
    ...state,
    phase: nextPhase,
    currentStep: nextStep,
    submittedIds: [],
    lastEvent:
      nextPhase === "drawing"
        ? `Step ${nextStep + 1}: Draw the prompt you received!`
        : `Step ${nextStep + 1}: Guess what the drawing shows!`
  };
}

export const garticModule: GameModule<
  GarticMasterState,
  GarticAction,
  GarticConfig,
  GarticPublicState
> = {
  id: "gartic",
  minPlayers: 2,
  maxPlayers: 10,
  defaultConfig: defaultGarticConfig,

  init(players: Player[], config: GarticConfig): GarticMasterState {
    const active = players.filter((p) => !p.isSpectator);
    const playerOrder = cryptoShuffle(active.map((p) => p.id));
    const maxSteps = config?.totalSteps === 4 && playerOrder.length >= 4 ? 4 : 3;

    const books: GarticBook[] = playerOrder.map((ownerId) => ({
      ownerId,
      entries: []
    }));
    const scores: Record<string, number> = {};
    for (const pid of playerOrder) scores[pid] = 0;

    return {
      phase: "writing",
      config: { totalSteps: maxSteps === 4 ? 4 : 3 },
      playerOrder,
      currentStep: 0,
      maxSteps,
      books,
      submittedIds: [],
      revealBookIndex: 0,
      favoriteVotes: {},
      scores,
      winnerIds: [],
      lastEvent: "Step 1: Everyone write a funny secret sentence!"
    };
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) return "Spectators cannot act.";
    if (state.phase === "match_over") return "Match over.";

    if (action.type === "next_reveal") {
      return state.phase === "reveal" ? null : "Not in reveal showcase.";
    }
    if (action.type === "vote_favorite") {
      if (state.phase !== "reveal") return "Vote during the reveal showcase.";
      if (action.bookIndex < 0 || action.bookIndex >= state.books.length) return "Invalid book.";
      return null;
    }

    if (state.submittedIds.includes(playerId)) return "Already submitted for this step.";

    if (action.type === "submit_prompt") {
      if (state.phase !== "writing") return "Not in writing step.";
      if (!action.text.trim()) return "Write a prompt first.";
      return null;
    }
    if (action.type === "submit_drawing") {
      if (state.phase !== "drawing") return "Not in drawing step.";
      return null;
    }
    if (action.type === "submit_guess") {
      if (state.phase !== "guessing") return "Not in guessing step.";
      if (!action.text.trim()) return "Enter your guess first.";
      return null;
    }

    return "Unknown Draw Chain action.";
  },

  applyAction(state, playerId, action): GarticMasterState {
    if (action.type === "vote_favorite") {
      const nextVotes = { ...state.favoriteVotes, [playerId]: action.bookIndex };
      return {
        ...state,
        favoriteVotes: nextVotes,
        lastEvent: "Vote cast for favorite Draw Chain!"
      };
    }

    if (action.type === "next_reveal") {
      const nextIdx = state.revealBookIndex + 1;
      if (nextIdx >= state.books.length) {
        const nextScores = { ...state.scores };
        for (const [_, bIdx] of Object.entries(state.favoriteVotes)) {
          const book = state.books[bIdx];
          if (book) {
            nextScores[book.ownerId] = (nextScores[book.ownerId] ?? 0) + 50;
          }
        }
        const maxScore = Math.max(...Object.values(nextScores));
        const winners = state.playerOrder.filter((id) => (nextScores[id] ?? 0) === maxScore);
        return {
          ...state,
          phase: "match_over",
          scores: nextScores,
          winnerIds: winners,
          lastEvent: `Draw Chain finale complete!`
        };
      }
      return {
        ...state,
        revealBookIndex: nextIdx,
        lastEvent: `Showing Chain #${nextIdx + 1} of ${state.books.length}`
      };
    }

    const pIdx = state.playerOrder.indexOf(playerId);
    const bookIdx = assignedBookIdx(pIdx, state.currentStep, state.books.length);
    const nextBooks = state.books.map((b, i) => {
      if (i !== bookIdx) return b;
      const entry =
        action.type === "submit_prompt"
          ? { step: state.currentStep, kind: "prompt" as const, authorId: playerId, text: action.text.trim().slice(0, 60) }
          : action.type === "submit_drawing"
            ? { step: state.currentStep, kind: "drawing" as const, authorId: playerId, strokes: action.strokes.slice(0, 80) }
            : { step: state.currentStep, kind: "guess" as const, authorId: playerId, text: action.text.trim().slice(0, 60) };
      return { ...b, entries: [...b.entries, entry] };
    });

    const nextScores = { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + 25 };
    const nextSubmitted = [...state.submittedIds, playerId];
    const updated: GarticMasterState = {
      ...state,
      books: nextBooks,
      submittedIds: nextSubmitted,
      scores: nextScores
    };

    if (nextSubmitted.length >= state.playerOrder.length) {
      return advanceStepOrFinish(updated);
    }

    return {
      ...updated,
      lastEvent: `${nextSubmitted.length}/${state.playerOrder.length} submitted!`
    };
  },

  onTimeout(state): GarticMasterState {
    if (state.phase === "match_over") return state;
    if (state.phase === "reveal") {
      return this.applyAction(state, state.playerOrder[0]!, { type: "next_reveal" });
    }

    // Auto-fill anyone missing
    let cur = state;
    for (const pid of state.playerOrder) {
      if (cur.submittedIds.includes(pid)) continue;
      if (cur.phase === "writing") {
        cur = this.applyAction(cur, pid, {
          type: "submit_prompt",
          text: QUICK_PROMPTS[cryptoRandomInt(QUICK_PROMPTS.length)]!
        });
      } else if (cur.phase === "drawing") {
        cur = this.applyAction(cur, pid, {
          type: "submit_drawing",
          strokes: [{ color: "#FFD43B", size: 5, points: [[0.2, 0.2], [0.8, 0.8]] }]
        });
      } else if (cur.phase === "guessing") {
        cur = this.applyAction(cur, pid, { type: "submit_guess", text: "Mystery sketch!" });
      }
    }
    return cur;
  },

  sanitizeForPlayer(state, viewerId): GarticPublicState {
    const pIdx = state.playerOrder.indexOf(viewerId);
    const assignedBookIndex =
      pIdx >= 0 ? assignedBookIdx(pIdx, state.currentStep, state.books.length) : 0;
    const assignedBook = state.books[assignedBookIndex];
    const assignedInput =
      assignedBook && assignedBook.entries.length > 0
        ? assignedBook.entries[assignedBook.entries.length - 1]!
        : null;

    return {
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      currentStep: state.currentStep,
      maxSteps: state.maxSteps,
      hasSubmitted: state.submittedIds.includes(viewerId),
      submittedCount: state.submittedIds.length,
      assignedBookIndex,
      assignedInput: state.phase === "writing" ? null : assignedInput,
      revealBooks: state.phase === "reveal" || state.phase === "match_over" ? state.books : null,
      revealBookIndex: state.revealBookIndex,
      favoriteVotes: state.favoriteVotes,
      scores: state.scores,
      winnerIds: state.winnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): GarticAction | null {
    if (state.phase === "match_over" || state.phase === "reveal") return null;
    if (state.submittedIds.includes(botId)) return null;
    if (state.phase === "writing") {
      return {
        type: "submit_prompt",
        text: QUICK_PROMPTS[cryptoRandomInt(QUICK_PROMPTS.length)]!
      };
    }
    if (state.phase === "drawing") {
      return {
        type: "submit_drawing",
        strokes: [
          { color: "#38BDF8", size: 6, points: [[0.25, 0.65], [0.5, 0.28], [0.75, 0.65]] },
          { color: "#FFD43B", size: 6, points: [[0.3, 0.45], [0.7, 0.45]] }
        ]
      };
    }
    return {
      type: "submit_guess",
      text: QUICK_PROMPTS[cryptoRandomInt(QUICK_PROMPTS.length)]!
    };
  },

  getBotDelayMs: () => 1800,
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
