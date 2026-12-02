import type { GameModule, Player } from "../../engine";
import { cryptoRandomId, cryptoRandomInt } from "../../random";
import { buildBonusGrid, buildCrossplayBag } from "./board";
import { CROSSPLAY_DICTIONARY, CROSSPLAY_WORD_LIST, isValidCrossplayWord } from "./dictionary";
import type {
  BonusSquare,
  CrossplayAction,
  CrossplayConfig,
  CrossplayDictionaryMode,
  CrossplayMoveRecord,
  CrossplayPublicPlayer,
  CrossplayPublicState,
  CrossplaySize,
  CrossplayTile,
  CrossplayWordScore,
  PlacedTile,
  TilePlacementInput
} from "./types";

export interface CrossplayPlayerState {
  playerId: string;
  score: number;
  rack: CrossplayTile[];
  wordsPlayed: number;
  bestWord: string | null;
  bestWordScore: number;
  sweeps: number;
  finalTurnTaken: boolean;
}

export interface CrossplayMasterState {
  phase: "playing" | "match_over";
  config: CrossplayConfig;
  size: CrossplaySize;
  turnNumber: number;
  bonusGrid: BonusSquare[];
  board: (PlacedTile | null)[];
  lastMoveCells: number[];
  bag: CrossplayTile[];
  playerOrder: string[];
  turnIndex: number;
  players: Record<string, CrossplayPlayerState>;
  consecutivePasses: number;
  finalRoundActive: boolean;
  finalTurnsRemaining: number;
  moveHistory: CrossplayMoveRecord[];
  winnerIds: string[];
  lastEvent: string | null;
}

export const defaultCrossplayConfig: CrossplayConfig = {
  boardSize: 15,
  dictionaryMode: "standard",
  sweepBonus: 40,
  showScorePreview: true
};

export interface CrossplayMoveEvaluation {
  ok: true;
  words: CrossplayWordScore[];
  sweepApplied: boolean;
  totalPoints: number;
  placedCells: Array<{ row: number; col: number; tile: CrossplayTile; letter: string; isBlank: boolean }>;
}

export interface CrossplayMoveInvalid {
  ok: false;
  error: string;
}

function drawUpToSeven(
  rack: CrossplayTile[],
  bag: CrossplayTile[]
): { nextRack: CrossplayTile[]; nextBag: CrossplayTile[] } {
  const nextRack = [...rack];
  const nextBag = [...bag];
  while (nextRack.length < 7 && nextBag.length > 0) {
    nextRack.push(nextBag.shift()!);
  }
  return { nextRack, nextBag };
}

function collectRun(
  grid: Array<{ letter: string; points: number; isNew: boolean; bonus: BonusSquare } | null>,
  size: number,
  row: number,
  col: number,
  dr: number,
  dc: number
): Array<{ row: number; col: number; cell: { letter: string; points: number; isNew: boolean; bonus: BonusSquare } }> {
  let r = row;
  let c = col;
  while (
    r - dr >= 0 &&
    r - dr < size &&
    c - dc >= 0 &&
    c - dc < size &&
    grid[(r - dr) * size + (c - dc)] !== null
  ) {
    r -= dr;
    c -= dc;
  }

  const cells: Array<{
    row: number;
    col: number;
    cell: { letter: string; points: number; isNew: boolean; bonus: BonusSquare };
  }> = [];
  while (r >= 0 && r < size && c >= 0 && c < size) {
    const cell = grid[r * size + c];
    if (!cell) break;
    cells.push({ row: r, col: c, cell });
    r += dr;
    c += dc;
  }
  return cells;
}

function scoreWordRun(
  run: Array<{
    row: number;
    col: number;
    cell: { letter: string; points: number; isNew: boolean; bonus: BonusSquare };
  }>
): CrossplayWordScore {
  let sum = 0;
  let wordMult = 1;
  let word = "";

  for (const item of run) {
    word += item.cell.letter;
    if (item.cell.isNew) {
      const b = item.cell.bonus;
      const letterMult = b === "DL" ? 2 : b === "TL" ? 3 : 1;
      sum += item.cell.points * letterMult;
      if (b === "DW") wordMult *= 2;
      else if (b === "TW") wordMult *= 3;
    } else {
      sum += item.cell.points;
    }
  }

  return {
    word,
    points: sum * wordMult,
    cells: run.map((x) => ({ row: x.row, col: x.col }))
  };
}

/**
 * Pure validator + scorer shared between the server engine and client live score preview.
 */
export function evaluateCrossplayMove(
  board: (PlacedTile | null)[],
  bonusGrid: BonusSquare[],
  size: CrossplaySize,
  rack: CrossplayTile[],
  placements: TilePlacementInput[],
  dictionaryMode: CrossplayDictionaryMode,
  sweepBonus: number
): CrossplayMoveEvaluation | CrossplayMoveInvalid {
  if (!Array.isArray(placements) || placements.length === 0) {
    return { ok: false, error: "Place at least 1 tile on the board." };
  }
  if (placements.length > 7) {
    return { ok: false, error: "Cannot place more than 7 tiles in one turn." };
  }

  const rackById = new Map(rack.map((t) => [t.id, t]));
  const usedTileIds = new Set<string>();
  const coordSet = new Set<string>();
  const resolved: Array<{
    row: number;
    col: number;
    tile: CrossplayTile;
    letter: string;
    isBlank: boolean;
  }> = [];

  for (const p of placements) {
    if (
      !Number.isInteger(p.row) ||
      !Number.isInteger(p.col) ||
      p.row < 0 ||
      p.row >= size ||
      p.col < 0 ||
      p.col >= size
    ) {
      return { ok: false, error: "Placement is outside the board." };
    }
    const coordKey = `${p.row},${p.col}`;
    if (coordSet.has(coordKey)) {
      return { ok: false, error: "Two tiles cannot share the same square." };
    }
    coordSet.add(coordKey);

    if (board[p.row * size + p.col] !== null) {
      return { ok: false, error: "Cannot place a tile on an occupied square." };
    }

    if (usedTileIds.has(p.tileId)) {
      return { ok: false, error: "Duplicate tile in placement." };
    }
    const tile = rackById.get(p.tileId);
    if (!tile) {
      return { ok: false, error: "Selected tile is not in your tray." };
    }
    usedTileIds.add(p.tileId);

    const isBlank = tile.letter === "?";
    const assigned = isBlank
      ? (p.assignedLetter ?? "").trim().toUpperCase()
      : tile.letter.toUpperCase();
    if (!/^[A-Z]$/.test(assigned)) {
      return { ok: false, error: "Choose a letter A–Z for the blank tile." };
    }

    resolved.push({
      row: p.row,
      col: p.col,
      tile,
      letter: assigned,
      isBlank
    });
  }

  // Must share a single row or single column
  const allSameRow = resolved.every((p) => p.row === resolved[0]!.row);
  const allSameCol = resolved.every((p) => p.col === resolved[0]!.col);
  if (!allSameRow && !allSameCol) {
    return { ok: false, error: "Tiles must be placed in one straight row or column." };
  }

  // Build combined grid
  const combined = board.map((cell, idx) =>
    cell
      ? {
          letter: cell.letter,
          points: cell.points,
          isNew: false,
          bonus: bonusGrid[idx] ?? "NONE"
        }
      : null
  );
  for (const p of resolved) {
    const idx = p.row * size + p.col;
    combined[idx] = {
      letter: p.letter,
      points: p.isBlank ? 0 : p.tile.points,
      isNew: true,
      bonus: bonusGrid[idx] ?? "NONE"
    };
  }

  // Ensure no gaps along the placement span
  if (resolved.length > 1) {
    if (allSameRow) {
      const r = resolved[0]!.row;
      const minC = Math.min(...resolved.map((p) => p.col));
      const maxC = Math.max(...resolved.map((p) => p.col));
      for (let c = minC; c <= maxC; c++) {
        if (!combined[r * size + c]) {
          return { ok: false, error: "Tiles in your word cannot leave blank gaps." };
        }
      }
    } else {
      const c = resolved[0]!.col;
      const minR = Math.min(...resolved.map((p) => p.row));
      const maxR = Math.max(...resolved.map((p) => p.row));
      for (let r = minR; r <= maxR; r++) {
        if (!combined[r * size + c]) {
          return { ok: false, error: "Tiles in your word cannot leave blank gaps." };
        }
      }
    }
  }

  const boardIsEmpty = board.every((c) => c === null);
  const center = Math.floor(size / 2);

  if (boardIsEmpty) {
    if (resolved.length < 2) {
      return { ok: false, error: "Opening word must be at least 2 letters long." };
    }
    const coversCenter = resolved.some((p) => p.row === center && p.col === center);
    if (!coversCenter) {
      return { ok: false, error: "First word must cover the center Star square." };
    }
  } else {
    const touchesExisting = resolved.some(({ row, col }) => {
      const neighbors: [number, number][] = [
        [row - 1, col],
        [row + 1, col],
        [row, col - 1],
        [row, col + 1]
      ];
      return neighbors.some(
        ([nr, nc]) => nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] !== null
      );
    });
    if (!touchesExisting) {
      return { ok: false, error: "New tiles must connect to an existing word on the board." };
    }
  }

  // Extract all newly formed / extended words (>= 2 letters)
  const formedWords: CrossplayWordScore[] = [];
  const seenKeys = new Set<string>();

  const pushRun = (
    run: Array<{
      row: number;
      col: number;
      cell: { letter: string; points: number; isNew: boolean; bonus: BonusSquare };
    }>
  ) => {
    if (run.length < 2) return;
    const dr = run.length > 1 && run[0]!.row === run[1]!.row ? "H" : "V";
    const key = `${dr}:${run[0]!.row},${run[0]!.col}:${run.length}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    formedWords.push(scoreWordRun(run));
  };

  if (resolved.length === 1) {
    const p = resolved[0]!;
    pushRun(collectRun(combined, size, p.row, p.col, 0, 1));
    pushRun(collectRun(combined, size, p.row, p.col, 1, 0));
  } else if (allSameRow) {
    const p0 = resolved[0]!;
    pushRun(collectRun(combined, size, p0.row, p0.col, 0, 1));
    for (const p of resolved) {
      pushRun(collectRun(combined, size, p.row, p.col, 1, 0));
    }
  } else {
    const p0 = resolved[0]!;
    pushRun(collectRun(combined, size, p0.row, p0.col, 1, 0));
    for (const p of resolved) {
      pushRun(collectRun(combined, size, p.row, p.col, 0, 1));
    }
  }

  if (formedWords.length === 0) {
    return { ok: false, error: "Form at least one 2+ letter word." };
  }

  for (const fw of formedWords) {
    if (!isValidCrossplayWord(fw.word, dictionaryMode)) {
      return { ok: false, error: `"${fw.word}" is not in the Crossplay dictionary.` };
    }
  }

  const sweepApplied = resolved.length === 7;
  const wordTotal = formedWords.reduce((acc, w) => acc + w.points, 0);
  const totalPoints = wordTotal + (sweepApplied ? sweepBonus : 0);

  return {
    ok: true,
    words: formedWords,
    sweepApplied,
    totalPoints,
    placedCells: resolved
  };
}

function finalizeWinners(state: CrossplayMasterState): string[] {
  const maxScore = Math.max(...state.playerOrder.map((pid) => state.players[pid]!.score));
  return state.playerOrder.filter((pid) => state.players[pid]!.score === maxScore);
}

function advanceTurnOrEnd(
  state: CrossplayMasterState,
  bagEmptiedNow: boolean,
  wasFinalRound: boolean
): CrossplayMasterState {
  let finalRoundActive = state.finalRoundActive;
  let finalTurnsRemaining = state.finalTurnsRemaining;

  if (!wasFinalRound && bagEmptiedNow) {
    finalRoundActive = true;
    finalTurnsRemaining = Math.max(0, state.playerOrder.length - 1);
  } else if (wasFinalRound) {
    finalTurnsRemaining = Math.max(0, finalTurnsRemaining - 1);
  }

  const maxPasses = state.playerOrder.length * 2;
  const endedByPasses = state.consecutivePasses >= maxPasses;
  const endedByFinalTurns = finalRoundActive && finalTurnsRemaining <= 0;

  if (endedByPasses || endedByFinalTurns) {
    const nextState: CrossplayMasterState = {
      ...state,
      phase: "match_over",
      finalRoundActive,
      finalTurnsRemaining: 0
    };
    return {
      ...nextState,
      winnerIds: finalizeWinners(nextState),
      lastEvent: endedByPasses
        ? "All players passed twice — match complete!"
        : "Final turns complete — match finished!"
    };
  }

  return {
    ...state,
    turnIndex: (state.turnIndex + 1) % state.playerOrder.length,
    finalRoundActive,
    finalTurnsRemaining
  };
}

export const crossplayModule: GameModule<
  CrossplayMasterState,
  CrossplayAction,
  CrossplayConfig,
  CrossplayPublicState
> = {
  id: "crossplay",
  minPlayers: 2,
  maxPlayers: 4,
  defaultConfig: defaultCrossplayConfig,

  init(players: Player[], config: CrossplayConfig): CrossplayMasterState {
    const size: CrossplaySize = config?.boardSize === 11 ? 11 : 15;
    const merged: CrossplayConfig = {
      boardSize: size,
      dictionaryMode: config?.dictionaryMode === "casual" ? "casual" : "standard",
      sweepBonus: typeof config?.sweepBonus === "number" ? config.sweepBonus : 40,
      showScorePreview: config?.showScorePreview ?? true
    };

    const activePlayers = players.filter((p) => !p.isSpectator);
    const playerOrder = activePlayers.map((p) => p.id);
    let bag = buildCrossplayBag();
    const playersMap: Record<string, CrossplayPlayerState> = {};

    for (const pid of playerOrder) {
      const drawn = drawUpToSeven([], bag);
      bag = drawn.nextBag;
      playersMap[pid] = {
        playerId: pid,
        score: 0,
        rack: drawn.nextRack,
        wordsPlayed: 0,
        bestWord: null,
        bestWordScore: 0,
        sweeps: 0,
        finalTurnTaken: false
      };
    }

    return {
      phase: "playing",
      config: merged,
      size,
      turnNumber: 1,
      bonusGrid: buildBonusGrid(size),
      board: new Array<PlacedTile | null>(size * size).fill(null),
      lastMoveCells: [],
      bag,
      playerOrder,
      turnIndex: 0,
      players: playersMap,
      consecutivePasses: 0,
      finalRoundActive: false,
      finalTurnsRemaining: 0,
      moveHistory: [],
      winnerIds: [],
      lastEvent: `NYT Crossplay (${size}×${size}) started — 100 tiles in the bag!`
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase !== "playing") return "Match is already over.";
    const activeId = state.playerOrder[state.turnIndex % state.playerOrder.length];
    if (activeId !== playerId) return "Wait for your turn.";
    const pState = state.players[playerId];
    if (!pState) return "Player not seated.";

    if (action.type === "pass_turn" || action.type === "shuffle_rack") {
      return null;
    }

    if (action.type === "swap_tiles") {
      if (state.bag.length === 0) return "No tiles left in the bag to swap.";
      if (!Array.isArray(action.tileIds) || action.tileIds.length === 0) {
        return "Select at least 1 tile to swap.";
      }
      const rackIds = new Set(pState.rack.map((t) => t.id));
      const unique = new Set(action.tileIds);
      if (unique.size !== action.tileIds.length) return "Duplicate tile in swap selection.";
      for (const id of action.tileIds) {
        if (!rackIds.has(id)) return "Tile is not in your rack.";
      }
      return null;
    }

    if (action.type === "play_word") {
      const evalRes = evaluateCrossplayMove(
        state.board,
        state.bonusGrid,
        state.size,
        pState.rack,
        action.placements,
        state.config.dictionaryMode,
        state.config.sweepBonus
      );
      return evalRes.ok ? null : evalRes.error;
    }

    return "Unknown Crossplay action.";
  },

  applyAction(state, playerId, action): CrossplayMasterState {
    if (action.type === "shuffle_rack") {
      const p = state.players[playerId]!;
      const shuffled = [...p.rack];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = cryptoRandomInt(i + 1);
        const t = shuffled[i]!;
        shuffled[i] = shuffled[j]!;
        shuffled[j] = t;
      }
      return {
        ...state,
        players: { ...state.players, [playerId]: { ...p, rack: shuffled } }
      };
    }

    const pState = state.players[playerId]!;
    const wasFinalRound = state.finalRoundActive;

    if (action.type === "pass_turn") {
      const record: CrossplayMoveRecord = {
        id: cryptoRandomId(8),
        turnNumber: state.turnNumber,
        playerId,
        type: "pass",
        words: [],
        points: 0,
        sweepBonus: false,
        summary: "Passed turn"
      };
      const next: CrossplayMasterState = {
        ...state,
        turnNumber: state.turnNumber + 1,
        consecutivePasses: state.consecutivePasses + 1,
        players: {
          ...state.players,
          [playerId]: { ...pState, finalTurnTaken: wasFinalRound }
        },
        moveHistory: [...state.moveHistory.slice(-29), record],
        lastEvent: "Passed turn."
      };
      return advanceTurnOrEnd(next, false, wasFinalRound);
    }

    if (action.type === "swap_tiles") {
      const swapSet = new Set(action.tileIds);
      const returning = pState.rack.filter((t) => swapSet.has(t.id));
      const kept = pState.rack.filter((t) => !swapSet.has(t.id));

      // Draw up to returning.length from current bag first, then return swapped tiles and shuffle
      const bagCopy = [...state.bag];
      const drawn: CrossplayTile[] = [];
      while (drawn.length < returning.length && bagCopy.length > 0) {
        drawn.push(bagCopy.shift()!);
      }
      bagCopy.push(...returning);
      for (let i = bagCopy.length - 1; i > 0; i--) {
        const j = cryptoRandomInt(i + 1);
        const t = bagCopy[i]!;
        bagCopy[i] = bagCopy[j]!;
        bagCopy[j] = t;
      }

      const nextRack = [...kept, ...drawn];
      const record: CrossplayMoveRecord = {
        id: cryptoRandomId(8),
        turnNumber: state.turnNumber,
        playerId,
        type: "swap",
        words: [],
        points: 0,
        sweepBonus: false,
        summary: `Swapped ${returning.length} tile${returning.length > 1 ? "s" : ""}`
      };
      const next: CrossplayMasterState = {
        ...state,
        turnNumber: state.turnNumber + 1,
        bag: bagCopy,
        consecutivePasses: state.consecutivePasses + 1,
        players: {
          ...state.players,
          [playerId]: { ...pState, rack: nextRack, finalTurnTaken: wasFinalRound }
        },
        moveHistory: [...state.moveHistory.slice(-29), record],
        lastEvent: `Swapped ${returning.length} tile${returning.length > 1 ? "s" : ""}.`
      };
      return advanceTurnOrEnd(next, false, wasFinalRound);
    }

    // play_word
    const evalRes = evaluateCrossplayMove(
      state.board,
      state.bonusGrid,
      state.size,
      pState.rack,
      action.placements,
      state.config.dictionaryMode,
      state.config.sweepBonus
    );
    if (!evalRes.ok) return state;

    const nextBoard = [...state.board];
    const placedIndices: number[] = [];
    const usedIds = new Set<string>();

    for (const cell of evalRes.placedCells) {
      const idx = cell.row * state.size + cell.col;
      usedIds.add(cell.tile.id);
      placedIndices.push(idx);
      nextBoard[idx] = {
        id: cell.tile.id,
        letter: cell.letter,
        points: cell.isBlank ? 0 : cell.tile.points,
        isBlank: cell.isBlank,
        placedBy: playerId,
        turnNumber: state.turnNumber
      };
    }

    const remainingRack = pState.rack.filter((t) => !usedIds.has(t.id));
    const { nextRack, nextBag } = drawUpToSeven(remainingRack, state.bag);
    const bagEmptiedNow = state.bag.length > 0 && nextBag.length === 0;

    const primaryWord = evalRes.words[0]!;
    const wordList = evalRes.words.map((w) => w.word);
    const nextBestScore = Math.max(pState.bestWordScore, evalRes.totalPoints);
    const nextBestWord =
      evalRes.totalPoints >= pState.bestWordScore ? primaryWord.word : pState.bestWord;

    const summary = `Played ${wordList.join(", ")} for +${evalRes.totalPoints}${
      evalRes.sweepApplied ? ` (SWEEP +${state.config.sweepBonus}!)` : ""
    }`;

    const record: CrossplayMoveRecord = {
      id: cryptoRandomId(8),
      turnNumber: state.turnNumber,
      playerId,
      type: "play",
      words: wordList,
      points: evalRes.totalPoints,
      sweepBonus: evalRes.sweepApplied,
      summary
    };

    const nextState: CrossplayMasterState = {
      ...state,
      turnNumber: state.turnNumber + 1,
      board: nextBoard,
      lastMoveCells: placedIndices,
      bag: nextBag,
      consecutivePasses: 0,
      players: {
        ...state.players,
        [playerId]: {
          ...pState,
          score: pState.score + evalRes.totalPoints,
          rack: nextRack,
          wordsPlayed: pState.wordsPlayed + wordList.length,
          bestWord: nextBestWord,
          bestWordScore: nextBestScore,
          sweeps: pState.sweeps + (evalRes.sweepApplied ? 1 : 0),
          finalTurnTaken: wasFinalRound || bagEmptiedNow
        }
      },
      moveHistory: [...state.moveHistory.slice(-29), record],
      lastEvent: bagEmptiedNow
        ? `${summary} — Bag empty! Final turns!`
        : summary
    };

    return advanceTurnOrEnd(nextState, bagEmptiedNow, wasFinalRound);
  },

  onTimeout(state): CrossplayMasterState {
    if (state.phase !== "playing") return state;
    const activeId = state.playerOrder[state.turnIndex % state.playerOrder.length];
    if (!activeId) return state;
    return this.applyAction(state, activeId, { type: "pass_turn" });
  },

  sanitizeForPlayer(state, viewerId): CrossplayPublicState {
    const publicPlayers: Record<string, CrossplayPublicPlayer> = {};
    const unseenLetterCounts: Record<string, number> = {};

    for (const t of state.bag) {
      unseenLetterCounts[t.letter] = (unseenLetterCounts[t.letter] ?? 0) + 1;
    }

    for (const pid of state.playerOrder) {
      const p = state.players[pid]!;
      if (pid !== viewerId) {
        for (const t of p.rack) {
          unseenLetterCounts[t.letter] = (unseenLetterCounts[t.letter] ?? 0) + 1;
        }
      }
      publicPlayers[pid] = {
        playerId: p.playerId,
        score: p.score,
        rackCount: p.rack.length,
        wordsPlayed: p.wordsPlayed,
        bestWord: p.bestWord,
        bestWordScore: p.bestWordScore,
        sweeps: p.sweeps,
        finalTurnTaken: p.finalTurnTaken
      };
    }

    const activeTurnPlayerId =
      state.phase === "playing"
        ? state.playerOrder[state.turnIndex % state.playerOrder.length] ?? null
        : null;

    return {
      phase: state.phase,
      config: state.config,
      size: state.size,
      turnNumber: state.turnNumber,
      bonusGrid: state.bonusGrid,
      board: state.board,
      lastMoveCells: state.lastMoveCells,
      players: publicPlayers,
      playerOrder: state.playerOrder,
      activeTurnPlayerId,
      myRack: state.players[viewerId]?.rack ?? [],
      bagCount: state.bag.length,
      unseenLetterCounts,
      consecutivePasses: state.consecutivePasses,
      finalRoundActive: state.finalRoundActive,
      moveHistory: state.moveHistory,
      winnerIds: state.winnerIds,
      lastEvent: state.lastEvent
    };
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase !== "playing") return [];
    const id = state.playerOrder[state.turnIndex % state.playerOrder.length];
    return id ? [id] : [];
  },

  getBotDelayMs(): number {
    return 1800;
  },

  getBotAction(state, botId): CrossplayAction | null {
    if (state.phase !== "playing") return null;
    const activeId = state.playerOrder[state.turnIndex % state.playerOrder.length];
    if (activeId !== botId) return null;
    const bot = state.players[botId];
    if (!bot || bot.rack.length === 0) return { type: "pass_turn" };

    const rack = bot.rack;
    const size = state.size;
    const center = Math.floor(size / 2);

    // Helper: try constructing `word` using rack tiles + pre-placed board anchor letter
    const tryFitWord = (
      word: string,
      anchorRow: number,
      anchorCol: number,
      anchorIdxInWord: number,
      dir: "H" | "V",
      requireBoardAnchor: boolean
    ): TilePlacementInput[] | null => {
      const startR = dir === "H" ? anchorRow : anchorRow - anchorIdxInWord;
      const startC = dir === "H" ? anchorCol - anchorIdxInWord : anchorCol;
      if (startR < 0 || startC < 0) return null;
      const endR = dir === "H" ? startR : startR + word.length - 1;
      const endC = dir === "H" ? startC + word.length - 1 : startC;
      if (endR >= size || endC >= size) return null;

      const available = [...rack];
      const placements: TilePlacementInput[] = [];
      let usedExisting = false;

      for (let i = 0; i < word.length; i++) {
        const r = dir === "H" ? startR : startR + i;
        const c = dir === "H" ? startC + i : startC;
        const ch = word[i]!;
        const existing = state.board[r * size + c];

        if (existing) {
          if (existing.letter !== ch) return null;
          usedExisting = true;
          continue;
        }

        let rackIdx = available.findIndex((t) => t.letter === ch);
        let isBlank = false;
        if (rackIdx === -1) {
          rackIdx = available.findIndex((t) => t.letter === "?");
          isBlank = true;
        }
        if (rackIdx === -1) return null;

        const tile = available.splice(rackIdx, 1)[0]!;
        placements.push({
          row: r,
          col: c,
          tileId: tile.id,
          ...(isBlank ? { assignedLetter: ch } : {})
        });
      }

      if (placements.length === 0) return null;
      if (requireBoardAnchor && !usedExisting) return null;
      return placements;
    };

    const boardIsEmpty = state.board.every((c) => c === null);
    const rackLetters = new Set(rack.map((t) => t.letter));
    const hasBlank = rackLetters.has("?");

    let bestAction: CrossplayAction | null = null;
    let bestScore = -1;

    if (boardIsEmpty) {
      // Check compact candidate words from dictionary buildable purely from rack
      let checked = 0;
      for (const word of CROSSPLAY_DICTIONARY) {
        if (word.length < 2 || word.length > 7) continue;
        if (
          !hasBlank &&
          word.split("").some((ch) => !rackLetters.has(ch))
        ) {
          continue;
        }
        checked++;
        if (checked > 900) break;

        for (const anchorPos of [0, Math.floor(word.length / 2)]) {
          const placements = tryFitWord(word, center, center, anchorPos, "H", false);
          if (!placements) continue;
          const ev = evaluateCrossplayMove(
            state.board,
            state.bonusGrid,
            size,
            rack,
            placements,
            state.config.dictionaryMode,
            state.config.sweepBonus
          );
          if (ev.ok && ev.totalPoints > bestScore) {
            bestScore = ev.totalPoints;
            bestAction = { type: "play_word", placements };
          }
        }
      }
      return bestAction ?? { type: "pass_turn" };
    }

    // Collect occupied cells as anchors (capped to keep AI blazingly fast)
    const anchors: Array<{ r: number; c: number; letter: string }> = [];
    for (let idx = 0; idx < state.board.length; idx++) {
      const cell = state.board[idx];
      if (cell) {
        anchors.push({
          r: Math.floor(idx / size),
          c: idx % size,
          letter: cell.letter
        });
      }
    }

    // Shuffle anchors slightly and cap scan
    for (let i = anchors.length - 1; i > 0; i--) {
      const j = cryptoRandomInt(i + 1);
      const t = anchors[i]!;
      anchors[i] = anchors[j]!;
      anchors[j] = t;
    }

    const sampleAnchors = anchors.slice(0, 14);

    for (const anchor of sampleAnchors) {
      let triedForAnchor = 0;
      for (let step = 0; step < 360; step++) {
        const word = CROSSPLAY_WORD_LIST[cryptoRandomInt(CROSSPLAY_WORD_LIST.length)]!;
        if (word.length < 2 || word.length > 7) continue;
        const pos = word.indexOf(anchor.letter);
        if (pos === -1) continue;

        triedForAnchor++;
        if (triedForAnchor > 45) break;

        for (const dir of ["H", "V"] as const) {
          const placements = tryFitWord(word, anchor.r, anchor.c, pos, dir, true);
          if (!placements) continue;
          const ev = evaluateCrossplayMove(
            state.board,
            state.bonusGrid,
            size,
            rack,
            placements,
            state.config.dictionaryMode,
            state.config.sweepBonus
          );
          if (ev.ok && ev.totalPoints > bestScore) {
            bestScore = ev.totalPoints;
            bestAction = { type: "play_word", placements };
          }
        }
      }
    }

    if (bestAction) return bestAction;
    if (state.bag.length > 0) {
      return {
        type: "swap_tiles",
        tileIds: rack.slice(0, Math.min(3, rack.length)).map((t) => t.id)
      };
    }
    return { type: "pass_turn" };
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.winnerIds;
  }
};
