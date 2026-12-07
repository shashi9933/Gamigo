import { Chess } from "chess.js";
import type { GameModule, Player } from "../../engine";
import type { ChessAction, ChessConfig, ChessPublicState } from "./types";

export const defaultChessConfig: ChessConfig = {
  timeControl: "blitz5"
};

export const chessModule: GameModule<
  ChessPublicState,
  ChessAction,
  ChessConfig,
  ChessPublicState
> = {
  id: "chess",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultChessConfig,

  init(players: Player[], config: ChessConfig): ChessPublicState {
    const white = players[0]!.id;
    const black = players[1]!.id;
    const game = new Chess();
    return {
      phase: "playing",
      config,
      playerOrder: [white, black],
      currentTurnId: white,
      fen: game.fen(),
      pgnMoves: [],
      inCheck: false,
      resultReason: null,
      winnerIds: [],
      lastMove: null,
      lastEvent: "White moves first!"
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase !== "playing") return "Match finished.";
    if (!state.playerOrder.includes(playerId)) return "Not seated.";
    if (action.type === "resign") return null;
    if (action.type !== "move") return "Unknown Chess action.";
    if (playerId !== state.currentTurnId) return "Wait for your turn.";

    const game = new Chess(state.fen);
    try {
      const test = game.move({
        from: action.from,
        to: action.to,
        promotion: action.promotion ?? "q"
      });
      if (!test) return "Illegal chess move.";
      return null;
    } catch {
      return "Illegal chess move.";
    }
  },

  applyAction(state, playerId, action): ChessPublicState {
    if (action.type === "resign") {
      const winnerId =
        playerId === state.playerOrder[0] ? state.playerOrder[1] : state.playerOrder[0];
      return {
        ...state,
        phase: "match_over",
        winnerIds: [winnerId],
        resultReason: "Resignation",
        lastEvent: "Opponent resigned — Victory!"
      };
    }

    const game = new Chess(state.fen);
    const move = game.move({
      from: action.from,
      to: action.to,
      promotion: action.promotion ?? "q"
    });
    const pgnMoves = [...state.pgnMoves, move.san];

    if (game.isCheckmate()) {
      return {
        ...state,
        phase: "match_over",
        fen: game.fen(),
        pgnMoves,
        inCheck: true,
        resultReason: "Checkmate",
        winnerIds: [playerId],
        lastMove: { from: move.from, to: move.to, san: move.san },
        lastEvent: `Checkmate! (${move.san})`
      };
    }

    if (game.isDraw() || game.isStalemate() || game.isThreefoldRepetition() || game.isInsufficientMaterial()) {
      const reason = game.isStalemate()
        ? "Stalemate"
        : game.isInsufficientMaterial()
          ? "Insufficient Material"
          : "Draw";
      return {
        ...state,
        phase: "match_over",
        fen: game.fen(),
        pgnMoves,
        inCheck: false,
        resultReason: reason,
        winnerIds: [...state.playerOrder],
        lastMove: { from: move.from, to: move.to, san: move.san },
        lastEvent: `${reason} — Shared Draw!`
      };
    }

    const nextTurnId = game.turn() === "w" ? state.playerOrder[0] : state.playerOrder[1];
    const inCheck = game.inCheck();

    return {
      ...state,
      fen: game.fen(),
      pgnMoves,
      currentTurnId: nextTurnId,
      inCheck,
      lastMove: { from: move.from, to: move.to, san: move.san },
      lastEvent: inCheck ? `Check! (${move.san})` : `Played ${move.san}`
    };
  },

  onTimeout(state): ChessPublicState {
    if (state.phase !== "playing") return state;
    const loser = state.currentTurnId;
    const winner =
      loser === state.playerOrder[0] ? state.playerOrder[1] : state.playerOrder[0];
    return {
      ...state,
      phase: "match_over",
      winnerIds: [winner],
      resultReason: "Flagged (Timeout)",
      lastEvent: "Flagged on time — Victory!"
    };
  },

  sanitizeForPlayer(state): ChessPublicState {
    return state;
  },

  getBotAction(state, botId): ChessAction | null {
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const game = new Chess(state.fen);
    const moves = game.moves({ verbose: true });
    if (moves.length === 0) return null;

    // Prefer checkmate > capture > check > random
    for (const m of moves) {
      const g2 = new Chess(state.fen);
      g2.move(m);
      if (g2.isCheckmate()) {
        return { type: "move", from: m.from, to: m.to, promotion: m.promotion as "q" | undefined };
      }
    }
    const capture = moves.find((m) => m.captured);
    const check = moves.find((m) => m.san.includes("+"));
    const pick = capture ?? check ?? moves[Math.floor(Math.random() * moves.length)]!;
    return { type: "move", from: pick.from, to: pick.to, promotion: pick.promotion as "q" | undefined };
  },

  getBotDelayMs(): number {
    return 1750;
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
