import type { GameModule, Player } from "../../engine";
import type { RpsAction, RpsConfig, RpsMasterState, RpsMove, RpsPublicState } from "./types";

export const defaultRpsConfig: RpsConfig = {
  variant: "classic",
  targetWins: 3
};

const BEATS: Record<RpsMove, RpsMove[]> = {
  rock: ["scissors", "lizard"],
  paper: ["rock", "spock"],
  scissors: ["paper", "lizard"],
  lizard: ["paper", "spock"],
  spock: ["rock", "scissors"]
};

const CLASSIC_MOVES: RpsMove[] = ["rock", "paper", "scissors"];
const SPOCK_MOVES: RpsMove[] = ["rock", "paper", "scissors", "lizard", "spock"];

function resolveRound(state: RpsMasterState): RpsMasterState {
  const revealedPicks: Record<string, RpsMove> = {};
  const available = state.config.variant === "spock" ? SPOCK_MOVES : CLASSIC_MOVES;

  for (const pid of state.playerOrder) {
    revealedPicks[pid] =
      state.picks[pid] ?? available[Math.floor(Math.random() * available.length)]!;
  }

  const netWins: Record<string, number> = {};
  for (const pid of state.playerOrder) {
    let pts = 0;
    const myMove = revealedPicks[pid]!;
    for (const opp of state.playerOrder) {
      if (opp === pid) continue;
      if (BEATS[myMove].includes(revealedPicks[opp]!)) {
        pts += 1;
      }
    }
    netWins[pid] = pts;
  }

  const bestNet = Math.max(...Object.values(netWins));
  const topIds = bestNet > 0 ? state.playerOrder.filter((id) => netWins[id] === bestNet) : [];
  const allTied = topIds.length === 0 || topIds.length === state.playerOrder.length;
  const roundWinnerIds = allTied ? [] : topIds;

  const scores = { ...state.scores };
  for (const w of roundWinnerIds) {
    scores[w] = (scores[w] ?? 0) + 1;
  }

  const matchWinners = state.playerOrder.filter(
    (id) => (scores[id] ?? 0) >= state.config.targetWins
  );

  if (matchWinners.length > 0) {
    return {
      ...state,
      phase: "match_over",
      revealedPicks,
      scores,
      roundWinnerIds,
      matchWinnerIds: matchWinners,
      lastEvent: `Match Complete!`
    };
  }

  return {
    ...state,
    phase: "round_over",
    revealedPicks,
    scores,
    roundWinnerIds,
    lastEvent:
      roundWinnerIds.length === 0
        ? "Tie round — throw again!"
        : `Round ${state.roundNumber} decided!`
  };
}

export const rpsModule: GameModule<
  RpsMasterState,
  RpsAction,
  RpsConfig,
  RpsPublicState
> = {
  id: "rps",
  minPlayers: 2,
  maxPlayers: 8,
  defaultConfig: defaultRpsConfig,

  init(players: Player[], config: RpsConfig): RpsMasterState {
    const order = players.map((p) => p.id);
    const picks: Record<string, RpsMove | null> = {};
    const scores: Record<string, number> = {};
    for (const pid of order) {
      picks[pid] = null;
      scores[pid] = 0;
    }
    return {
      phase: "picking",
      config,
      roundNumber: 1,
      playerOrder: order,
      picks,
      revealedPicks: {},
      scores,
      roundWinnerIds: [],
      matchWinnerIds: [],
      lastEvent: `Round 1: Lock your secret throw!`
    };
  },

  validateAction(state, playerId, action): string | null {
    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round is still active.";
      return null;
    }
    if (action.type !== "pick") return "Unknown RPS action.";
    if (state.phase !== "picking") return "Round already revealed.";
    if (!state.playerOrder.includes(playerId)) return "Not seated.";
    const allowed = state.config.variant === "spock" ? SPOCK_MOVES : CLASSIC_MOVES;
    if (!allowed.includes(action.move)) return "Invalid throw for this mode.";
    if (state.picks[playerId]) return "You already locked your throw.";
    return null;
  },

  applyAction(state, playerId, action): RpsMasterState {
    if (action.type === "next_round") {
      const picks: Record<string, RpsMove | null> = {};
      for (const pid of state.playerOrder) picks[pid] = null;
      return {
        ...state,
        phase: "picking",
        roundNumber: state.roundNumber + 1,
        picks,
        revealedPicks: {},
        roundWinnerIds: [],
        lastEvent: `Round ${state.roundNumber + 1}: Lock your throw!`
      };
    }

    const picks = { ...state.picks, [playerId]: action.move };
    const nextState: RpsMasterState = { ...state, picks };
    const allPicked = state.playerOrder.every((id) => Boolean(picks[id]));
    if (allPicked) {
      return resolveRound(nextState);
    }
    return {
      ...nextState,
      lastEvent: `Waiting for remaining players to lock in...`
    };
  },

  onTimeout(state): RpsMasterState {
    if (state.phase === "round_over") {
      return this.applyAction(state, state.playerOrder[0]!, { type: "next_round" });
    }
    if (state.phase === "picking") {
      return resolveRound(state);
    }
    return state;
  },

  sanitizeForPlayer(state, viewerId): RpsPublicState {
    return {
      phase: state.phase,
      config: state.config,
      roundNumber: state.roundNumber,
      playerOrder: state.playerOrder,
      pickedIds: state.playerOrder.filter((id) => Boolean(state.picks[id])),
      myPick: state.picks[viewerId] ?? null,
      revealedPicks: state.phase === "picking" ? {} : state.revealedPicks,
      scores: state.scores,
      roundWinnerIds: state.roundWinnerIds,
      matchWinnerIds: state.matchWinnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): RpsAction | null {
    if (state.phase !== "picking" || state.picks[botId]) return null;
    const pool = state.config.variant === "spock" ? SPOCK_MOVES : CLASSIC_MOVES;
    return { type: "pick", move: pool[Math.floor(Math.random() * pool.length)]! };
  },

  getBotDelayMs(): number {
    return 1700;
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase !== "picking") return [];
    return state.playerOrder.filter((id) => !state.picks[id]);
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerIds;
  }
};
