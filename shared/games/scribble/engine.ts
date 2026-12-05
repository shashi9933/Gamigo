import type { GameModule, Player } from "../../engine";
import { cryptoRandomId, cryptoRandomInt } from "../../random";
import type {
  ScribbleAction,
  ScribbleConfig,
  ScribbleGuessFeedItem,
  ScribblePublicState,
  ScribbleStroke
} from "./types";
import { pickScribbleChoices } from "./words";

export interface ScribbleMasterState {
  phase: "choosing_word" | "drawing" | "turn_over" | "match_over";
  config: ScribbleConfig;
  roundNumber: number;
  turnInRound: number;
  playerOrder: string[];
  drawerIndex: number;
  wordChoices: string[];
  secretWord: string;
  usedWords: string[];
  revealedIndices: number[];
  strokes: ScribbleStroke[];
  guessFeed: ScribbleGuessFeedItem[];
  scores: Record<string, number>;
  guessedPlayerIds: string[];
  matchWinnerIds: string[];
  lastEvent: string | null;
}

export const defaultScribbleConfig: ScribbleConfig = {
  rounds: 2,
  wordCategory: "all",
  wordDifficulty: "easy",
  hintsEnabled: true,
  customWordAllowed: true
};

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
    }
  }
  return dp[m]![n]!;
}

export function buildHintMask(word: string, revealedIndices: number[]): string {
  if (!word) return "";
  return word
    .split("")
    .map((ch, idx) => {
      if (ch === " ") return "  ";
      return revealedIndices.includes(idx) ? ch.toUpperCase() : "_";
    })
    .join(" ");
}

function startTurn(
  playerOrder: string[],
  config: ScribbleConfig,
  roundNumber: number,
  turnInRound: number,
  drawerIndex: number,
  scores: Record<string, number>,
  usedWords: string[]
): ScribbleMasterState {
  const wordChoices = pickScribbleChoices(
    config.wordCategory,
    config.wordDifficulty,
    usedWords,
    3
  );
  return {
    phase: "choosing_word",
    config: { ...config },
    roundNumber,
    turnInRound,
    playerOrder,
    drawerIndex,
    wordChoices,
    secretWord: "",
    usedWords,
    revealedIndices: [],
    strokes: [],
    guessFeed: [],
    scores,
    guessedPlayerIds: [],
    matchWinnerIds: [],
    lastEvent: `Round ${roundNumber}: Drawer is choosing a word!`
  };
}

function advanceTurnOrFinish(state: ScribbleMasterState): ScribbleMasterState {
  const nextTurnInRound = state.turnInRound + 1;
  if (nextTurnInRound < state.playerOrder.length) {
    return startTurn(
      state.playerOrder,
      state.config,
      state.roundNumber,
      nextTurnInRound,
      (state.drawerIndex + 1) % state.playerOrder.length,
      state.scores,
      state.usedWords
    );
  }
  const nextRound = state.roundNumber + 1;
  if (nextRound <= state.config.rounds) {
    return startTurn(
      state.playerOrder,
      state.config,
      nextRound,
      0,
      0,
      state.scores,
      state.usedWords
    );
  }
  const maxScore = Math.max(...Object.values(state.scores));
  const winners = state.playerOrder.filter((id) => (state.scores[id] ?? 0) === maxScore);
  return {
    ...state,
    phase: "match_over",
    matchWinnerIds: winners,
    lastEvent: `Match finished! Top score: ${maxScore} pts`
  };
}

export const scribbleModule: GameModule<
  ScribbleMasterState,
  ScribbleAction,
  ScribbleConfig,
  ScribblePublicState
> = {
  id: "scribble",
  minPlayers: 2,
  maxPlayers: 10,
  defaultConfig: defaultScribbleConfig,

  init(players: Player[], config: ScribbleConfig): ScribbleMasterState {
    const active = players.filter((p) => !p.isSpectator);
    const playerOrder = active.map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const pid of playerOrder) scores[pid] = 0;
    const seedUsed = ((config as { _exclude?: string[] })?._exclude ?? []).map((w) =>
      w.toLowerCase()
    );
    const cleanConfig: ScribbleConfig = {
      rounds: config.rounds,
      wordCategory: config.wordCategory,
      wordDifficulty: config.wordDifficulty,
      hintsEnabled: config.hintsEnabled,
      customWordAllowed: config.customWordAllowed
    };
    return startTurn(playerOrder, cleanConfig, 1, 0, 0, scores, seedUsed);
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) return "Spectators cannot act.";
    const drawerId = state.playerOrder[state.drawerIndex]!;

    if (action.type === "next_turn") {
      return state.phase === "turn_over" ? null : "Turn is not over.";
    }

    if (action.type === "choose_word") {
      if (state.phase !== "choosing_word") return "Not choosing a word right now.";
      if (playerId !== drawerId) return "Only the drawer can choose the word.";
      const clean = action.word.trim().toLowerCase();
      if (clean.length < 2 || clean.length > 24 || !/^[a-z ]+$/.test(clean)) {
        return "Word must be 2–24 letters.";
      }
      if (!action.isCustom && !state.wordChoices.includes(clean)) {
        return "Invalid word choice.";
      }
      if (action.isCustom && !state.config.customWordAllowed) {
        return "Custom words are disabled.";
      }
      return null;
    }

    if (
      action.type === "draw_stroke" ||
      action.type === "undo_stroke" ||
      action.type === "clear_canvas"
    ) {
      if (state.phase !== "drawing") return "Canvas is locked.";
      if (playerId !== drawerId) return "Only the drawer can draw.";
      if (action.type === "draw_stroke" && action.stroke.points.length === 0) {
        return "Empty stroke.";
      }
      return null;
    }

    if (action.type === "submit_guess") {
      if (state.phase !== "drawing") return "Not accepting guesses right now.";
      if (playerId === drawerId) return "Drawer cannot guess.";
      if (state.guessedPlayerIds.includes(playerId)) {
        return "You already guessed the word!";
      }
      if (!action.guess.trim()) return "Guess cannot be empty.";
      return null;
    }

    return "Unknown Scribble action.";
  },

  applyAction(state, playerId, action): ScribbleMasterState {
    if (action.type === "next_turn") {
      return advanceTurnOrFinish(state);
    }

    if (action.type === "choose_word") {
      const secret = action.word.trim().toLowerCase();
      return {
        ...state,
        phase: "drawing",
        secretWord: secret,
        usedWords: [...state.usedWords, secret],
        wordChoices: [],
        lastEvent: "Word chosen! Start drawing!"
      };
    }

    if (action.type === "draw_stroke") {
      const cappedPoints = action.stroke.points.slice(0, 400);
      return {
        ...state,
        strokes: [...state.strokes.slice(-180), { ...action.stroke, points: cappedPoints }]
      };
    }

    if (action.type === "undo_stroke") {
      return {
        ...state,
        strokes: state.strokes.slice(0, -1)
      };
    }

    if (action.type === "clear_canvas") {
      return {
        ...state,
        strokes: []
      };
    }

    if (action.type === "submit_guess") {
      const cleanGuess = action.guess.trim().toLowerCase();
      const target = state.secretWord.toLowerCase();
      const drawerId = state.playerOrder[state.drawerIndex]!;

      if (cleanGuess === target) {
        const order = state.guessedPlayerIds.length;
        const guesserPoints = Math.max(100, 300 - order * 40);
        const drawerBonus = 75;
        const nextGuessed = [...state.guessedPlayerIds, playerId];
        const nextScores = {
          ...state.scores,
          [playerId]: (state.scores[playerId] ?? 0) + guesserPoints,
          [drawerId]: (state.scores[drawerId] ?? 0) + drawerBonus
        };
        const feedItem: ScribbleGuessFeedItem = {
          id: cryptoRandomId(8),
          playerId,
          text: `Guessed the word! (+${guesserPoints})`,
          kind: "correct"
        };

        const nonDrawers = state.playerOrder.filter((id) => id !== drawerId);
        const allGuessed = nonDrawers.every((id) => nextGuessed.includes(id));

        return {
          ...state,
          phase: allGuessed ? "turn_over" : "drawing",
          scores: nextScores,
          guessedPlayerIds: nextGuessed,
          guessFeed: [...state.guessFeed.slice(-29), feedItem],
          lastEvent: allGuessed
            ? `Everyone guessed "${state.secretWord.toUpperCase()}"!`
            : `Player guessed correctly!`
        };
      }

      const isClose =
        cleanGuess.length >= 3 &&
        Math.abs(cleanGuess.length - target.length) <= 1 &&
        levenshtein(cleanGuess, target) === 1;

      const feedItem: ScribbleGuessFeedItem = {
        id: cryptoRandomId(8),
        playerId,
        text: isClose ? `${action.guess.trim()} (Close!)` : action.guess.trim(),
        kind: isClose ? "close" : "guess"
      };

      // Optionally reveal 1 hint letter after several wrong guesses
      let nextRevealed = state.revealedIndices;
      if (
        state.config.hintsEnabled &&
        state.guessFeed.length > 0 &&
        state.guessFeed.length % 4 === 0 &&
        nextRevealed.length < Math.max(1, Math.floor(target.length / 3))
      ) {
        const hiddenPositions = target
          .split("")
          .map((ch, idx) => (ch !== " " && !nextRevealed.includes(idx) ? idx : -1))
          .filter((idx) => idx !== -1);
        if (hiddenPositions.length > 1) {
          const pick = hiddenPositions[cryptoRandomInt(hiddenPositions.length)]!;
          nextRevealed = [...nextRevealed, pick];
        }
      }

      return {
        ...state,
        revealedIndices: nextRevealed,
        guessFeed: [...state.guessFeed.slice(-29), feedItem]
      };
    }

    return state;
  },

  onTimeout(state): ScribbleMasterState {
    if (state.phase === "choosing_word") {
      const autoWord = state.wordChoices[0] ?? "apple";
      return scribbleModule.applyAction(state, state.playerOrder[state.drawerIndex]!, {
        type: "choose_word",
        word: autoWord
      });
    }
    if (state.phase === "drawing") {
      return {
        ...state,
        phase: "turn_over",
        lastEvent: `Time's up! Word was "${state.secretWord.toUpperCase()}".`
      };
    }
    if (state.phase === "turn_over") {
      return advanceTurnOrFinish(state);
    }
    return state;
  },

  sanitizeForPlayer(state, viewerId): ScribblePublicState {
    const drawerId = state.playerOrder[state.drawerIndex]!;
    const isEnded = state.phase === "turn_over" || state.phase === "match_over";
    const canSeeSecret =
      viewerId === drawerId ||
      state.guessedPlayerIds.includes(viewerId) ||
      isEnded;

    return {
      phase: state.phase,
      config: state.config,
      roundNumber: state.roundNumber,
      turnInRound: state.turnInRound,
      playerOrder: state.playerOrder,
      drawerId,
      wordChoices:
        state.phase === "choosing_word" && viewerId === drawerId
          ? state.wordChoices
          : null,
      secretWord: canSeeSecret && state.secretWord ? state.secretWord : null,
      hintMask: buildHintMask(state.secretWord, state.revealedIndices),
      wordLength: state.secretWord.length,
      strokes: state.strokes,
      guessFeed: state.guessFeed,
      scores: state.scores,
      guessedPlayerIds: state.guessedPlayerIds,
      matchWinnerIds: state.matchWinnerIds,
      lastEvent: state.lastEvent
    };
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase === "choosing_word") {
      const d = state.playerOrder[state.drawerIndex];
      return d ? [d] : [];
    }
    if (state.phase === "drawing") {
      const drawerId = state.playerOrder[state.drawerIndex];
      return state.playerOrder.filter(
        (id) => id !== drawerId && !state.guessedPlayerIds.includes(id)
      );
    }
    return [];
  },

  getBotAction(state, botId): ScribbleAction | null {
    const drawerId = state.playerOrder[state.drawerIndex];
    if (state.phase === "choosing_word" && botId === drawerId) {
      return {
        type: "choose_word",
        word: state.wordChoices[0] ?? "crown"
      };
    }
    if (state.phase === "drawing" && botId === drawerId && state.strokes.length < 3) {
      // Bot draws a playful geometric doodle
      const doodles: ScribbleStroke[] = [
        {
          id: cryptoRandomId(6),
          color: "#FFD43B",
          size: 6,
          points: [
            [0.3, 0.3],
            [0.7, 0.3],
            [0.7, 0.7],
            [0.3, 0.7],
            [0.3, 0.3]
          ]
        },
        {
          id: cryptoRandomId(6),
          color: "#FF9E24",
          size: 6,
          points: [
            [0.25, 0.32],
            [0.5, 0.14],
            [0.75, 0.32]
          ]
        },
        {
          id: cryptoRandomId(6),
          color: "#56B4E9",
          size: 6,
          points: [
            [0.45, 0.5],
            [0.55, 0.5],
            [0.55, 0.7],
            [0.45, 0.7]
          ]
        }
      ];
      return { type: "draw_stroke", stroke: doodles[state.strokes.length]! };
    }
    return null;
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerIds;
  }
};
