import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import type {
  CallbreakAction,
  CallbreakCard,
  CallbreakConfig,
  CallbreakMasterState,
  CallbreakPublicState,
  CallbreakSuit,
  CallbreakTrickPlay
} from "./types";

export const defaultCallbreakConfig: CallbreakConfig = {
  rounds: 3
};

const SUITS: CallbreakSuit[] = ["spades", "hearts", "clubs", "diamonds"];
const SUIT_ORDER: Record<CallbreakSuit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3
};

function createDeck(): CallbreakCard[] {
  const deck: CallbreakCard[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) {
      deck.push({
        id: `${suit[0]}-${rank}`,
        suit,
        rank
      });
    }
  }
  return cryptoShuffle(deck);
}

function sortHand(hand: CallbreakCard[]): CallbreakCard[] {
  return [...hand].sort((a, b) => {
    if (a.suit !== b.suit) return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    return b.rank - a.rank;
  });
}

function currentWinningPlay(
  trick: CallbreakTrickPlay[],
  leadSuit: CallbreakSuit | null
): CallbreakTrickPlay | null {
  if (trick.length === 0 || !leadSuit) return null;
  let best = trick[0]!;
  for (let i = 1; i < trick.length; i++) {
    const cand = trick[i]!;
    if (best.card.suit === "spades") {
      if (cand.card.suit === "spades" && cand.card.rank > best.card.rank) {
        best = cand;
      }
    } else if (cand.card.suit === "spades") {
      best = cand;
    } else if (cand.card.suit === leadSuit && cand.card.rank > best.card.rank) {
      best = cand;
    }
  }
  return best;
}

export function getLegalCallbreakCardIds(
  hand: CallbreakCard[],
  trick: CallbreakTrickPlay[],
  leadSuit: CallbreakSuit | null
): string[] {
  if (hand.length === 0) return [];
  if (trick.length === 0 || !leadSuit) {
    return hand.map((c) => c.id);
  }

  const best = currentWinningPlay(trick, leadSuit);
  const ofLead = hand.filter((c) => c.suit === leadSuit);
  if (ofLead.length > 0) {
    if (best && best.card.suit === leadSuit) {
      const beaters = ofLead.filter((c) => c.rank > best.card.rank);
      if (beaters.length > 0) return beaters.map((c) => c.id);
    }
    return ofLead.map((c) => c.id);
  }

  const spades = hand.filter((c) => c.suit === "spades");
  if (spades.length > 0) {
    if (best && best.card.suit === "spades") {
      const higherSpades = spades.filter((c) => c.rank > best.card.rank);
      if (higherSpades.length > 0) return higherSpades.map((c) => c.id);
      return hand.map((c) => c.id);
    }
    return spades.map((c) => c.id);
  }

  return hand.map((c) => c.id);
}

function dealRoundState(
  prev: CallbreakMasterState,
  round: number,
  dealerIndex: number
): CallbreakMasterState {
  const deck = createDeck();
  const cardsPerPlayer = 13;
  const hands: Record<string, CallbreakCard[]> = {};
  const bids: Record<string, number | null> = {};
  const tricksWon: Record<string, number> = {};

  prev.playerOrder.forEach((pid, idx) => {
    const start = idx * cardsPerPlayer;
    hands[pid] = sortHand(deck.slice(start, start + cardsPerPlayer));
    bids[pid] = null;
    tricksWon[pid] = 0;
  });

  return {
    ...prev,
    phase: "bid",
    round,
    dealerIndex,
    turnIndex: (dealerIndex + 1) % prev.playerOrder.length,
    hands,
    bids,
    tricksWon,
    currentTrick: [],
    leadSuit: null,
    trickNumber: 1,
    lastTrick: null,
    lastEvent: `Round ${round}: Place your Callbreak bid (1–8). Spades are trump.`
  };
}

const SUIT_GLYPH_TXT: Record<CallbreakSuit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣"
};

function cardDisplayLabel(card: CallbreakCard): string {
  const r =
    card.rank === 14
      ? "A"
      : card.rank === 13
        ? "K"
        : card.rank === 12
          ? "Q"
          : card.rank === 11
            ? "J"
            : String(card.rank);
  return `${r}${SUIT_GLYPH_TXT[card.suit]}`;
}

function trickWinReason(
  winningPlay: CallbreakTrickPlay,
  trick: CallbreakTrickPlay[],
  leadSuit: CallbreakSuit
): string {
  const cLabel = cardDisplayLabel(winningPlay.card);
  const hadSpades = trick.some((p) => p.card.suit === "spades");
  if (winningPlay.card.suit === "spades" && (leadSuit !== "spades" || hadSpades)) {
    return leadSuit === "spades"
      ? `${cLabel} · Highest Trump ♠`
      : `${cLabel} · Trumped with ♠`;
  }
  return `${cLabel} · Highest ${SUIT_GLYPH_TXT[leadSuit]}`;
}

function roundDecimal(n: number): number {
  return Math.round(n * 10) / 10;
}

function scoreCompletedRound(state: CallbreakMasterState): CallbreakMasterState {
  const deltas: Record<string, number> = {};
  const finalBids: Record<string, number> = {};
  const nextScores = { ...state.scores };

  for (const pid of state.playerOrder) {
    const bid = state.bids[pid] ?? 1;
    const won = state.tricksWon[pid] ?? 0;
    finalBids[pid] = bid;
    const delta =
      won >= bid ? roundDecimal(bid + (won - bid) * 0.1) : -bid;
    deltas[pid] = delta;
    nextScores[pid] = roundDecimal((nextScores[pid] ?? 0) + delta);
  }

  const summary = {
    round: state.round,
    bids: finalBids,
    tricksWon: { ...state.tricksWon },
    deltas
  };

  const isLastRound = state.round >= state.maxRounds;
  if (isLastRound) {
    const maxScore = Math.max(...state.playerOrder.map((id) => nextScores[id] ?? 0));
    const winnerIds = state.playerOrder.filter(
      (id) => (nextScores[id] ?? 0) === maxScore
    );
    return {
      ...state,
      phase: "match_over",
      scores: nextScores,
      roundHistory: [...state.roundHistory, summary],
      winnerIds,
      lastEvent: `Match complete! Final Callbreak standings locked.`
    };
  }

  return {
    ...state,
    phase: "round_over",
    scores: nextScores,
    roundHistory: [...state.roundHistory, summary],
    lastEvent: `Round ${state.round} complete! Ready for Round ${state.round + 1}.`
  };
}

export const callbreakModule: GameModule<
  CallbreakMasterState,
  CallbreakAction,
  CallbreakConfig,
  CallbreakPublicState
> = {
  id: "callbreak",
  minPlayers: 2,
  maxPlayers: 4,
  defaultConfig: defaultCallbreakConfig,

  init(players: Player[], config: CallbreakConfig): CallbreakMasterState {
    const order = players.filter((p) => !p.isSpectator).map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const id of order) scores[id] = 0;

    const base: CallbreakMasterState = {
      playerOrder: order,
      config: { rounds: config.rounds === 5 ? 5 : 3 },
      phase: "bid",
      round: 1,
      maxRounds: config.rounds === 5 ? 5 : 3,
      dealerIndex: 0,
      turnIndex: order.length > 1 ? 1 : 0,
      hands: {},
      bids: {},
      tricksWon: {},
      currentTrick: [],
      leadSuit: null,
      trickNumber: 1,
      lastTrick: null,
      scores,
      roundHistory: [],
      winnerIds: [],
      lastEvent: ""
    };

    return dealRoundState(base, 1, 0);
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase === "match_over") return "Match has ended.";
    if (!state.playerOrder.includes(playerId)) return "Not an active player.";

    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round is still in progress.";
      return null;
    }

    const activeId = state.playerOrder[state.turnIndex];
    if (activeId !== playerId) return "Not your turn.";

    if (action.type === "bid") {
      if (state.phase !== "bid") return "Bidding has closed.";
      if (!Number.isInteger(action.amount) || action.amount < 1 || action.amount > 8) {
        return "Bid must be between 1 and 8.";
      }
      return null;
    }

    if (action.type === "play_card") {
      if (state.phase !== "play") return "Waiting for bids first.";
      const hand = state.hands[playerId] ?? [];
      const card = hand.find((c) => c.id === action.cardId);
      if (!card) return "Card not in hand.";
      const legal = getLegalCallbreakCardIds(hand, state.currentTrick, state.leadSuit);
      if (!legal.includes(card.id)) {
        return "Must follow suit or play a higher trump/card when able.";
      }
      return null;
    }

    return "Invalid action.";
  },

  applyAction(state, playerId, action): CallbreakMasterState {
    if (action.type === "next_round") {
      const nextDealer = (state.dealerIndex + 1) % state.playerOrder.length;
      return dealRoundState(state, state.round + 1, nextDealer);
    }

    if (action.type === "bid") {
      const bids = { ...state.bids, [playerId]: action.amount };
      const allBid = state.playerOrder.every((id) => bids[id] !== null);
      if (allBid) {
        return {
          ...state,
          bids,
          phase: "play",
          turnIndex: (state.dealerIndex + 1) % state.playerOrder.length,
          lastEvent: `All bids locked! Trick 1 begins.`
        };
      }
      return {
        ...state,
        bids,
        turnIndex: (state.turnIndex + 1) % state.playerOrder.length,
        lastEvent: `Bid of ${action.amount} placed.`
      };
    }

    if (action.type === "play_card") {
      const hand = state.hands[playerId] ?? [];
      const card = hand.find((c) => c.id === action.cardId);
      if (!card) return state;

      const nextHand = hand.filter((c) => c.id !== card.id);
      const hands = { ...state.hands, [playerId]: nextHand };
      const nextTrick = [...state.currentTrick, { playerId, card }];
      const nextLeadSuit = state.leadSuit ?? card.suit;

      if (nextTrick.length < state.playerOrder.length) {
        return {
          ...state,
          hands,
          currentTrick: nextTrick,
          leadSuit: nextLeadSuit,
          turnIndex: (state.turnIndex + 1) % state.playerOrder.length
        };
      }

      const winningPlay = currentWinningPlay(nextTrick, nextLeadSuit)!;
      const winnerId = winningPlay.playerId;
      const tricksWon = {
        ...state.tricksWon,
        [winnerId]: (state.tricksWon[winnerId] ?? 0) + 1
      };
      const reason = trickWinReason(winningPlay, nextTrick, nextLeadSuit);
      const trickSummary = {
        plays: nextTrick,
        winnerId,
        winningCardId: winningPlay.card.id,
        reason,
        trickNumber: state.trickNumber
      };

      const cardsLeft = Object.values(hands).some((h) => h.length > 0);
      if (!cardsLeft) {
        return scoreCompletedRound({
          ...state,
          hands,
          tricksWon,
          currentTrick: [],
          leadSuit: null,
          lastTrick: trickSummary
        });
      }

      const winnerIndex = state.playerOrder.indexOf(winnerId);
      return {
        ...state,
        hands,
        tricksWon,
        currentTrick: [],
        leadSuit: null,
        trickNumber: state.trickNumber + 1,
        lastTrick: trickSummary,
        turnIndex: winnerIndex >= 0 ? winnerIndex : 0,
        lastEvent: `Trick ${state.trickNumber}: ${reason}`
      };
    }

    return state;
  },

  onTimeout(state): CallbreakMasterState {
    if (state.phase === "match_over") return state;
    if (state.phase === "round_over") {
      return this.applyAction(state, state.playerOrder[0]!, { type: "next_round" });
    }
    const activeId = state.playerOrder[state.turnIndex];
    if (!activeId) return state;
    if (state.phase === "bid") {
      return this.applyAction(state, activeId, { type: "bid", amount: 2 });
    }
    const hand = state.hands[activeId] ?? [];
    const legal = getLegalCallbreakCardIds(hand, state.currentTrick, state.leadSuit);
    if (legal.length === 0) return state;
    return this.applyAction(state, activeId, {
      type: "play_card",
      cardId: legal[0]!
    });
  },

  sanitizeForPlayer(state, viewerId): CallbreakPublicState {
    const activeId =
      state.phase === "bid" || state.phase === "play"
        ? (state.playerOrder[state.turnIndex] ?? null)
        : null;
    const myHand = state.hands[viewerId] ?? [];
    const legalCardIds =
      state.phase === "play" && activeId === viewerId
        ? getLegalCallbreakCardIds(myHand, state.currentTrick, state.leadSuit)
        : [];
    const handCounts: Record<string, number> = {};
    for (const pid of state.playerOrder) {
      handCounts[pid] = (state.hands[pid] ?? []).length;
    }

    return {
      game: "callbreak",
      config: state.config,
      phase: state.phase,
      playerOrder: state.playerOrder,
      round: state.round,
      maxRounds: state.maxRounds,
      dealerId: state.playerOrder[state.dealerIndex] ?? state.playerOrder[0]!,
      currentTurnId: activeId,
      myHand,
      legalCardIds,
      handCounts,
      bids: state.bids,
      tricksWon: state.tricksWon,
      currentTrick: state.currentTrick,
      leadSuit: state.leadSuit,
      trickNumber: state.trickNumber,
      lastTrick: state.lastTrick,
      scores: state.scores,
      roundHistory: state.roundHistory,
      winnerIds: state.winnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): CallbreakAction | null {
    if (state.phase === "match_over") return null;
    if (state.phase === "round_over") {
      return botId === state.playerOrder[0] ? { type: "next_round" } : null;
    }
    const activeId = state.playerOrder[state.turnIndex];
    if (activeId !== botId) return null;

    if (state.phase === "bid") {
      const hand = state.hands[botId] ?? [];
      const highCards = hand.filter((c) => c.rank >= 13).length;
      const spades = hand.filter((c) => c.suit === "spades" && c.rank >= 10).length;
      const estimate = Math.min(7, Math.max(1, Math.round(highCards * 0.7 + spades * 0.8 + 0.5)));
      return { type: "bid", amount: estimate };
    }

    if (state.phase === "play") {
      const hand = state.hands[botId] ?? [];
      const legal = getLegalCallbreakCardIds(hand, state.currentTrick, state.leadSuit);
      if (legal.length === 0) return null;
      const legalCards = hand.filter((c) => legal.includes(c.id));
      legalCards.sort((a, b) => a.rank - b.rank);
      const bid = state.bids[botId] ?? 2;
      const won = state.tricksWon[botId] ?? 0;
      const needMore = won < bid;
      const chosen = needMore
        ? legalCards[legalCards.length - 1]!
        : legalCards[0]!;
      return { type: "play_card", cardId: chosen.id };
    }

    return null;
  },

  getBotDelayMs: (state) => {
    if (state.phase === "play" && state.currentTrick.length === 0 && state.lastTrick) {
      return 2650;
    }
    return 1450;
  },
  getActiveTurnPlayerIds: (state) => {
    if (state.phase !== "bid" && state.phase !== "play") return [];
    const activeId = state.playerOrder[state.turnIndex];
    return activeId ? [activeId] : [];
  },
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
