import type { GameModule, Player } from "../../engine";
import type { CheckersAction, CheckersCell, CheckersConfig, CheckersPublicState } from "./types";

export const defaultCheckersConfig: CheckersConfig = {
  mandatoryCapture: true
};

function createBoard(): CheckersCell[][] {
  const b: CheckersCell[][] = Array.from({ length: 8 }, () => Array<CheckersCell>(8).fill(0));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) b[r]![c] = 2; // P2 top
        else if (r > 4) b[r]![c] = 1; // P1 bottom
      }
    }
  }
  return b;
}

function ownerOf(cell: CheckersCell): 0 | 1 | 2 {
  if (cell === 1 || cell === 3) return 1;
  if (cell === 2 || cell === 4) return 2;
  return 0;
}

function isKing(cell: CheckersCell): boolean {
  return cell === 3 || cell === 4;
}

function moveDirs(cell: CheckersCell): [number, number][] {
  if (isKing(cell)) {
    return [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1]
    ];
  }
  return ownerOf(cell) === 1
    ? [
        [-1, -1],
        [-1, 1]
      ]
    : [
        [1, -1],
        [1, 1]
      ];
}

export interface CheckersMoveOption {
  from: [number, number];
  to: [number, number];
  capture: [number, number] | null;
}

export function getLegalCheckersMoves(
  board: CheckersCell[][],
  slot: 1 | 2,
  mandatoryCapture: boolean,
  chainPiece: [number, number] | null
): CheckersMoveOption[] {
  const jumps: CheckersMoveOption[] = [];
  const steps: CheckersMoveOption[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (chainPiece && (chainPiece[0] !== r || chainPiece[1] !== c)) continue;
      const cell = board[r]![c]!;
      if (ownerOf(cell) !== slot) continue;

      for (const [dr, dc] of moveDirs(cell)) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr]![nc] === 0 && !chainPiece) {
          steps.push({ from: [r, c], to: [nr, nc], capture: null });
        }
        const jr = r + dr * 2;
        const jc = c + dc * 2;
        if (
          jr >= 0 &&
          jr < 8 &&
          jc >= 0 &&
          jc < 8 &&
          board[jr]![jc] === 0 &&
          nr >= 0 &&
          nr < 8 &&
          nc >= 0 &&
          nc < 8 &&
          ownerOf(board[nr]![nc]!) === (slot === 1 ? 2 : 1)
        ) {
          jumps.push({ from: [r, c], to: [jr, jc], capture: [nr, nc] });
        }
      }
    }
  }

  if (chainPiece) return jumps;
  if (mandatoryCapture && jumps.length > 0) return jumps;
  return [...jumps, ...steps];
}

export const checkersModule: GameModule<
  CheckersPublicState,
  CheckersAction,
  CheckersConfig,
  CheckersPublicState
> = {
  id: "checkers",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultCheckersConfig,

  init(players: Player[], config: CheckersConfig): CheckersPublicState {
    const p0 = players[0]!.id;
    const p1 = players[1]!.id;
    return {
      phase: "playing",
      config,
      playerOrder: [p0, p1],
      currentTurnId: p0,
      board: createBoard(),
      chainPiece: null,
      captures: { [p0]: 0, [p1]: 0 },
      winnerId: null,
      lastMove: null,
      lastEvent: "Match started! Move diagonally forward."
    };
  },

  validateAction(state, playerId, action): string | null {
    if (action.type !== "move") return "Unknown Checkers action.";
    if (state.phase !== "playing") return "Match finished.";
    if (playerId !== state.currentTurnId) return "Not your turn.";
    const slot: 1 | 2 = playerId === state.playerOrder[0] ? 1 : 2;
    const legal = getLegalCheckersMoves(
      state.board,
      slot,
      state.config.mandatoryCapture,
      state.chainPiece
    );
    const match = legal.find(
      (m) =>
        m.from[0] === action.from[0] &&
        m.from[1] === action.from[1] &&
        m.to[0] === action.to[0] &&
        m.to[1] === action.to[1]
    );
    if (!match) return "Illegal move (check mandatory captures).";
    return null;
  },

  applyAction(state, playerId, action): CheckersPublicState {
    const slot: 1 | 2 = playerId === state.playerOrder[0] ? 1 : 2;
    const oppSlot: 1 | 2 = slot === 1 ? 2 : 1;
    const oppId = slot === 1 ? state.playerOrder[1] : state.playerOrder[0];

    const legal = getLegalCheckersMoves(
      state.board,
      slot,
      state.config.mandatoryCapture,
      state.chainPiece
    );
    const chosen = legal.find(
      (m) =>
        m.from[0] === action.from[0] &&
        m.from[1] === action.from[1] &&
        m.to[0] === action.to[0] &&
        m.to[1] === action.to[1]
    )!;

    const board = state.board.map((r) => [...r]) as CheckersCell[][];
    let piece = board[chosen.from[0]]![chosen.from[1]]!;
    board[chosen.from[0]]![chosen.from[1]] = 0;

    let captures = { ...state.captures };
    if (chosen.capture) {
      board[chosen.capture[0]]![chosen.capture[1]] = 0;
      captures[playerId] = (captures[playerId] ?? 0) + 1;
    }

    let promoted = false;
    if (slot === 1 && chosen.to[0] === 0 && piece === 1) {
      piece = 3;
      promoted = true;
    } else if (slot === 2 && chosen.to[0] === 7 && piece === 2) {
      piece = 4;
      promoted = true;
    }
    board[chosen.to[0]]![chosen.to[1]] = piece;

    // Multi-jump check (stops if just promoted to king per American rules)
    if (chosen.capture && !promoted) {
      const followUps = getLegalCheckersMoves(board, slot, true, chosen.to);
      if (followUps.length > 0) {
        return {
          ...state,
          board,
          chainPiece: chosen.to,
          captures,
          lastMove: { from: chosen.from, to: chosen.to },
          lastEvent: "Double jump available — capture again!"
        };
      }
    }

    const oppMoves = getLegalCheckersMoves(board, oppSlot, state.config.mandatoryCapture, null);
    if (oppMoves.length === 0) {
      return {
        ...state,
        phase: "match_over",
        board,
        chainPiece: null,
        captures,
        winnerId: playerId,
        lastMove: { from: chosen.from, to: chosen.to },
        lastEvent: "All opponent pieces eliminated/blocked — Victory!"
      };
    }

    return {
      ...state,
      board,
      chainPiece: null,
      captures,
      currentTurnId: oppId,
      lastMove: { from: chosen.from, to: chosen.to },
      lastEvent: promoted
        ? "Crowned a King!"
        : chosen.capture
          ? "Piece captured!"
          : "Moved piece"
    };
  },

  onTimeout(state): CheckersPublicState {
    if (state.phase !== "playing") return state;
    const move = this.getBotAction?.(state, state.currentTurnId);
    return move ? this.applyAction(state, state.currentTurnId, move) : state;
  },

  sanitizeForPlayer(state): CheckersPublicState {
    return state;
  },

  getBotAction(state, botId): CheckersAction | null {
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const slot: 1 | 2 = botId === state.playerOrder[0] ? 1 : 2;
    const legal = getLegalCheckersMoves(
      state.board,
      slot,
      state.config.mandatoryCapture,
      state.chainPiece
    );
    if (legal.length === 0) return null;
    const jump = legal.find((m) => m.capture !== null);
    const pick = jump ?? legal[Math.floor(Math.random() * legal.length)]!;
    return { type: "move", from: pick.from, to: pick.to };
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
    return state.winnerId ? [state.winnerId] : [];
  }
};
