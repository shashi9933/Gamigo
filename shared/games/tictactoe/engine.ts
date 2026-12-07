import type { GameModule, Player } from "../../engine";
import type {
  SubBoardWinner,
  TicTacToeAction,
  TicTacToeConfig,
  TicTacToePublicState
} from "./types";

export const defaultTicTacToeConfig: TicTacToeConfig = {
  mode: "classic",
  bestOf: 3
};

const LINES: [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6]
];

function checkLineWinner(cells: (0 | 1 | 2)[]): { winner: 1 | 2; line: number[] } | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    const v = cells[a];
    if (v && v === cells[b] && v === cells[c]) {
      return { winner: v, line: [...line] };
    }
  }
  return null;
}

function createRound(
  order: [string, string],
  config: TicTacToeConfig,
  roundNumber: number,
  scores: Record<string, number>,
  startingPlayerId: string
): TicTacToePublicState {
  const count = config.mode === "ultimate" ? 9 : 1;
  return {
    phase: "playing",
    config,
    roundNumber,
    playerOrder: order,
    currentTurnId: startingPlayerId,
    startingPlayerId,
    boards: Array.from({ length: count }, () => Array<0 | 1 | 2>(9).fill(0)),
    subWinners: Array<SubBoardWinner>(count).fill(0),
    forcedBoard: null,
    scores,
    winningSubLine: [],
    roundWinnerId: null,
    matchWinnerId: null,
    lastMove: null,
    lastEvent:
      config.mode === "ultimate"
        ? `Round ${roundNumber}: Ultimate 9-Board — place anywhere to start!`
        : `Round ${roundNumber}: Classic 3×3 — place X or O!`
  };
}

export const tictactoeModule: GameModule<
  TicTacToePublicState,
  TicTacToeAction,
  TicTacToeConfig,
  TicTacToePublicState
> = {
  id: "tictactoe",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultTicTacToeConfig,

  init(players: Player[], config: TicTacToeConfig): TicTacToePublicState {
    const p0 = players[0]!.id;
    const p1 = players[1]!.id;
    return createRound([p0, p1], config, 1, { [p0]: 0, [p1]: 0 }, p0);
  },

  validateAction(state, playerId, action): string | null {
    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round is still active.";
      return null;
    }
    if (action.type !== "place") return "Unknown Tic-Tac-Toe action.";
    if (state.phase !== "playing") return "Round is over.";
    if (playerId !== state.currentTurnId) return "Not your turn.";
    if (
      !Number.isInteger(action.boardIndex) ||
      action.boardIndex < 0 ||
      action.boardIndex >= state.boards.length
    ) {
      return "Invalid board index.";
    }
    if (!Number.isInteger(action.cellIndex) || action.cellIndex < 0 || action.cellIndex >= 9) {
      return "Invalid cell.";
    }
    if (
      state.config.mode === "ultimate" &&
      state.forcedBoard !== null &&
      action.boardIndex !== state.forcedBoard
    ) {
      return `You must play in sub-board #${state.forcedBoard + 1}.`;
    }
    if (state.subWinners[action.boardIndex] !== 0) {
      return "That sub-board is already decided.";
    }
    if (state.boards[action.boardIndex]![action.cellIndex] !== 0) {
      return "Cell is already occupied.";
    }
    return null;
  },

  applyAction(state, playerId, action): TicTacToePublicState {
    if (action.type === "next_round") {
      const nextStarter =
        state.startingPlayerId === state.playerOrder[0]
          ? state.playerOrder[1]
          : state.playerOrder[0];
      return createRound(
        state.playerOrder,
        state.config,
        state.roundNumber + 1,
        { ...state.scores },
        nextStarter
      );
    }

    const slot: 1 | 2 = playerId === state.playerOrder[0] ? 1 : 2;
    const boards = state.boards.map((b) => [...b]) as (0 | 1 | 2)[][];
    const subWinners = [...state.subWinners] as SubBoardWinner[];
    boards[action.boardIndex]![action.cellIndex] = slot;

    const subWin = checkLineWinner(boards[action.boardIndex]!);
    if (subWin) {
      subWinners[action.boardIndex] = subWin.winner;
    } else if (boards[action.boardIndex]!.every((c) => c !== 0)) {
      subWinners[action.boardIndex] = "draw";
    }

    const needed = Math.ceil(state.config.bestOf / 2);

    if (state.config.mode === "classic") {
      if (subWin) {
        const scores = { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + 1 };
        const matchWon = scores[playerId]! >= needed;
        return {
          ...state,
          boards,
          subWinners,
          scores,
          winningSubLine: subWin.line,
          roundWinnerId: playerId,
          matchWinnerId: matchWon ? playerId : null,
          phase: matchWon ? "match_over" : "round_over",
          lastMove: { boardIndex: action.boardIndex, cellIndex: action.cellIndex, slot },
          lastEvent: matchWon ? "3 in a row — Match Winner!" : "Round won!"
        };
      }
      if (subWinners[0] === "draw") {
        return {
          ...state,
          boards,
          subWinners,
          winningSubLine: [],
          roundWinnerId: null,
          phase: "round_over",
          lastMove: { boardIndex: action.boardIndex, cellIndex: action.cellIndex, slot },
          lastEvent: "Draw round!"
        };
      }
      const nextTurn =
        playerId === state.playerOrder[0] ? state.playerOrder[1] : state.playerOrder[0];
      return {
        ...state,
        boards,
        subWinners,
        currentTurnId: nextTurn,
        lastMove: { boardIndex: action.boardIndex, cellIndex: action.cellIndex, slot },
        lastEvent: `${slot === 1 ? "X" : "O"} placed`
      };
    }

    // Ultimate mode macro win check
    const macroCells = subWinners.map((w) => (w === 1 || w === 2 ? w : 0)) as (0 | 1 | 2)[];
    const macroWin = checkLineWinner(macroCells);
    if (macroWin) {
      const scores = { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + 1 };
      const matchWon = scores[playerId]! >= needed;
      return {
        ...state,
        boards,
        subWinners,
        scores,
        forcedBoard: null,
        winningSubLine: macroWin.line,
        roundWinnerId: playerId,
        matchWinnerId: matchWon ? playerId : null,
        phase: matchWon ? "match_over" : "round_over",
        lastMove: { boardIndex: action.boardIndex, cellIndex: action.cellIndex, slot },
        lastEvent: matchWon ? "Ultimate Master — Match Winner!" : "Won 3 mega-boards!"
      };
    }

    if (subWinners.every((w) => w !== 0)) {
      return {
        ...state,
        boards,
        subWinners,
        forcedBoard: null,
        roundWinnerId: null,
        phase: "round_over",
        lastMove: { boardIndex: action.boardIndex, cellIndex: action.cellIndex, slot },
        lastEvent: "All 9 boards settled — Draw!"
      };
    }

    const nextForced = subWinners[action.cellIndex] === 0 ? action.cellIndex : null;
    const nextTurn =
      playerId === state.playerOrder[0] ? state.playerOrder[1] : state.playerOrder[0];

    return {
      ...state,
      boards,
      subWinners,
      forcedBoard: nextForced,
      currentTurnId: nextTurn,
      lastMove: { boardIndex: action.boardIndex, cellIndex: action.cellIndex, slot },
      lastEvent:
        nextForced !== null
          ? `Sent opponent to board #${nextForced + 1}`
          : "Free choice on any open board!"
    };
  },

  onTimeout(state): TicTacToePublicState {
    if (state.phase === "round_over") {
      return this.applyAction(state, state.playerOrder[0], { type: "next_round" });
    }
    if (state.phase !== "playing") return state;
    const move = this.getBotAction?.(state, state.currentTurnId);
    return move ? this.applyAction(state, state.currentTurnId, move) : state;
  },

  sanitizeForPlayer(state): TicTacToePublicState {
    return state;
  },

  getBotAction(state, botId): TicTacToeAction | null {
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const mySlot: 1 | 2 = botId === state.playerOrder[0] ? 1 : 2;
    const oppSlot: 1 | 2 = mySlot === 1 ? 2 : 1;

    const candidateBoards =
      state.config.mode === "ultimate" && state.forcedBoard !== null
        ? [state.forcedBoard]
        : state.boards.map((_, idx) => idx).filter((idx) => state.subWinners[idx] === 0);

    const moves: { boardIndex: number; cellIndex: number }[] = [];
    for (const bIdx of candidateBoards) {
      state.boards[bIdx]!.forEach((cell, cIdx) => {
        if (cell === 0) moves.push({ boardIndex: bIdx, cellIndex: cIdx });
      });
    }
    if (moves.length === 0) return null;

    // 1. Win a sub-board immediately
    for (const m of moves) {
      const copy = [...state.boards[m.boardIndex]!] as (0 | 1 | 2)[];
      copy[m.cellIndex] = mySlot;
      if (checkLineWinner(copy)) return { type: "place", ...m };
    }
    // 2. Block opponent win in sub-board
    for (const m of moves) {
      const copy = [...state.boards[m.boardIndex]!] as (0 | 1 | 2)[];
      copy[m.cellIndex] = oppSlot;
      if (checkLineWinner(copy)) return { type: "place", ...m };
    }
    // 3. Center or corners
    const pref = [4, 0, 2, 6, 8, 1, 3, 5, 7];
    for (const c of pref) {
      const match = moves.find((m) => m.cellIndex === c);
      if (match) return { type: "place", ...match };
    }
    return { type: "place", ...moves[0]! };
  },

  getBotDelayMs(): number {
    return 1650;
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
