import type { GameModule, Player } from "../../engine";
import type { Connect4Action, Connect4Config, Connect4PublicState } from "./types";

export const defaultConnect4Config: Connect4Config = {
  bestOf: 3
};

const ROWS = 6;
const COLS = 7;

function emptyBoard(): (0 | 1 | 2)[][] {
  return Array.from({ length: ROWS }, () => Array<0 | 1 | 2>(COLS).fill(0));
}

function findLowestOpenRow(board: (0 | 1 | 2)[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r]![col] === 0) return r;
  }
  return -1;
}

function checkConnect4Win(
  board: (0 | 1 | 2)[][],
  slot: 1 | 2
): [number, number][] | null {
  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1]
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r]![c] !== slot) continue;
      for (const [dr, dc] of dirs) {
        const line: [number, number][] = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr]![nc] !== slot) {
            break;
          }
          line.push([nr, nc]);
        }
        if (line.length === 4) return line;
      }
    }
  }
  return null;
}

function isBoardFull(board: (0 | 1 | 2)[][]): boolean {
  return board[0]!.every((cell) => cell !== 0);
}

function startRound(
  order: [string, string],
  config: Connect4Config,
  roundNumber: number,
  scores: Record<string, number>,
  startingPlayerId: string,
  seqBase = 0
): Connect4PublicState {
  return {
    phase: "playing",
    config,
    roundNumber,
    playerOrder: order,
    currentTurnId: startingPlayerId,
    startingPlayerId,
    board: emptyBoard(),
    scores,
    winningCells: [],
    roundWinnerId: null,
    matchWinnerId: null,
    lastDrop: seqBase > 0 ? { row: -1, col: -1, slot: 1, seq: seqBase } : null,
    lastEvent: `Round ${roundNumber}: Drop a disc to connect 4!`
  };
}

export const connect4Module: GameModule<
  Connect4PublicState,
  Connect4Action,
  Connect4Config,
  Connect4PublicState
> = {
  id: "connect4",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultConnect4Config,

  init(players: Player[], config: Connect4Config): Connect4PublicState {
    const p0 = players[0]!.id;
    const p1 = players[1]!.id;
    return startRound([p0, p1], config, 1, { [p0]: 0, [p1]: 0 }, p0);
  },

  validateAction(state, playerId, action): string | null {
    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round is not finished yet.";
      return null;
    }
    if (action.type !== "drop") return "Unknown Connect 4 action.";
    if (state.phase !== "playing") return "Game is not active.";
    if (playerId !== state.currentTurnId) return "Wait for your turn.";
    if (!Number.isInteger(action.col) || action.col < 0 || action.col >= COLS) {
      return "Choose a column from 1 to 7.";
    }
    if (findLowestOpenRow(state.board, action.col) === -1) {
      return "That column is already full.";
    }
    return null;
  },

  applyAction(state, playerId, action): Connect4PublicState {
    if (action.type === "next_round") {
      const nextStarter =
        state.startingPlayerId === state.playerOrder[0]
          ? state.playerOrder[1]
          : state.playerOrder[0];
      return startRound(
        state.playerOrder,
        state.config,
        state.roundNumber + 1,
        { ...state.scores },
        nextStarter
      );
    }

    const row = findLowestOpenRow(state.board, action.col);
    const slot: 1 | 2 = playerId === state.playerOrder[0] ? 1 : 2;
    const board = state.board.map((r) => [...r]) as (0 | 1 | 2)[][];
    board[row]![action.col] = slot;

    const seq = (state.lastDrop?.seq ?? 0) + 1;
    const winLine = checkConnect4Win(board, slot);
    const needed = Math.ceil(state.config.bestOf / 2);

    if (winLine) {
      const scores = { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + 1 };
      const matchWon = scores[playerId]! >= needed;
      return {
        ...state,
        board,
        scores,
        winningCells: winLine,
        roundWinnerId: playerId,
        matchWinnerId: matchWon ? playerId : null,
        phase: matchWon ? "match_over" : "round_over",
        lastDrop: { row, col: action.col, slot, seq },
        lastEvent: matchWon ? "4 in a row — Match Winner!" : "4 in a row — Round won!"
      };
    }

    if (isBoardFull(board)) {
      return {
        ...state,
        board,
        winningCells: [],
        roundWinnerId: null,
        phase: "round_over",
        lastDrop: { row, col: action.col, slot, seq },
        lastEvent: "Board full — Draw round!"
      };
    }

    const nextTurn =
      playerId === state.playerOrder[0] ? state.playerOrder[1] : state.playerOrder[0];

    return {
      ...state,
      board,
      currentTurnId: nextTurn,
      lastDrop: { row, col: action.col, slot, seq },
      lastEvent: `Dropped disc in column ${action.col + 1}`
    };
  },

  onTimeout(state): Connect4PublicState {
    if (state.phase === "round_over") {
      return this.applyAction(state, state.playerOrder[0], { type: "next_round" });
    }
    if (state.phase !== "playing") return state;
    const botMove = this.getBotAction?.(state, state.currentTurnId);
    if (botMove) {
      return this.applyAction(state, state.currentTurnId, botMove);
    }
    return state;
  },

  sanitizeForPlayer(state): Connect4PublicState {
    return state;
  },

  getBotAction(state, botId): Connect4Action | null {
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const mySlot: 1 | 2 = botId === state.playerOrder[0] ? 1 : 2;
    const oppSlot: 1 | 2 = mySlot === 1 ? 2 : 1;
    const orderCols = [3, 2, 4, 1, 5, 0, 6];
    const validCols = orderCols.filter((c) => findLowestOpenRow(state.board, c) !== -1);
    if (validCols.length === 0) return null;

    // 1. Immediate win
    for (const c of validCols) {
      const r = findLowestOpenRow(state.board, c);
      const copy = state.board.map((row) => [...row]) as (0 | 1 | 2)[][];
      copy[r]![c] = mySlot;
      if (checkConnect4Win(copy, mySlot)) return { type: "drop", col: c };
    }
    // 2. Block immediate opponent win
    for (const c of validCols) {
      const r = findLowestOpenRow(state.board, c);
      const copy = state.board.map((row) => [...row]) as (0 | 1 | 2)[][];
      copy[r]![c] = oppSlot;
      if (checkConnect4Win(copy, oppSlot)) return { type: "drop", col: c };
    }
    // 3. Avoid gifting an immediate win above our move if possible
    const safeCols = validCols.filter((c) => {
      const r = findLowestOpenRow(state.board, c);
      if (r <= 0) return true;
      const copy = state.board.map((row) => [...row]) as (0 | 1 | 2)[][];
      copy[r]![c] = mySlot;
      copy[r - 1]![c] = oppSlot;
      return !checkConnect4Win(copy, oppSlot);
    });
    const pool = safeCols.length > 0 ? safeCols : validCols;
    return { type: "drop", col: pool[0]! };
  },

  getBotDelayMs(): number {
    return 1700;
  },

  getActiveTurnPlayerIds(state): string[] {
    return state.phase === "playing" ? [state.currentTurnId] : [];
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerId ? [state.matchWinnerId] : [];
  }
};
