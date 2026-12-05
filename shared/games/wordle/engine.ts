import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt } from "../../random";
import type {
  TileMark,
  WordleAction,
  WordleConfig,
  WordleGuess,
  WordlePublicPlayer,
  WordlePublicState
} from "./types";
import { getSolutionPool, isValidGuessWord, pickSolution } from "./words";

export interface WordlePlayerState {
  playerId: string;
  guesses: WordleGuess[];
  solved: boolean;
  solvedAtOrder: number | null;
  failed: boolean;
  eliminated: boolean;
  hp: number;
  roundWins: number;
}

export interface WordleMasterState {
  phase: "awaiting_word" | "playing" | "round_over" | "match_over";
  config: WordleConfig;
  roundNumber: number;
  usedWords: string[];
  secretWord: string;
  setterId: string | null;
  setterIndex: number;
  clue: string | null;
  playerOrder: string[];
  botIds: string[];
  players: Record<string, WordlePlayerState>;
  sharedGuesses: WordleGuess[];
  coopTurnIndex: number;
  solveCounter: number;
  roundWinnerIds: string[];
  matchWinnerIds: string[];
  lastEvent: string | null;
}

export const defaultWordleConfig: WordleConfig = {
  mode: "race",
  wordLength: 5,
  maxGuesses: 6,
  bestOf: 1,
  hardMode: false,
  blindMode: false
};

/**
 * Exact two-pass Wordle duplicate-letter scoring.
 */
export function scoreGuess(guess: string, solution: string): TileMark[] {
  const g = guess.toUpperCase();
  const s = solution.toUpperCase();
  const len = s.length;
  const marks: TileMark[] = new Array(len).fill("absent");
  const remaining: Record<string, number> = {};

  for (let i = 0; i < len; i++) {
    const sc = s[i]!;
    if (g[i] === sc) {
      marks[i] = "correct";
    } else {
      remaining[sc] = (remaining[sc] ?? 0) + 1;
    }
  }

  for (let i = 0; i < len; i++) {
    if (marks[i] === "correct") continue;
    const gc = g[i]!;
    const count = remaining[gc] ?? 0;
    if (count > 0) {
      marks[i] = "present";
      remaining[gc] = count - 1;
    }
  }

  return marks;
}

export function validateHardMode(guess: string, previousGuesses: WordleGuess[]): string | null {
  if (previousGuesses.length === 0) return null;
  const last = previousGuesses[previousGuesses.length - 1]!;
  const g = guess.toUpperCase();

  for (let i = 0; i < last.word.length; i++) {
    if (last.marks[i] === "correct" && g[i] !== last.word[i]) {
      return `Hard Mode: Position ${i + 1} must be ${last.word[i]}`;
    }
  }

  const requiredCounts: Record<string, number> = {};
  for (let i = 0; i < last.word.length; i++) {
    if (last.marks[i] === "correct" || last.marks[i] === "present") {
      const ch = last.word[i]!;
      requiredCounts[ch] = (requiredCounts[ch] ?? 0) + 1;
    }
  }

  const guessCounts: Record<string, number> = {};
  for (const ch of g) {
    guessCounts[ch] = (guessCounts[ch] ?? 0) + 1;
  }

  for (const [ch, req] of Object.entries(requiredCounts)) {
    if ((guessCounts[ch] ?? 0) < req) {
      return `Hard Mode: Guess must contain ${ch}${req > 1 ? ` (x${req})` : ""}`;
    }
  }

  return null;
}

function pickNextSetterId(
  playerOrder: string[],
  botIds: string[],
  startIndex: number
): { setterId: string | null; setterIndex: number } {
  const humans = playerOrder.filter((id) => !botIds.includes(id));
  if (humans.length === 0) return { setterId: null, setterIndex: 0 };
  const idx = startIndex % humans.length;
  return { setterId: humans[idx]!, setterIndex: idx };
}

function createRoundPlayers(
  prev: Record<string, WordlePlayerState> | null,
  playerOrder: string[]
): Record<string, WordlePlayerState> {
  const out: Record<string, WordlePlayerState> = {};
  for (const pid of playerOrder) {
    const old = prev?.[pid];
    out[pid] = {
      playerId: pid,
      guesses: [],
      solved: false,
      solvedAtOrder: null,
      failed: false,
      eliminated: old?.eliminated ?? false,
      hp: old ? (old.eliminated ? 0 : 100) : 100,
      roundWins: old?.roundWins ?? 0
    };
  }
  return out;
}

function finishRound(state: WordleMasterState, reason: string): WordleMasterState {
  const nextPlayers: Record<string, WordlePlayerState> = { ...state.players };
  let winnerIds: string[] = [];

  if (state.config.mode === "coop") {
    const solved = state.sharedGuesses.some((g) => g.marks.every((m) => m === "correct"));
    if (solved) {
      winnerIds = state.playerOrder.filter((id) => !nextPlayers[id]?.eliminated);
      for (const id of winnerIds) {
        nextPlayers[id] = { ...nextPlayers[id]!, solved: true, roundWins: nextPlayers[id]!.roundWins + 1 };
      }
    }
  } else {
    const guessers = state.playerOrder.filter(
      (id) => id !== state.setterId && !nextPlayers[id]!.eliminated
    );
    const solvers = guessers
      .filter((id) => nextPlayers[id]!.solved)
      .sort((a, b) => {
        const ga = nextPlayers[a]!.guesses.length;
        const gb = nextPlayers[b]!.guesses.length;
        if (ga !== gb) return ga - gb;
        return (nextPlayers[a]!.solvedAtOrder ?? 999) - (nextPlayers[b]!.solvedAtOrder ?? 999);
      });

    if (solvers.length > 0) {
      const topId = solvers[0]!;
      winnerIds = [topId];
      nextPlayers[topId] = {
        ...nextPlayers[topId]!,
        roundWins: nextPlayers[topId]!.roundWins + 1
      };
    } else if (state.config.mode === "custom_setter" && state.setterId && nextPlayers[state.setterId]) {
      winnerIds = [state.setterId];
      nextPlayers[state.setterId] = {
        ...nextPlayers[state.setterId]!,
        roundWins: nextPlayers[state.setterId]!.roundWins + 1
      };
    }

    if (state.config.mode === "royale" && guessers.length > 1) {
      // Eliminate slowest solver or anyone who failed/has lowest HP
      const rankedWorst = [...guessers].sort((a, b) => {
        const pa = nextPlayers[a]!;
        const pb = nextPlayers[b]!;
        if (pa.solved !== pb.solved) return pa.solved ? 1 : -1; // unsolved is worse
        if (!pa.solved && pa.hp !== pb.hp) return pa.hp - pb.hp;
        if (pa.guesses.length !== pb.guesses.length) return pb.guesses.length - pa.guesses.length;
        return (pb.solvedAtOrder ?? 0) - (pa.solvedAtOrder ?? 0);
      });
      const toEliminate = rankedWorst[0];
      if (toEliminate && toEliminate !== winnerIds[0]) {
        nextPlayers[toEliminate] = { ...nextPlayers[toEliminate]!, eliminated: true, hp: 0 };
      }
    }
  }

  // Check if match is over
  const activeSurvivors = state.playerOrder.filter((id) => !nextPlayers[id]!.eliminated);
  const targetWins = Math.ceil(state.config.bestOf / 2);
  const topScorerIds = state.playerOrder.filter((id) => nextPlayers[id]!.roundWins >= targetWins);

  let matchOver = false;
  let matchWinnerIds: string[] = [];

  if (state.config.mode === "royale") {
    if (activeSurvivors.length <= 1 || state.roundNumber >= state.config.bestOf) {
      matchOver = true;
      matchWinnerIds =
        activeSurvivors.length === 1
          ? activeSurvivors
          : winnerIds.length > 0
            ? winnerIds
            : activeSurvivors;
    }
  } else if (
    topScorerIds.length > 0 ||
    state.roundNumber >= state.config.bestOf
  ) {
    matchOver = true;
    if (topScorerIds.length > 0) {
      matchWinnerIds = topScorerIds;
    } else {
      const maxWins = Math.max(...state.playerOrder.map((id) => nextPlayers[id]!.roundWins));
      matchWinnerIds = maxWins > 0 ? state.playerOrder.filter((id) => nextPlayers[id]!.roundWins === maxWins) : winnerIds;
    }
  }

  return {
    ...state,
    phase: matchOver ? "match_over" : "round_over",
    players: nextPlayers,
    roundWinnerIds: winnerIds,
    matchWinnerIds,
    lastEvent: reason
  };
}

function startNextRoundState(state: WordleMasterState): WordleMasterState {
  const nextRound = state.roundNumber + 1;
  const nextPlayers = createRoundPlayers(state.players, state.playerOrder);
  if (state.config.mode === "custom_setter") {
    const setter = pickNextSetterId(state.playerOrder, state.botIds, state.setterIndex + 1);
    if (setter.setterId) {
      return {
        ...state,
        phase: "awaiting_word",
        roundNumber: nextRound,
        secretWord: "",
        setterId: setter.setterId,
        setterIndex: setter.setterIndex,
        clue: null,
        players: nextPlayers,
        sharedGuesses: [],
        coopTurnIndex: 0,
        solveCounter: 0,
        roundWinnerIds: [],
        lastEvent: `Round ${nextRound}: Waiting for setter to pick a secret word.`
      };
    }
  }

  const word = pickSolution(state.config.wordLength, state.usedWords);
  return {
    ...state,
    phase: "playing",
    roundNumber: nextRound,
    usedWords: [...state.usedWords, word],
    secretWord: word,
    setterId: null,
    clue: null,
    players: nextPlayers,
    sharedGuesses: [],
    coopTurnIndex: 0,
    solveCounter: 0,
    roundWinnerIds: [],
    lastEvent: `Round ${nextRound} started!`
  };
}

export const wordleModule: GameModule<
  WordleMasterState,
  WordleAction,
  WordleConfig,
  WordlePublicState
> = {
  id: "wordle",
  minPlayers: 1,
  maxPlayers: 10,
  defaultConfig: defaultWordleConfig,

  init(players: Player[], config: WordleConfig): WordleMasterState {
    const active = players.filter((p) => !p.isSpectator);
    const playerOrder = active.map((p) => p.id);
    const botIds = active.filter((p) => p.isBot).map((p) => p.id);
    const roundPlayers = createRoundPlayers(null, playerOrder);

    const seedUsedWords = ((config as { _exclude?: string[] })?._exclude ?? []).map((w) =>
      w.toUpperCase()
    );
    const cleanConfig: WordleConfig = {
      mode: config.mode,
      wordLength: config.wordLength,
      maxGuesses: config.maxGuesses,
      bestOf: config.bestOf,
      hardMode: config.hardMode,
      blindMode: config.blindMode
    };

    if (config.mode === "custom_setter") {
      const setter = pickNextSetterId(playerOrder, botIds, 0);
      if (setter.setterId) {
        return {
          phase: "awaiting_word",
          config: cleanConfig,
          roundNumber: 1,
          usedWords: seedUsedWords,
          secretWord: "",
          setterId: setter.setterId,
          setterIndex: setter.setterIndex,
          clue: null,
          playerOrder,
          botIds,
          players: roundPlayers,
          sharedGuesses: [],
          coopTurnIndex: 0,
          solveCounter: 0,
          roundWinnerIds: [],
          matchWinnerIds: [],
          lastEvent: "Waiting for word setter to choose a secret word."
        };
      }
    }

    const secretWord = pickSolution(config.wordLength, seedUsedWords);
    return {
      phase: "playing",
      config: cleanConfig,
      roundNumber: 1,
      usedWords: [...seedUsedWords, secretWord],
      secretWord,
      setterId: null,
      setterIndex: 0,
      clue: null,
      playerOrder,
      botIds,
      players: roundPlayers,
      sharedGuesses: [],
      coopTurnIndex: 0,
      solveCounter: 0,
      roundWinnerIds: [],
      matchWinnerIds: [],
      lastEvent: "Match started! Crack the word."
    };
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) {
      return "Only seated players can act.";
    }

    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round is not over yet.";
      return null;
    }

    if (action.type === "set_custom_word") {
      if (state.phase !== "awaiting_word") return "Not waiting for a custom word.";
      if (state.setterId !== playerId) return "Only the designated setter can set the word.";
      const clean = action.word.trim().toUpperCase();
      if (clean.length !== state.config.wordLength || !/^[A-Z]+$/.test(clean)) {
        return `Word must be exactly ${state.config.wordLength} letters (A-Z).`;
      }
      return null;
    }

    if (action.type === "submit_guess") {
      if (state.phase !== "playing") return "Game is not currently accepting guesses.";
      const pState = state.players[playerId];
      if (!pState || pState.eliminated) return "You are eliminated.";
      if (state.setterId === playerId) return "The word setter cannot guess their own word.";

      const guess = action.guess.trim().toUpperCase();
      if (guess.length !== state.config.wordLength) {
        return `Guess must be ${state.config.wordLength} letters.`;
      }
      if (!/^[A-Z]+$/.test(guess)) {
        return "Only letters A-Z are allowed.";
      }
      if (!isValidGuessWord(guess, state.config.wordLength) && guess !== state.secretWord) {
        return "Not in word list.";
      }

      if (state.config.mode === "coop") {
        const turnPlayerId = state.playerOrder[state.coopTurnIndex % state.playerOrder.length];
        if (turnPlayerId !== playerId) return "Not your turn in Co-op mode.";
        if (state.sharedGuesses.length >= state.config.maxGuesses) return "No guesses left.";
        if (state.config.hardMode) {
          return validateHardMode(guess, state.sharedGuesses);
        }
        return null;
      }

      if (pState.solved || pState.failed) return "You have already finished this round.";
      if (pState.guesses.length >= state.config.maxGuesses) return "No guesses remaining.";
      if (state.config.hardMode) {
        return validateHardMode(guess, pState.guesses);
      }
      return null;
    }

    return "Unknown Wordle action.";
  },

  applyAction(state, playerId, action): WordleMasterState {
    if (action.type === "next_round") {
      return startNextRoundState(state);
    }

    if (action.type === "set_custom_word") {
      const secretWord = action.word.trim().toUpperCase();
      const clue = action.clue?.trim() || null;
      return {
        ...state,
        phase: "playing",
        secretWord,
        usedWords: [...state.usedWords, secretWord],
        clue,
        lastEvent: clue ? `Word set! Clue: "${clue}"` : "Secret word set! Start guessing."
      };
    }

    if (action.type === "submit_guess") {
      const guess = action.guess.trim().toUpperCase();
      const marks = scoreGuess(guess, state.secretWord);
      const isSolved = marks.every((m) => m === "correct");
      const entry: WordleGuess = { word: guess, marks, playerId };

      if (state.config.mode === "coop") {
        const nextShared = [...state.sharedGuesses, entry];
        const nextTurn = (state.coopTurnIndex + 1) % state.playerOrder.length;
        const nextState: WordleMasterState = {
          ...state,
          sharedGuesses: nextShared,
          coopTurnIndex: nextTurn,
          lastEvent: isSolved ? `Team solved ${state.secretWord}!` : `${guess} submitted.`
        };
        if (isSolved) {
          return finishRound(nextState, `Co-op solved ${state.secretWord} in ${nextShared.length}!`);
        }
        if (nextShared.length >= state.config.maxGuesses) {
          return finishRound(nextState, `Out of guesses! Word was ${state.secretWord}.`);
        }
        return nextState;
      }

      const prevP = state.players[playerId]!;
      const nextGuesses = [...prevP.guesses, entry];
      const failed = !isSolved && nextGuesses.length >= state.config.maxGuesses;
      const hpDrain = isSolved ? 0 : Math.ceil(100 / state.config.maxGuesses);
      const nextHp = isSolved ? prevP.hp : Math.max(0, prevP.hp - hpDrain);
      const nextSolveCounter = isSolved ? state.solveCounter + 1 : state.solveCounter;

      const nextPlayers: Record<string, WordlePlayerState> = {
        ...state.players,
        [playerId]: {
          ...prevP,
          guesses: nextGuesses,
          solved: isSolved,
          solvedAtOrder: isSolved ? nextSolveCounter : null,
          failed,
          hp: nextHp
        }
      };

      const nextState: WordleMasterState = {
        ...state,
        players: nextPlayers,
        solveCounter: nextSolveCounter,
        lastEvent: isSolved
          ? `A player solved the word in ${nextGuesses.length}!`
          : state.lastEvent
      };

      // In race mode, first solve ends round immediately if single solver race or check if all guessers done
      const guessers = state.playerOrder.filter(
        (id) => id !== state.setterId && !nextPlayers[id]!.eliminated
      );
      const allFinished = guessers.every(
        (id) => nextPlayers[id]!.solved || nextPlayers[id]!.failed
      );

      if ((state.config.mode === "race" && isSolved) || allFinished) {
        return finishRound(
          nextState,
          isSolved
            ? `Word ${state.secretWord} solved!`
            : `Round complete! Secret word: ${state.secretWord}.`
        );
      }

      return nextState;
    }

    return state;
  },

  onTimeout(state): WordleMasterState {
    if (state.phase === "awaiting_word") {
      const secretWord = pickSolution(state.config.wordLength, state.usedWords);
      return {
        ...state,
        phase: "playing",
        secretWord,
        usedWords: [...state.usedWords, secretWord],
        clue: "Auto-picked on timeout",
        lastEvent: "Setter timed out — random word selected!"
      };
    }

    if (state.phase === "playing") {
      if (state.config.mode === "coop") {
        const nextTurn = (state.coopTurnIndex + 1) % state.playerOrder.length;
        return {
          ...state,
          coopTurnIndex: nextTurn,
          lastEvent: "Turn timed out — passed to next teammate."
        };
      }
      return finishRound(state, `Time's up! The word was ${state.secretWord}.`);
    }

    if (state.phase === "round_over") {
      return startNextRoundState(state);
    }

    return state;
  },

  sanitizeForPlayer(state, viewerId): WordlePublicState {
    const viewer = state.players[viewerId];
    const isRoundEnded = state.phase === "round_over" || state.phase === "match_over";
    const canSeeSecret =
      isRoundEnded ||
      viewerId === state.setterId ||
      Boolean(viewer && (viewer.solved || viewer.failed || viewer.eliminated));

    const publicPlayers: Record<string, WordlePublicPlayer> = {};
    for (const pid of state.playerOrder) {
      const p = state.players[pid]!;
      const showWords = pid === viewerId || isRoundEnded || state.config.mode === "coop";
      publicPlayers[pid] = {
        playerId: p.playerId,
        solved: p.solved,
        failed: p.failed,
        eliminated: p.eliminated,
        hp: p.hp,
        roundWins: p.roundWins,
        guessesUsed: state.config.mode === "coop" ? state.sharedGuesses.length : p.guesses.length,
        rows:
          state.config.mode === "coop"
            ? state.sharedGuesses.map((g) => g.marks)
            : p.guesses.map((g) => g.marks),
        ownGuesses: showWords ? (state.config.mode === "coop" ? state.sharedGuesses : p.guesses) : undefined
      };
    }

    return {
      phase: state.phase,
      config: state.config,
      roundNumber: state.roundNumber,
      setterId: state.setterId,
      clue: state.clue,
      coopTurnPlayerId:
        state.config.mode === "coop" && state.phase === "playing"
          ? state.playerOrder[state.coopTurnIndex % state.playerOrder.length] ?? null
          : null,
      sharedGuesses: state.sharedGuesses,
      players: publicPlayers,
      playerOrder: state.playerOrder,
      revealedWord: canSeeSecret && state.secretWord ? state.secretWord : null,
      roundWinnerIds: state.roundWinnerIds,
      matchWinnerIds: state.matchWinnerIds,
      lastEvent: state.lastEvent
    };
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase === "awaiting_word" && state.setterId) return [state.setterId];
    if (state.phase === "playing") {
      if (state.config.mode === "coop") {
        const id = state.playerOrder[state.coopTurnIndex % state.playerOrder.length];
        return id ? [id] : [];
      }
      return state.playerOrder.filter(
        (id) =>
          id !== state.setterId &&
          !state.players[id]?.eliminated &&
          !state.players[id]?.solved &&
          !state.players[id]?.failed
      );
    }
    return [];
  },

  getBotAction(state, botId): WordleAction | null {
    if (state.phase !== "playing") return null;
    if (state.setterId === botId) return null;
    const pState = state.players[botId];
    if (!pState || pState.eliminated || pState.solved || pState.failed) return null;

    if (state.config.mode === "coop") {
      const turnId = state.playerOrder[state.coopTurnIndex % state.playerOrder.length];
      if (turnId !== botId) return null;
    }

    const history = state.config.mode === "coop" ? state.sharedGuesses : pState.guesses;
    const pool = getSolutionPool(state.config.wordLength);
    const alreadyTried = new Set(history.map((g) => g.word));

    const candidates = pool.filter((candidate) => {
      if (alreadyTried.has(candidate)) return false;
      for (const prev of history) {
        const sim = scoreGuess(prev.word, candidate);
        if (sim.some((m, idx) => m !== prev.marks[idx])) return false;
      }
      if (state.config.hardMode && validateHardMode(candidate, history) !== null) {
        return false;
      }
      return true;
    });

    const pickFrom = candidates.length > 0 ? candidates : pool.filter((w) => !alreadyTried.has(w));
    const chosen = pickFrom[cryptoRandomInt(pickFrom.length)] ?? pool[0]!;
    return { type: "submit_guess", guess: chosen };
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerIds;
  }
};
