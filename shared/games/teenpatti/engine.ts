import type { GameModule, Player } from "../../engine";
import { cryptoShuffle } from "../../random";
import type {
  TeenPattiAction,
  TeenPattiConfig,
  TeenPattiMasterState,
  TeenPattiPlayerMaster,
  TeenPattiPlayerPublic,
  TeenPattiPublicState
} from "./types";

export const defaultTeenPattiConfig: TeenPattiConfig = {
  bootAmount: 20,
  startingStack: 1000,
  maxHands: 8
};

const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];
const SUITS = ["s", "h", "d", "c"];
const RANK_VAL: Record<string, number> = Object.fromEntries(RANKS.map((r, i) => [r, i + 2]));

function buildDeck(): string[] {
  const deck: string[] = [];
  for (const r of RANKS) for (const s of SUITS) deck.push(`${r}${s}`);
  return cryptoShuffle(deck);
}

/**
 * Evaluates a 3-card Teen Patti hand:
 * Category 6: Trail (3 of a kind)
 * Category 5: Pure Sequence (Straight Flush; A-K-Q > A-2-3 > K-Q-J...)
 * Category 4: Sequence (Straight)
 * Category 3: Color (Flush)
 * Category 2: Pair
 * Category 1: High Card
 */
export function evaluateTeenPattiHand(cards: string[]): { score: number; label: string } {
  const vals = cards.map((c) => RANK_VAL[c[0]!] ?? 2).sort((a, b) => b - a);
  const suits = cards.map((c) => c[1]!);
  const isFlush = suits[0] === suits[1] && suits[1] === suits[2];

  const isTrail = vals[0] === vals[1] && vals[1] === vals[2];
  if (isTrail) {
    return { score: 6_000_000 + vals[0]! * 100, label: "Trail (Trio)" };
  }

  const isNormalSeq = vals[0]! - 1 === vals[1]! && vals[1]! - 1 === vals[2]!;
  const isAceLowSeq = vals[0] === 14 && vals[1] === 3 && vals[2] === 2;
  const isSeq = isNormalSeq || isAceLowSeq;
  const seqHigh = isAceLowSeq ? 13.5 : vals[0]!;

  if (isFlush && isSeq) {
    return { score: 5_000_000 + Math.round(seqHigh * 100), label: "Pure Sequence" };
  }
  if (isSeq) {
    return { score: 4_000_000 + Math.round(seqHigh * 100), label: "Sequence" };
  }
  if (isFlush) {
    return {
      score: 3_000_000 + vals[0]! * 400 + vals[1]! * 20 + vals[2]!,
      label: "Color (Flush)"
    };
  }
  if (vals[0] === vals[1] || vals[1] === vals[2] || vals[0] === vals[2]) {
    const pairVal = vals[0] === vals[1] ? vals[0]! : vals[2]!;
    const kicker = vals[0] === vals[1] ? vals[2]! : vals[0] === vals[2] ? vals[1]! : vals[0]!;
    return { score: 2_000_000 + pairVal * 100 + kicker, label: "Pair" };
  }
  return {
    score: 1_000_000 + vals[0]! * 400 + vals[1]! * 20 + vals[2]!,
    label: "High Card"
  };
}

function dealHand(
  order: string[],
  stacks: Record<string, number>,
  config: TeenPattiConfig,
  handNumber: number,
  dealerIndex: number
): TeenPattiMasterState {
  const eligible = order.filter((id) => (stacks[id] ?? 0) > 0);
  if (eligible.length <= 1 || (config.maxHands > 0 && handNumber > config.maxHands)) {
    const maxStack = Math.max(...order.map((id) => stacks[id] ?? 0));
    const matchWinnerIds = order.filter((id) => (stacks[id] ?? 0) === maxStack);
    const players: Record<string, TeenPattiPlayerMaster> = {};
    for (const id of order) {
      players[id] = {
        playerId: id,
        stack: stacks[id] ?? 0,
        cards: [],
        seen: false,
        folded: true,
        totalBet: 0,
        lastAction: null
      };
    }
    return {
      phase: "match_over",
      config,
      handNumber: Math.max(1, handNumber - 1),
      dealerIndex,
      currentTurnIndex: 0,
      playerOrder: order,
      players,
      pot: 0,
      currentStake: config.bootAmount,
      winnerIds: matchWinnerIds,
      matchWinnerIds,
      winningHandLabel: null,
      lastEvent: "Match Over!"
    };
  }

  const deck = buildDeck();
  const players: Record<string, TeenPattiPlayerMaster> = {};
  let pot = 0;

  for (const id of order) {
    const stack = stacks[id] ?? 0;
    const canPlay = stack > 0;
    const ante = canPlay ? Math.min(stack, config.bootAmount) : 0;
    pot += ante;
    players[id] = {
      playerId: id,
      stack: stack - ante,
      cards: canPlay ? [deck.pop()!, deck.pop()!, deck.pop()!] : [],
      seen: false,
      folded: !canPlay,
      totalBet: ante,
      lastAction: canPlay ? `Boot $${ante}` : "Busted"
    };
  }

  let firstTurn = (dealerIndex + 1) % order.length;
  for (let i = 0; i < order.length; i++) {
    const cand = order[(dealerIndex + 1 + i) % order.length]!;
    if (!players[cand]!.folded) {
      firstTurn = (dealerIndex + 1 + i) % order.length;
      break;
    }
  }

  return {
    phase: "playing",
    config,
    handNumber,
    dealerIndex,
    currentTurnIndex: firstTurn,
    playerOrder: order,
    players,
    pot,
    currentStake: config.bootAmount,
    winnerIds: [],
    matchWinnerIds: [],
    winningHandLabel: null,
    lastEvent: `Hand #${handNumber} dealt! Boot $${config.bootAmount}`
  };
}

function activePlayerIds(state: TeenPattiMasterState): string[] {
  return state.playerOrder.filter((id) => !state.players[id]!.folded);
}

function nextActiveIndex(state: TeenPattiMasterState): number {
  const n = state.playerOrder.length;
  for (let step = 1; step <= n; step++) {
    const idx = (state.currentTurnIndex + step) % n;
    const p = state.players[state.playerOrder[idx]!]!;
    if (!p.folded && p.stack > 0) return idx;
  }
  return state.currentTurnIndex;
}

function settleShowdown(state: TeenPattiMasterState, customEvent?: string): TeenPattiMasterState {
  const contenders = activePlayerIds(state);
  let bestScore = -1;
  let bestLabel = "High Card";
  let winners: string[] = [];

  for (const id of contenders) {
    const ev = evaluateTeenPattiHand(state.players[id]!.cards);
    if (ev.score > bestScore) {
      bestScore = ev.score;
      bestLabel = ev.label;
      winners = [id];
    } else if (ev.score === bestScore) {
      winners.push(id);
    }
  }

  const share = winners.length > 0 ? Math.floor(state.pot / winners.length) : 0;
  const players = { ...state.players };
  for (const w of winners) {
    players[w] = { ...players[w]!, stack: players[w]!.stack + share, seen: true };
  }
  for (const c of contenders) {
    players[c] = { ...players[c]!, seen: true };
  }

  const stacksNow = Object.fromEntries(state.playerOrder.map((id) => [id, players[id]!.stack]));
  const alive = state.playerOrder.filter((id) => stacksNow[id]! > 0);
  const reachedMax = state.config.maxHands > 0 && state.handNumber >= state.config.maxHands;
  const matchOver = alive.length <= 1 || reachedMax;
  const maxStack = Math.max(...Object.values(stacksNow));
  const matchWinnerIds = matchOver
    ? state.playerOrder.filter((id) => stacksNow[id] === maxStack)
    : [];

  return {
    ...state,
    phase: matchOver ? "match_over" : "hand_over",
    players,
    winnerIds: winners,
    matchWinnerIds,
    winningHandLabel: bestLabel,
    lastEvent: customEvent ?? `Showdown won with ${bestLabel} ($${state.pot} pot)!`
  };
}

export const teenpattiModule: GameModule<
  TeenPattiMasterState,
  TeenPattiAction,
  TeenPattiConfig,
  TeenPattiPublicState
> = {
  id: "teenpatti",
  minPlayers: 2,
  maxPlayers: 8,
  defaultConfig: defaultTeenPattiConfig,

  init(players: Player[], config: TeenPattiConfig): TeenPattiMasterState {
    const order = players.map((p) => p.id);
    const stacks = Object.fromEntries(order.map((id) => [id, config.startingStack]));
    return dealHand(order, stacks, config, 1, 0);
  },

  validateAction(state, playerId, action): string | null {
    if (action.type === "next_hand") {
      if (state.phase !== "hand_over") return "Hand not over.";
      return null;
    }
    if (state.phase !== "playing") return "Hand already finished.";
    const activeId = state.playerOrder[state.currentTurnIndex];
    if (action.type === "see_cards") {
      const p = state.players[playerId];
      if (!p || p.folded) return "Not active.";
      if (p.seen) return "Already seen.";
      return null;
    }
    if (playerId !== activeId) return "Wait for your turn.";
    if (action.type === "show") {
      if (activePlayerIds(state).length !== 2) return "Show requires 2 players remaining.";
      return null;
    }
    if (action.type === "chaal" || action.type === "fold") return null;
    return "Unknown Teen Patti action.";
  },

  applyAction(state, playerId, action): TeenPattiMasterState {
    if (action.type === "next_hand") {
      const stacks = Object.fromEntries(
        state.playerOrder.map((id) => [id, state.players[id]!.stack])
      );
      return dealHand(
        state.playerOrder,
        stacks,
        state.config,
        state.handNumber + 1,
        (state.dealerIndex + 1) % state.playerOrder.length
      );
    }

    if (action.type === "see_cards") {
      const players = {
        ...state.players,
        [playerId]: { ...state.players[playerId]!, seen: true }
      };
      return {
        ...state,
        players,
        lastEvent: "Player looked at their 3 cards."
      };
    }

    if (action.type === "fold") {
      const players = {
        ...state.players,
        [playerId]: { ...state.players[playerId]!, folded: true, lastAction: "Packed" }
      };
      const next: TeenPattiMasterState = { ...state, players };
      if (activePlayerIds(next).length <= 1) {
        return settleShowdown(next, "Opponents packed — pot awarded!");
      }
      return {
        ...next,
        currentTurnIndex: nextActiveIndex(next),
        lastEvent: "Packed cards."
      };
    }

    if (action.type === "show") {
      const p = state.players[playerId]!;
      const cost = Math.min(p.stack, p.seen ? state.currentStake * 2 : state.currentStake);
      const players = {
        ...state.players,
        [playerId]: {
          ...p,
          stack: p.stack - cost,
          totalBet: p.totalBet + cost,
          lastAction: `Show $${cost}`
        }
      };
      return settleShowdown({ ...state, players, pot: state.pot + cost });
    }

    // Chaal / Blind
    const p = state.players[playerId]!;
    const mult = action.doubleStake ? 2 : 1;
    const nextStake = Math.min(state.config.bootAmount * 16, state.currentStake * mult);
    const betCost = Math.min(p.stack, p.seen ? nextStake * 2 : nextStake);
    const players = {
      ...state.players,
      [playerId]: {
        ...p,
        stack: p.stack - betCost,
        totalBet: p.totalBet + betCost,
        lastAction: `${p.seen ? "Chaal" : "Blind"} $${betCost}`
      }
    };
    const nextState: TeenPattiMasterState = {
      ...state,
      players,
      pot: state.pot + betCost,
      currentStake: nextStake
    };

    // If everyone active has 0 stack left, go straight to showdown
    if (activePlayerIds(nextState).every((id) => nextState.players[id]!.stack === 0)) {
      return settleShowdown(nextState, "All-in showdown!");
    }

    return {
      ...nextState,
      currentTurnIndex: nextActiveIndex(nextState),
      lastEvent: `${p.seen ? "Chaal" : "Blind"} $${betCost}`
    };
  },

  onTimeout(state): TeenPattiMasterState {
    if (state.phase === "hand_over") {
      return this.applyAction(state, state.playerOrder[0]!, { type: "next_hand" });
    }
    if (state.phase !== "playing") return state;
    const activeId = state.playerOrder[state.currentTurnIndex]!;
    return this.applyAction(state, activeId, { type: "fold" });
  },

  sanitizeForPlayer(state, viewerId): TeenPattiPublicState {
    const players: Record<string, TeenPattiPlayerPublic> = {};
    const revealAll = state.phase !== "playing";
    for (const id of state.playerOrder) {
      const mp = state.players[id]!;
      const canSee =
        revealAll || (id === viewerId && mp.seen);
      players[id] = {
        playerId: id,
        stack: mp.stack,
        cards: canSee ? mp.cards : mp.cards.map(() => null),
        seen: mp.seen,
        folded: mp.folded,
        totalBet: mp.totalBet,
        lastAction: mp.lastAction
      };
    }
    return {
      phase: state.phase,
      config: state.config,
      handNumber: state.handNumber,
      dealerIndex: state.dealerIndex,
      currentTurnIndex: state.currentTurnIndex,
      playerOrder: state.playerOrder,
      players,
      pot: state.pot,
      currentStake: state.currentStake,
      winnerIds: state.winnerIds,
      matchWinnerIds: state.matchWinnerIds,
      winningHandLabel: state.winningHandLabel,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): TeenPattiAction | null {
    if (state.phase === "hand_over") return { type: "next_hand" };
    if (state.phase !== "playing") return null;
    if (state.playerOrder[state.currentTurnIndex] !== botId) return null;
    const p = state.players[botId]!;
    if (!p.seen && Math.random() < 0.5) return { type: "see_cards" };
    const ev = evaluateTeenPattiHand(p.cards);
    if (activePlayerIds(state).length === 2 && (ev.score >= 2_000_000 || Math.random() < 0.35)) {
      return { type: "show" };
    }
    if (p.seen && ev.score < 1_004_000 && state.pot > state.config.bootAmount * 6) {
      return { type: "fold" };
    }
    return { type: "chaal", doubleStake: ev.score >= 3_000_000 && Math.random() < 0.4 };
  },

  getBotDelayMs(): number {
    return 1150;
  },

  getActiveTurnPlayerIds(state): string[] {
    return state.phase === "playing" ? [state.playerOrder[state.currentTurnIndex]!] : [];
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerIds;
  }
};
