import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt } from "../../random";
import { generateCrosswordPuzzle } from "./puzzles";
import type {
  CrosswordAction,
  CrosswordCellFeedback,
  CrosswordClueSpec,
  CrosswordConfig,
  CrosswordPublicClue,
  CrosswordPublicPlayer,
  CrosswordPublicState,
  CrosswordPuzzle
} from "./types";

export interface CrosswordPlayerState {
  playerId: string;
  score: number;
  roundWins: number;
  streak: number;
  hintsUsed: number;
  finished: boolean;
  finishOrder: number | null;
  privateGrid: string[];
  solvedClueIds: string[];
  revealedCells: string[];
  lastFeedback: CrosswordCellFeedback | null;
}

export interface CrosswordMasterState {
  phase: "playing" | "round_over" | "match_over";
  config: CrosswordConfig;
  roundNumber: number;
  usedPuzzleIds: string[];
  puzzle: CrosswordPuzzle;
  boardLayout: string[];
  solutionCells: string[];
  cellNumbers: number[];
  sharedGrid: string[];
  sharedPencil: boolean[];
  cellOwners: (string | null)[];
  clueOwners: Record<string, string>;
  playerOrder: string[];
  turnIndex: number;
  solveCounter: number;
  players: Record<string, CrosswordPlayerState>;
  roundWinnerIds: string[];
  matchWinnerIds: string[];
  lastEvent: string | null;
}

export const defaultCrosswordConfig: CrosswordConfig = {
  mode: "claim",
  gridSize: 5,
  theme: "all",
  bestOf: 1,
  autoCheck: true,
  hintsAllowed: 3
};

function flattenSolution(puzzle: CrosswordPuzzle): {
  boardLayout: string[];
  solutionCells: string[];
  cellNumbers: number[];
} {
  const size = puzzle.size;
  const boardLayout: string[] = new Array(size * size).fill("#");
  const solutionCells: string[] = new Array(size * size).fill("#");
  const cellNumbers: number[] = new Array(size * size).fill(0);

  for (let r = 0; r < size; r++) {
    const rowStr = puzzle.solutionGrid[r]!;
    for (let c = 0; c < size; c++) {
      const ch = rowStr[c] ?? "#";
      const idx = r * size + c;
      if (ch >= "A" && ch <= "Z") {
        boardLayout[idx] = ".";
        solutionCells[idx] = ch;
      }
    }
  }

  for (const clue of puzzle.clues) {
    const idx = clue.row * size + clue.col;
    if (cellNumbers[idx] === 0) {
      cellNumbers[idx] = clue.number;
    }
  }

  return { boardLayout, solutionCells, cellNumbers };
}

function getClueIndices(clue: CrosswordClueSpec, size: number): number[] {
  const indices: number[] = [];
  for (let i = 0; i < clue.length; i++) {
    const r = clue.direction === "across" ? clue.row : clue.row + i;
    const c = clue.direction === "across" ? clue.col + i : clue.col;
    indices.push(r * size + c);
  }
  return indices;
}

function syncSolvedCluesForGrid(
  puzzle: CrosswordPuzzle,
  grid: string[],
  pencil: boolean[] | null,
  solutionCells: string[],
  existing: Record<string, string>,
  attributionPlayerId: string
): { nextOwners: Record<string, string>; newlySolved: CrosswordClueSpec[] } {
  const nextOwners = { ...existing };
  const newlySolved: CrosswordClueSpec[] = [];

  for (const clue of puzzle.clues) {
    if (nextOwners[clue.id]) continue;
    const indices = getClueIndices(clue, puzzle.size);
    const allCorrect = indices.every(
      (idx) => grid[idx] === solutionCells[idx] && (!pencil || !pencil[idx])
    );
    if (allCorrect) {
      nextOwners[clue.id] = attributionPlayerId;
      newlySolved.push(clue);
    }
  }

  return { nextOwners, newlySolved };
}

function playableProgress(grid: string[], solutionCells: string[]): number {
  let total = 0;
  let correct = 0;
  for (let i = 0; i < solutionCells.length; i++) {
    if (solutionCells[i] !== "#") {
      total++;
      if (grid[i] === solutionCells[i]) correct++;
    }
  }
  if (total === 0) return 100;
  return Math.round((correct / total) * 100);
}

function createRoundMasterState(
  config: CrosswordConfig,
  playerOrder: string[],
  roundNumber: number,
  usedPuzzleIds: string[],
  prevPlayers?: Record<string, CrosswordPlayerState>
): CrosswordMasterState {
  const puzzle = generateCrosswordPuzzle(config.gridSize, config.theme, usedPuzzleIds);
  const { boardLayout, solutionCells, cellNumbers } = flattenSolution(puzzle);
  const totalCells = puzzle.size * puzzle.size;

  const players: Record<string, CrosswordPlayerState> = {};
  for (const pid of playerOrder) {
    const prev = prevPlayers?.[pid];
    players[pid] = {
      playerId: pid,
      score: prev?.score ?? 0,
      roundWins: prev?.roundWins ?? 0,
      streak: 0,
      hintsUsed: 0,
      finished: false,
      finishOrder: null,
      privateGrid: [...boardLayout],
      solvedClueIds: [],
      revealedCells: [],
      lastFeedback: null
    };
  }

  return {
    phase: "playing",
    config,
    roundNumber,
    usedPuzzleIds: [...usedPuzzleIds, puzzle.id],
    puzzle,
    boardLayout,
    solutionCells,
    cellNumbers,
    sharedGrid: [...boardLayout],
    sharedPencil: new Array<boolean>(totalCells).fill(false),
    cellOwners: new Array<string | null>(totalCells).fill(null),
    clueOwners: {},
    playerOrder,
    turnIndex: (roundNumber - 1) % Math.max(1, playerOrder.length),
    solveCounter: 0,
    players,
    roundWinnerIds: [],
    matchWinnerIds: [],
    lastEvent: `Round ${roundNumber}: "${puzzle.title}" (${puzzle.size}×${puzzle.size})`
  };
}

function finalizeRound(
  state: CrosswordMasterState,
  roundWinnerIds: string[],
  eventMsg: string
): CrosswordMasterState {
  const winsNeeded = Math.ceil(state.config.bestOf / 2);
  const nextPlayers: Record<string, CrosswordPlayerState> = {};
  const winnerSet = new Set(roundWinnerIds);

  for (const pid of state.playerOrder) {
    const p = state.players[pid]!;
    const wonRound = winnerSet.has(pid);
    nextPlayers[pid] = {
      ...p,
      roundWins: p.roundWins + (wonRound ? 1 : 0)
    };
  }

  const reachedGoal = state.playerOrder.filter(
    (pid) => nextPlayers[pid]!.roundWins >= winsNeeded
  );
  const isFinal = reachedGoal.length > 0 || state.roundNumber >= state.config.bestOf;

  let matchWinners: string[] = [];
  if (isFinal) {
    if (reachedGoal.length > 0) {
      matchWinners = reachedGoal;
    } else {
      const topScore = Math.max(...state.playerOrder.map((pid) => nextPlayers[pid]!.score));
      matchWinners = state.playerOrder.filter((pid) => nextPlayers[pid]!.score === topScore);
    }
  }

  return {
    ...state,
    phase: isFinal ? "match_over" : "round_over",
    players: nextPlayers,
    roundWinnerIds,
    matchWinnerIds: matchWinners,
    lastEvent: eventMsg
  };
}

function rankByScore(state: CrosswordMasterState): string[] {
  const maxScore = Math.max(...state.playerOrder.map((pid) => state.players[pid]!.score));
  return state.playerOrder.filter((pid) => state.players[pid]!.score === maxScore);
}

export const crosswordModule: GameModule<
  CrosswordMasterState,
  CrosswordAction,
  CrosswordConfig,
  CrosswordPublicState
> = {
  id: "crossword",
  minPlayers: 1,
  maxPlayers: 8,
  defaultConfig: defaultCrosswordConfig,

  init(players: Player[], config: CrosswordConfig): CrosswordMasterState {
    const merged: CrosswordConfig = {
      mode: config?.mode ?? defaultCrosswordConfig.mode,
      gridSize: config?.gridSize === 7 || config?.gridSize === 9 ? config.gridSize : 5,
      theme: config?.theme ?? "all",
      bestOf: config?.bestOf === 3 ? 3 : 1,
      autoCheck: config?.autoCheck ?? true,
      hintsAllowed: typeof config?.hintsAllowed === "number" ? config.hintsAllowed : 3
    };
    const activePlayers = players.filter((p) => !p.isSpectator);
    const playerOrder = activePlayers.map((p) => p.id);
    const seedExclude = (config as { _exclude?: string[] })?._exclude ?? [];
    return createRoundMasterState(merged, playerOrder, 1, seedExclude);
  },

  validateAction(state, playerId, action): string | null {
    const p = state.players[playerId];
    if (!p) return "Player not seated in this match.";

    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round is not over yet.";
      return null;
    }

    if (state.phase !== "playing") return "Match is not active.";

    if (state.config.mode === "duel") {
      const activeId = state.playerOrder[state.turnIndex % state.playerOrder.length];
      if (activeId !== playerId) return "Wait for your turn.";
    }

    if (action.type === "pass_turn") {
      if (state.config.mode !== "duel") return "Pass turn is only available in Duel mode.";
      return null;
    }

    if (action.type === "set_cell") {
      if (state.config.mode !== "coop") {
        return "Direct cell editing is only enabled in Co-op mode.";
      }
      const { row, col, letter } = action;
      if (row < 0 || row >= state.puzzle.size || col < 0 || col >= state.puzzle.size) {
        return "Cell out of bounds.";
      }
      const idx = row * state.puzzle.size + col;
      if (state.boardLayout[idx] === "#") return "Cannot edit a block cell.";
      const clean = letter.toUpperCase().trim();
      if (clean !== "" && !/^[A-Z]$/.test(clean)) return "Enter a letter A-Z.";
      // Locked solved cells cannot be overwritten once auto-verified
      if (state.cellOwners[idx] !== null) return "Cell is already locked!";
      return null;
    }

    if (action.type === "hint_letter") {
      if (p.hintsUsed >= state.config.hintsAllowed) {
        return "No hints remaining this round.";
      }
      const clue = state.puzzle.clues.find((c) => c.id === action.clueId);
      if (!clue) return "Clue not found.";
      if (action.index < 0 || action.index >= clue.length) return "Invalid letter slot.";
      if (state.config.mode === "race" && p.finished) return "You already finished.";
      if (state.config.mode !== "race" && state.clueOwners[clue.id]) {
        return "Clue is already solved.";
      }
      return null;
    }

    if (action.type === "submit_clue" || action.type === "check_clue") {
      const clue = state.puzzle.clues.find((c) => c.id === action.clueId);
      if (!clue) return "Clue not found.";
      const letters = action.letters.toUpperCase().replace(/[^A-Z]/g, "");
      if (letters.length !== clue.length) {
        return `Fill all ${clue.length} letters for ${clue.id}.`;
      }
      if (state.config.mode === "race") {
        if (p.finished) return "You already completed the crossword!";
        if (p.solvedClueIds.includes(clue.id)) return "You already solved this clue.";
      } else {
        if (state.clueOwners[clue.id]) return "That clue is already solved!";
      }
      return null;
    }

    return "Unknown crossword action.";
  },

  applyAction(state, playerId, action): CrosswordMasterState {
    if (action.type === "next_round") {
      return createRoundMasterState(
        state.config,
        state.playerOrder,
        state.roundNumber + 1,
        state.usedPuzzleIds,
        state.players
      );
    }

    const size = state.puzzle.size;
    const pState = state.players[playerId]!;

    if (action.type === "pass_turn") {
      const nextTurn = (state.turnIndex + 1) % state.playerOrder.length;
      return {
        ...state,
        turnIndex: nextTurn,
        players: {
          ...state.players,
          [playerId]: { ...pState, streak: 0 }
        },
        lastEvent: `Passed turn to next player.`
      };
    }

    if (action.type === "set_cell") {
      const idx = action.row * size + action.col;
      const clean = action.letter.toUpperCase().trim() || ".";
      const nextShared = [...state.sharedGrid];
      const nextPencil = [...state.sharedPencil];
      const nextOwners = [...state.cellOwners];

      nextShared[idx] = clean;
      nextPencil[idx] = clean === "." ? false : Boolean(action.pencil);

      let nextClueOwners = { ...state.clueOwners };
      let addedScore = 0;
      let eventMsg = state.lastEvent;

      if (state.config.autoCheck && clean !== "." && !action.pencil) {
        const synced = syncSolvedCluesForGrid(
          state.puzzle,
          nextShared,
          nextPencil,
          state.solutionCells,
          nextClueOwners,
          playerId
        );
        if (synced.newlySolved.length > 0) {
          nextClueOwners = synced.nextOwners;
          for (const solvedClue of synced.newlySolved) {
            addedScore += solvedClue.length * 10;
            for (const cIdx of getClueIndices(solvedClue, size)) {
              if (!nextOwners[cIdx]) nextOwners[cIdx] = playerId;
            }
          }
          eventMsg = `Locked ${synced.newlySolved.map((c) => c.id).join(" & ")} together! (+${addedScore} pts)`;
        }
      }

      const nextPlayer: CrosswordPlayerState = {
        ...pState,
        score: pState.score + addedScore,
        lastFeedback: null
      };

      const nextState: CrosswordMasterState = {
        ...state,
        sharedGrid: nextShared,
        sharedPencil: nextPencil,
        cellOwners: nextOwners,
        clueOwners: nextClueOwners,
        players: { ...state.players, [playerId]: nextPlayer },
        lastEvent: eventMsg
      };

      if (Object.keys(nextClueOwners).length >= state.puzzle.clues.length) {
        return finalizeRound(
          nextState,
          state.playerOrder,
          `Teamwork! All ${state.puzzle.clues.length} clues solved!`
        );
      }
      return nextState;
    }

    if (action.type === "hint_letter") {
      const clue = state.puzzle.clues.find((c) => c.id === action.clueId)!;
      const indices = getClueIndices(clue, size);
      const gridToCheck =
        state.config.mode === "race" ? pState.privateGrid : state.sharedGrid;
      let targetIdx = indices[action.index]!;
      // If clicked slot is already correct, pick first unrevealed slot in the clue
      if (gridToCheck[targetIdx] === state.solutionCells[targetIdx]) {
        const alt = indices.find((i) => gridToCheck[i] !== state.solutionCells[i]);
        if (alt !== undefined) targetIdx = alt;
      }

      const r = Math.floor(targetIdx / size);
      const c = targetIdx % size;
      const cellKey = `${r},${c}`;
      const trueLetter = state.solutionCells[targetIdx]!;

      if (state.config.mode === "race") {
        const nextGrid = [...pState.privateGrid];
        nextGrid[targetIdx] = trueLetter;
        const solvedMap = Object.fromEntries(pState.solvedClueIds.map((id) => [id, playerId]));
        const synced = syncSolvedCluesForGrid(
          state.puzzle,
          nextGrid,
          null,
          state.solutionCells,
          solvedMap,
          playerId
        );
        const nextSolvedIds = Object.keys(synced.nextOwners);
        const finished = nextSolvedIds.length >= state.puzzle.clues.length;
        const nextState: CrosswordMasterState = {
          ...state,
          solveCounter: finished ? state.solveCounter + 1 : state.solveCounter,
          players: {
            ...state.players,
            [playerId]: {
              ...pState,
              hintsUsed: pState.hintsUsed + 1,
              privateGrid: nextGrid,
              solvedClueIds: nextSolvedIds,
              revealedCells: pState.revealedCells.includes(cellKey)
                ? pState.revealedCells
                : [...pState.revealedCells, cellKey],
              finished,
              finishOrder: finished ? state.solveCounter + 1 : null,
              lastFeedback: null
            }
          },
          lastEvent: `Revealed a letter in ${clue.id}.`
        };

        if (finished) {
          return finalizeRound(
            nextState,
            [playerId],
            `Solved the full "${state.puzzle.title}" crossword!`
          );
        }
        return nextState;
      }

      // Shared modes (claim / coop / duel)
      const nextShared = [...state.sharedGrid];
      const nextPencil = [...state.sharedPencil];
      nextShared[targetIdx] = trueLetter;
      nextPencil[targetIdx] = false;

      const synced = syncSolvedCluesForGrid(
        state.puzzle,
        nextShared,
        nextPencil,
        state.solutionCells,
        state.clueOwners,
        playerId
      );
      const nextOwners = [...state.cellOwners];
      for (const solvedClue of synced.newlySolved) {
        for (const cIdx of getClueIndices(solvedClue, size)) {
          if (!nextOwners[cIdx]) nextOwners[cIdx] = playerId;
        }
      }

      const nextState: CrosswordMasterState = {
        ...state,
        sharedGrid: nextShared,
        sharedPencil: nextPencil,
        cellOwners: nextOwners,
        clueOwners: synced.nextOwners,
        players: {
          ...state.players,
          [playerId]: {
            ...pState,
            hintsUsed: pState.hintsUsed + 1,
            revealedCells: pState.revealedCells.includes(cellKey)
              ? pState.revealedCells
              : [...pState.revealedCells, cellKey],
            lastFeedback: null
          }
        },
        lastEvent: `Used a hint on ${clue.id}.`
      };

      if (Object.keys(synced.nextOwners).length >= state.puzzle.clues.length) {
        const winners =
          state.config.mode === "coop" ? state.playerOrder : rankByScore(nextState);
        return finalizeRound(nextState, winners, `Crossword "${state.puzzle.title}" complete!`);
      }
      return nextState;
    }

    if (action.type === "check_clue") {
      const clue = state.puzzle.clues.find((c) => c.id === action.clueId)!;
      const letters = action.letters.toUpperCase().replace(/[^A-Z]/g, "");
      const indices = getClueIndices(clue, size);
      const wrongCells: string[] = [];
      for (let i = 0; i < clue.length; i++) {
        if (letters[i] !== clue.answer[i]) {
          const idx = indices[i]!;
          wrongCells.push(`${Math.floor(idx / size)},${idx % size}`);
        }
      }

      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: {
            ...pState,
            streak: wrongCells.length > 0 ? 0 : pState.streak,
            lastFeedback: { wrongCells, timestamp: Date.now() }
          }
        },
        lastEvent:
          wrongCells.length === 0
            ? `${clue.id} looks spot on!`
            : `Checked ${clue.id}: ${wrongCells.length} letter${wrongCells.length > 1 ? "s" : ""} off.`
      };
    }

    // submit_clue
    const clue = state.puzzle.clues.find((c) => c.id === action.clueId)!;
    const letters = action.letters.toUpperCase().replace(/[^A-Z]/g, "");
    const indices = getClueIndices(clue, size);

    if (letters !== clue.answer) {
      const wrongCells: string[] = [];
      for (let i = 0; i < clue.length; i++) {
        if (letters[i] !== clue.answer[i]) {
          const idx = indices[i]!;
          wrongCells.push(`${Math.floor(idx / size)},${idx % size}`);
        }
      }
      const nextTurn =
        state.config.mode === "duel"
          ? (state.turnIndex + 1) % state.playerOrder.length
          : state.turnIndex;

      return {
        ...state,
        turnIndex: nextTurn,
        players: {
          ...state.players,
          [playerId]: {
            ...pState,
            streak: 0,
            lastFeedback: { wrongCells, timestamp: Date.now() }
          }
        },
        lastEvent:
          state.config.mode === "duel"
            ? `Missed ${clue.id} — turn passed!`
            : `Not quite right on ${clue.id}.`
      };
    }

    // Correct clue submission!
    if (state.config.mode === "race") {
      const nextGrid = [...pState.privateGrid];
      for (let i = 0; i < clue.length; i++) {
        nextGrid[indices[i]!] = clue.answer[i]!;
      }
      const solvedMap = Object.fromEntries(pState.solvedClueIds.map((id) => [id, playerId]));
      const synced = syncSolvedCluesForGrid(
        state.puzzle,
        nextGrid,
        null,
        state.solutionCells,
        solvedMap,
        playerId
      );
      const nextSolvedIds = Object.keys(synced.nextOwners);
      const nextStreak = pState.streak + 1;
      const points = clue.length * 10 + (nextStreak > 1 ? (nextStreak - 1) * 10 : 0);
      const finished = nextSolvedIds.length >= state.puzzle.clues.length;

      const nextState: CrosswordMasterState = {
        ...state,
        solveCounter: finished ? state.solveCounter + 1 : state.solveCounter,
        players: {
          ...state.players,
          [playerId]: {
            ...pState,
            score: pState.score + points + (finished ? 40 : 0),
            streak: nextStreak,
            privateGrid: nextGrid,
            solvedClueIds: nextSolvedIds,
            finished,
            finishOrder: finished ? state.solveCounter + 1 : null,
            lastFeedback: null
          }
        },
        lastEvent: finished
          ? `Finished all ${state.puzzle.clues.length} clues first!`
          : `Solved ${clue.id} (+${points} pts)`
      };

      if (finished) {
        return finalizeRound(
          nextState,
          [playerId],
          `Race won! Solved "${state.puzzle.title}" (${nextSolvedIds.length}/${state.puzzle.clues.length}).`
        );
      }
      return nextState;
    }

    // Shared board modes: claim / coop / duel
    const nextShared = [...state.sharedGrid];
    const nextPencil = [...state.sharedPencil];
    const nextCellOwners = [...state.cellOwners];

    let intersectionBonus = 0;
    for (let i = 0; i < clue.length; i++) {
      const cIdx = indices[i]!;
      if (nextCellOwners[cIdx] !== null) {
        intersectionBonus += 5;
      } else {
        nextCellOwners[cIdx] = playerId;
      }
      nextShared[cIdx] = clue.answer[i]!;
      nextPencil[cIdx] = false;
    }

    const prevOwnerMap = { ...state.clueOwners, [clue.id]: playerId };
    const synced = syncSolvedCluesForGrid(
      state.puzzle,
      nextShared,
      nextPencil,
      state.solutionCells,
      prevOwnerMap,
      playerId
    );
    for (const extraClue of synced.newlySolved) {
      for (const cIdx of getClueIndices(extraClue, size)) {
        if (!nextCellOwners[cIdx]) nextCellOwners[cIdx] = playerId;
      }
    }

    const nextStreak = pState.streak + 1;
    const streakBonus = nextStreak > 1 ? (nextStreak - 1) * 10 : 0;
    const cascadeBonus = synced.newlySolved.length * 15;
    const totalPoints = clue.length * 10 + intersectionBonus + streakBonus + cascadeBonus;

    const nextTurn =
      state.config.mode === "duel"
        ? (state.turnIndex + 1) % state.playerOrder.length
        : state.turnIndex;

    const nextState: CrosswordMasterState = {
      ...state,
      sharedGrid: nextShared,
      sharedPencil: nextPencil,
      cellOwners: nextCellOwners,
      clueOwners: synced.nextOwners,
      turnIndex: nextTurn,
      players: {
        ...state.players,
        [playerId]: {
          ...pState,
          score: pState.score + totalPoints,
          streak: nextStreak,
          lastFeedback: null
        }
      },
      lastEvent:
        state.config.mode === "coop"
          ? `Locked ${clue.id}: ${clue.answer}! (+${totalPoints} pts)`
          : `Claimed ${clue.id} (${clue.answer}) +${totalPoints} pts${nextStreak > 1 ? ` 🔥${nextStreak}x` : ""}!`
    };

    if (Object.keys(synced.nextOwners).length >= state.puzzle.clues.length) {
      const winners =
        state.config.mode === "coop" ? state.playerOrder : rankByScore(nextState);
      return finalizeRound(
        nextState,
        winners,
        `Board complete! "${state.puzzle.title}" solved!`
      );
    }

    return nextState;
  },

  onTimeout(state): CrosswordMasterState {
    if (state.phase === "round_over") {
      return createRoundMasterState(
        state.config,
        state.playerOrder,
        state.roundNumber + 1,
        state.usedPuzzleIds,
        state.players
      );
    }

    if (state.phase !== "playing") return state;

    if (state.config.mode === "duel") {
      const nextTurn = (state.turnIndex + 1) % Math.max(1, state.playerOrder.length);
      return {
        ...state,
        turnIndex: nextTurn,
        lastEvent: "Turn timed out — passed to next player."
      };
    }

    // In simultaneous modes, finish round on timer expiry based on current progress / score
    const winners =
      state.config.mode === "coop"
        ? []
        : rankByScore(state);
    return finalizeRound(state, winners, "Time's up! Revealing the full crossword.");
  },

  sanitizeForPlayer(state, viewerId): CrosswordPublicState {
    const isRoundEnded = state.phase === "round_over" || state.phase === "match_over";
    const viewerState = state.players[viewerId];
    const viewerFinished = Boolean(viewerState?.finished);
    const canSeeFullSolution = isRoundEnded || viewerFinished;

    const publicClues: CrosswordPublicClue[] = state.puzzle.clues.map((c) => {
      const isSolvedForViewer =
        state.config.mode === "race"
          ? Boolean(viewerState?.solvedClueIds.includes(c.id))
          : Boolean(state.clueOwners[c.id]);
      const claimedBy =
        state.config.mode === "race"
          ? isSolvedForViewer
            ? viewerId
            : null
          : state.clueOwners[c.id] ?? null;
      return {
        id: c.id,
        number: c.number,
        direction: c.direction,
        row: c.row,
        col: c.col,
        length: c.length,
        clue: c.clue,
        category: c.category,
        solved: isSolvedForViewer || canSeeFullSolution,
        claimedBy,
        answer: isSolvedForViewer || canSeeFullSolution ? c.answer : undefined
      };
    });

    const publicPlayers: Record<string, CrosswordPublicPlayer> = {};
    for (const pid of state.playerOrder) {
      const p = state.players[pid]!;
      const grid = state.config.mode === "race" ? p.privateGrid : state.sharedGrid;
      const pct =
        state.config.mode === "race"
          ? playableProgress(grid, state.solutionCells)
          : Math.round(
              (Object.values(state.clueOwners).filter((owner) => owner === pid).length /
                Math.max(1, state.puzzle.clues.length)) *
                100
            );
      const cluesSolved =
        state.config.mode === "race"
          ? p.solvedClueIds.length
          : Object.values(state.clueOwners).filter((owner) => owner === pid).length;

      publicPlayers[pid] = {
        playerId: pid,
        score: p.score,
        roundWins: p.roundWins,
        cluesSolved,
        totalClues: state.puzzle.clues.length,
        progressPct: pct,
        streak: p.streak,
        hintsUsed: p.hintsUsed,
        finished: p.finished,
        revealedCells: p.revealedCells,
        privateGrid:
          state.config.mode === "race" && (pid === viewerId || isRoundEnded)
            ? p.privateGrid
            : undefined,
        lastFeedback: pid === viewerId && p.lastFeedback ? p.lastFeedback : undefined
      };
    }

    const activeTurnPlayerId =
      state.phase === "playing" && state.config.mode === "duel"
        ? state.playerOrder[state.turnIndex % state.playerOrder.length] ?? null
        : null;

    return {
      phase: state.phase,
      config: state.config,
      roundNumber: state.roundNumber,
      puzzleId: state.puzzle.id,
      puzzleTitle: state.puzzle.title,
      puzzleTheme: state.puzzle.theme,
      size: state.puzzle.size,
      boardLayout: state.boardLayout,
      sharedGrid: state.sharedGrid,
      sharedPencil: state.sharedPencil,
      cellOwners: state.cellOwners,
      cellNumbers: state.cellNumbers,
      clues: publicClues,
      players: publicPlayers,
      playerOrder: state.playerOrder,
      activeTurnPlayerId,
      roundWinnerIds: state.roundWinnerIds,
      matchWinnerIds: state.matchWinnerIds,
      lastEvent: state.lastEvent,
      revealedSolutionGrid: canSeeFullSolution ? state.solutionCells : null
    };
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase !== "playing") return [];
    if (state.config.mode === "duel") {
      const id = state.playerOrder[state.turnIndex % state.playerOrder.length];
      return id ? [id] : [];
    }
    return state.playerOrder.filter((pid) => !state.players[pid]?.finished);
  },

  getBotDelayMs(state): number {
    if (state.config.mode === "duel") return 2200;
    return 3200;
  },

  getBotAction(state, botId): CrosswordAction | null {
    if (state.phase !== "playing") return null;
    const pState = state.players[botId];
    if (!pState || pState.finished) return null;

    if (state.config.mode === "duel") {
      const turnId = state.playerOrder[state.turnIndex % state.playerOrder.length];
      if (turnId !== botId) return null;
    }

    const unsolved = state.puzzle.clues.filter((clue) =>
      state.config.mode === "race"
        ? !pState.solvedClueIds.includes(clue.id)
        : !state.clueOwners[clue.id]
    );

    if (unsolved.length === 0) return null;

    // Prefer shorter clues or ones with crossing letters already visible
    const grid = state.config.mode === "race" ? pState.privateGrid : state.sharedGrid;
    const scored = unsolved.map((clue) => {
      const indices = getClueIndices(clue, state.puzzle.size);
      const known = indices.filter((idx) => grid[idx] === state.solutionCells[idx]).length;
      return { clue, weight: known * 3 - clue.length };
    });
    scored.sort((a, b) => b.weight - a.weight);

    const topBucket = scored.slice(0, Math.min(3, scored.length));
    const pick = topBucket[cryptoRandomInt(topBucket.length)]!.clue;

    // 15% chance bot makes a one-letter typo in claim/duel so humans get an opening
    if (state.config.mode !== "race" && cryptoRandomInt(100) < 15) {
      const chars = pick.answer.split("");
      const pos = cryptoRandomInt(chars.length);
      chars[pos] = chars[pos] === "E" ? "A" : "E";
      return { type: "submit_clue", clueId: pick.id, letters: chars.join("") };
    }

    return { type: "submit_clue", clueId: pick.id, letters: pick.answer };
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerIds;
  }
};
