import type { GameModule, Player } from "../../engine";
import type { OthelloAction, OthelloConfig, OthelloPublicState } from "./types";

export const defaultOthelloConfig: OthelloConfig = {
  showHints: true
};

const DIRS: [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1]
];

function createInitialBoard(): (0 | 1 | 2)[][] {
  const b: (0 | 1 | 2)[][] = Array.from({ length: 8 }, () => Array<0 | 1 | 2>(8).fill(0));
  b[3]![3] = 2;
  b[3]![4] = 1;
  b[4]![3] = 1;
  b[4]![4] = 2;
  return b;
}

export function getFlipsForMove(
  board: (0 | 1 | 2)[][],
  row: number,
  col: number,
  slot: 1 | 2
): [number, number][] {
  if (board[row]?.[col] !== 0) return [];
  const opp: 1 | 2 = slot === 1 ? 2 : 1;
  const flips: [number, number][] = [];

  for (const [dr, dc] of DIRS) {
    const line: [number, number][] = [];
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r]![c] === opp) {
      line.push([r, c]);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < 8 && c >= 0 && c < 8 && board[r]![c] === slot) {
      flips.push(...line);
    }
  }
  return flips;
}

export function getLegalOthelloMoves(
  board: (0 | 1 | 2)[][],
  slot: 1 | 2
): { row: number; col: number; flips: [number, number][] }[] {
  const moves: { row: number; col: number; flips: [number, number][] }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const flips = getFlipsForMove(board, r, c, slot);
      if (flips.length > 0) moves.push({ row: r, col: c, flips });
    }
  }
  return moves;
}

function countDiscs(board: (0 | 1 | 2)[][]): { p1: number; p2: number } {
  let p1 = 0;
  let p2 = 0;
  for (const row of board) {
    for (const c of row) {
      if (c === 1) p1++;
      else if (c === 2) p2++;
    }
  }
  return { p1, p2 };
}

export const othelloModule: GameModule<
  OthelloPublicState,
  OthelloAction,
  OthelloConfig,
  OthelloPublicState
> = {
  id: "othello",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultOthelloConfig,

  init(players: Player[], config: OthelloConfig): OthelloPublicState {
    const board = createInitialBoard();
    return {
      phase: "playing",
      config,
      playerOrder: [players[0]!.id, players[1]!.id],
      currentTurnId: players[0]!.id,
      board,
      counts: countDiscs(board),
      winnerIds: [],
      lastMove: null,
      lastEvent: "Bracket opponent discs to flip them!"
    };
  },

  validateAction(state, playerId, action): string | null {
    if (action.type !== "place") return "Unknown Othello action.";
    if (state.phase !== "playing") return "Match over.";
    if (playerId !== state.currentTurnId) return "Not your turn.";
    const slot: 1 | 2 = playerId === state.playerOrder[0] ? 1 : 2;
    if (getFlipsForMove(state.board, action.row, action.col, slot).length === 0) {
      return "Must bracket at least one opponent disc.";
    }
    return null;
  },

  applyAction(state, playerId, action): OthelloPublicState {
    const slot: 1 | 2 = playerId === state.playerOrder[0] ? 1 : 2;
    const oppSlot: 1 | 2 = slot === 1 ? 2 : 1;
    const oppId = slot === 1 ? state.playerOrder[1] : state.playerOrder[0];

    const flips = getFlipsForMove(state.board, action.row, action.col, slot);
    const board = state.board.map((r) => [...r]) as (0 | 1 | 2)[][];
    board[action.row]![action.col] = slot;
    for (const [fr, fc] of flips) {
      board[fr]![fc] = slot;
    }

    const counts = countDiscs(board);
    const oppMoves = getLegalOthelloMoves(board, oppSlot);
    const myMoves = getLegalOthelloMoves(board, slot);

    if (oppMoves.length === 0 && myMoves.length === 0) {
      const winnerIds =
        counts.p1 > counts.p2
          ? [state.playerOrder[0]]
          : counts.p2 > counts.p1
            ? [state.playerOrder[1]]
            : [...state.playerOrder];
      return {
        ...state,
        phase: "match_over",
        board,
        counts,
        winnerIds,
        lastMove: { row: action.row, col: action.col, flippedCount: flips.length },
        lastEvent: `Final score: ${counts.p1} – ${counts.p2}!`
      };
    }

    const nextTurnId = oppMoves.length > 0 ? oppId : playerId;
    return {
      ...state,
      board,
      counts,
      currentTurnId: nextTurnId,
      lastMove: { row: action.row, col: action.col, flippedCount: flips.length },
      lastEvent:
        oppMoves.length === 0
          ? `Flipped ${flips.length}! Opponent had no legal moves — play again!`
          : `Flipped ${flips.length} disc${flips.length === 1 ? "" : "s"}!`
    };
  },

  onTimeout(state): OthelloPublicState {
    if (state.phase !== "playing") return state;
    const m = this.getBotAction?.(state, state.currentTurnId);
    return m ? this.applyAction(state, state.currentTurnId, m) : state;
  },

  sanitizeForPlayer(state): OthelloPublicState {
    return state;
  },

  getBotAction(state, botId): OthelloAction | null {
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const slot: 1 | 2 = botId === state.playerOrder[0] ? 1 : 2;
    const moves = getLegalOthelloMoves(state.board, slot);
    if (moves.length === 0) return null;
    // Prefer corners first, else max flips
    const corner = moves.find(
      (m) => (m.row === 0 || m.row === 7) && (m.col === 0 || m.col === 7)
    );
    const best =
      corner ?? [...moves].sort((a, b) => b.flips.length - a.flips.length)[0]!;
    return { type: "place", row: best.row, col: best.col };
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
    return state.winnerIds;
  }
};
