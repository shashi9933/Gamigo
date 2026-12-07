import type { GameModule, Player } from "../../engine";
import type { DotsAction, DotsConfig, DotsPublicState } from "./types";

export const defaultDotsConfig: DotsConfig = {
  gridSize: 4
};

function countSidesForBox(
  hEdges: (string | null)[][],
  vEdges: (string | null)[][],
  r: number,
  c: number
): number {
  let count = 0;
  if (hEdges[r]?.[c]) count++;
  if (hEdges[r + 1]?.[c]) count++;
  if (vEdges[r]?.[c]) count++;
  if (vEdges[r]?.[c + 1]) count++;
  return count;
}

export const dotsModule: GameModule<
  DotsPublicState,
  DotsAction,
  DotsConfig,
  DotsPublicState
> = {
  id: "dots",
  minPlayers: 2,
  maxPlayers: 4,
  defaultConfig: defaultDotsConfig,

  init(players: Player[], config: DotsConfig): DotsPublicState {
    const n = config.gridSize;
    const order = players.slice(0, 4).map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const id of order) scores[id] = 0;
    return {
      phase: "playing",
      config,
      playerOrder: order,
      currentTurnId: order[0]!,
      hEdges: Array.from({ length: n + 1 }, () => Array<string | null>(n).fill(null)),
      vEdges: Array.from({ length: n }, () => Array<string | null>(n + 1).fill(null)),
      boxes: Array.from({ length: n }, () => Array<string | null>(n).fill(null)),
      scores,
      winnerIds: [],
      lastEdge: null,
      lastEvent: `Connect 2 dots — complete a box for +1 pt & bonus turn!`
    };
  },

  validateAction(state, playerId, action): string | null {
    if (action.type !== "claim_edge") return "Unknown Dots action.";
    if (state.phase !== "playing") return "Match finished.";
    if (playerId !== state.currentTurnId) return "Not your turn.";
    const n = state.config.gridSize;
    if (action.kind === "h") {
      if (
        !Number.isInteger(action.row) ||
        !Number.isInteger(action.col) ||
        action.row < 0 ||
        action.row > n ||
        action.col < 0 ||
        action.col >= n
      ) {
        return "Invalid edge coordinates.";
      }
      if (state.hEdges[action.row]![action.col] !== null) return "Edge already claimed.";
      return null;
    }
    if (
      !Number.isInteger(action.row) ||
      !Number.isInteger(action.col) ||
      action.row < 0 ||
      action.row >= n ||
      action.col < 0 ||
      action.col > n
    ) {
      return "Invalid edge coordinates.";
    }
    if (state.vEdges[action.row]![action.col] !== null) return "Edge already claimed.";
    return null;
  },

  applyAction(state, playerId, action): DotsPublicState {
    const n = state.config.gridSize;
    const hEdges = state.hEdges.map((r) => [...r]);
    const vEdges = state.vEdges.map((r) => [...r]);
    const boxes = state.boxes.map((r) => [...r]);
    const scores = { ...state.scores };

    if (action.kind === "h") hEdges[action.row]![action.col] = playerId;
    else vEdges[action.row]![action.col] = playerId;

    let gained = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!boxes[r]![c] && countSidesForBox(hEdges, vEdges, r, c) === 4) {
          boxes[r]![c] = playerId;
          gained += 1;
        }
      }
    }

    if (gained > 0) {
      scores[playerId] = (scores[playerId] ?? 0) + gained;
    }

    const totalBoxes = n * n;
    const claimedBoxes = Object.values(scores).reduce((a, b) => a + b, 0);
    if (claimedBoxes >= totalBoxes) {
      const topScore = Math.max(...Object.values(scores));
      const winnerIds = state.playerOrder.filter((id) => scores[id] === topScore);
      return {
        ...state,
        hEdges,
        vEdges,
        boxes,
        scores,
        phase: "match_over",
        winnerIds,
        lastEdge: { ...action, playerId },
        lastEvent:
          winnerIds.length > 1
            ? `Tie game at ${topScore} boxes!`
            : `Match complete — ${topScore} boxes captured!`
      };
    }

    const nextIdx = (state.playerOrder.indexOf(playerId) + 1) % state.playerOrder.length;
    const nextTurnId = gained > 0 ? playerId : state.playerOrder[nextIdx]!;

    return {
      ...state,
      hEdges,
      vEdges,
      boxes,
      scores,
      currentTurnId: nextTurnId,
      lastEdge: { ...action, playerId },
      lastEvent: gained > 0 ? `+${gained} box! Bonus turn!` : "Edge claimed"
    };
  },

  onTimeout(state): DotsPublicState {
    if (state.phase !== "playing") return state;
    const move = this.getBotAction?.(state, state.currentTurnId);
    return move ? this.applyAction(state, state.currentTurnId, move) : state;
  },

  sanitizeForPlayer(state): DotsPublicState {
    return state;
  },

  getBotAction(state, botId): DotsAction | null {
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const n = state.config.gridSize;
    const candidates: DotsAction[] = [];

    for (let r = 0; r <= n; r++) {
      for (let c = 0; c < n; c++) {
        if (state.hEdges[r]![c] === null) candidates.push({ type: "claim_edge", kind: "h", row: r, col: c });
      }
    }
    for (let r = 0; r < n; r++) {
      for (let c = 0; c <= n; c++) {
        if (state.vEdges[r]![c] === null) candidates.push({ type: "claim_edge", kind: "v", row: r, col: c });
      }
    }
    if (candidates.length === 0) return null;

    const adjacentBoxes = (m: DotsAction): [number, number][] => {
      const out: [number, number][] = [];
      if (m.kind === "h") {
        if (m.row > 0) out.push([m.row - 1, m.col]);
        if (m.row < n) out.push([m.row, m.col]);
      } else {
        if (m.col > 0) out.push([m.row, m.col - 1]);
        if (m.col < n) out.push([m.row, m.col]);
      }
      return out;
    };

    // 1. Capture any 3-sided box
    for (const m of candidates) {
      if (adjacentBoxes(m).some(([br, bc]) => countSidesForBox(state.hEdges, state.vEdges, br, bc) === 3)) {
        return m;
      }
    }
    // 2. Avoid creating a 3-sided box if safe moves exist
    const safe = candidates.filter((m) =>
      adjacentBoxes(m).every(([br, bc]) => countSidesForBox(state.hEdges, state.vEdges, br, bc) < 2)
    );
    const pool = safe.length > 0 ? safe : candidates;
    return pool[Math.floor(Math.random() * pool.length)]!;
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
