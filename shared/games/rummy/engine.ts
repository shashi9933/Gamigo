import type { GameModule, Player } from "../../engine";
import { cryptoShuffle } from "../../random";
import type {
  RummyAction,
  RummyCard,
  RummyConfig,
  RummyMasterState,
  RummyMeld,
  RummyPublicState,
  RummyRoundReveal,
  RummySuit
} from "./types";

export const defaultRummyConfig: RummyConfig = {
  targetPoints: 50
};

const SUITS: RummySuit[] = ["spades", "hearts", "clubs", "diamonds"];
const SUIT_ORDER: Record<RummySuit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3
};

function cardPoints(card: RummyCard): number {
  return card.rank >= 10 ? 10 : card.rank;
}

function createDeck(): RummyCard[] {
  const deck: RummyCard[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ id: `${suit[0]}-${rank}`, suit, rank });
    }
  }
  return cryptoShuffle(deck);
}

function sortHand(hand: RummyCard[]): RummyCard[] {
  return [...hand].sort((a, b) => {
    if (a.suit !== b.suit) return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    return a.rank - b.rank;
  });
}

function generateAllMelds(hand: RummyCard[]): { mask: number; meld: RummyMeld }[] {
  const results: { mask: number; meld: RummyMeld }[] = [];
  const n = hand.length;
  const idxMap = new Map<string, number>();
  hand.forEach((c, idx) => idxMap.set(c.id, idx));

  // Sets (3 or 4 of a rank)
  const byRank = new Map<number, number[]>();
  hand.forEach((c, idx) => {
    const arr = byRank.get(c.rank) ?? [];
    arr.push(idx);
    byRank.set(c.rank, arr);
  });
  for (const indices of byRank.values()) {
    if (indices.length === 3) {
      const mask = (1 << indices[0]!) | (1 << indices[1]!) | (1 << indices[2]!);
      results.push({
        mask,
        meld: { kind: "set", cards: indices.map((i) => hand[i]!) }
      });
    } else if (indices.length === 4) {
      const mask4 =
        (1 << indices[0]!) |
        (1 << indices[1]!) |
        (1 << indices[2]!) |
        (1 << indices[3]!);
      results.push({
        mask: mask4,
        meld: { kind: "set", cards: indices.map((i) => hand[i]!) }
      });
      for (let omit = 0; omit < 4; omit++) {
        const sub = indices.filter((_, k) => k !== omit);
        const mask3 = (1 << sub[0]!) | (1 << sub[1]!) | (1 << sub[2]!);
        results.push({
          mask: mask3,
          meld: { kind: "set", cards: sub.map((i) => hand[i]!) }
        });
      }
    }
  }

  // Runs (3+ consecutive of same suit)
  for (const suit of SUITS) {
    const suited = hand
      .map((c, idx) => ({ c, idx }))
      .filter((x) => x.c.suit === suit)
      .sort((a, b) => a.c.rank - b.c.rank);
    for (let start = 0; start < suited.length; start++) {
      let run: { c: RummyCard; idx: number }[] = [suited[start]!];
      let mask = 1 << suited[start]!.idx;
      for (let end = start + 1; end < suited.length; end++) {
        if (suited[end]!.c.rank === run[run.length - 1]!.c.rank + 1) {
          run = [...run, suited[end]!];
          mask |= 1 << suited[end]!.idx;
          if (run.length >= 3) {
            results.push({
              mask,
              meld: { kind: "run", cards: run.map((x) => x.c) }
            });
          }
        } else {
          break;
        }
      }
    }
  }

  void n;
  return results;
}

export function solveMelds(hand: RummyCard[]): {
  melds: RummyMeld[];
  deadwoodPoints: number;
  deadwoodCards: RummyCard[];
} {
  const totalPoints = hand.reduce((sum, c) => sum + cardPoints(c), 0);
  const candidates = generateAllMelds(hand);
  const candValues = candidates.map((item) => ({
    ...item,
    points: item.meld.cards.reduce((sum, c) => sum + cardPoints(c), 0)
  }));

  let bestSaved = 0;
  let bestMelds: RummyMeld[] = [];
  let bestUsedMask = 0;

  function dfs(pos: number, usedMask: number, saved: number, picked: RummyMeld[]): void {
    if (saved > bestSaved) {
      bestSaved = saved;
      bestMelds = [...picked];
      bestUsedMask = usedMask;
    }
    for (let i = pos; i < candValues.length; i++) {
      const cand = candValues[i]!;
      if ((usedMask & cand.mask) === 0) {
        picked.push(cand.meld);
        dfs(i + 1, usedMask | cand.mask, saved + cand.points, picked);
        picked.pop();
      }
    }
  }

  dfs(0, 0, 0, []);

  const deadwoodCards = hand.filter((_, idx) => (bestUsedMask & (1 << idx)) === 0);
  return {
    melds: bestMelds,
    deadwoodPoints: totalPoints - bestSaved,
    deadwoodCards
  };
}

function getKnockAndGinDiscards(hand: RummyCard[]): {
  knockIds: string[];
  ginIds: string[];
} {
  const knockIds: string[] = [];
  const ginIds: string[] = [];
  for (const candidate of hand) {
    const rest = hand.filter((c) => c.id !== candidate.id);
    const { deadwoodPoints } = solveMelds(rest);
    if (deadwoodPoints === 0) {
      ginIds.push(candidate.id);
      knockIds.push(candidate.id);
    } else if (deadwoodPoints <= 10) {
      knockIds.push(candidate.id);
    }
  }
  return { knockIds, ginIds };
}

function dealRoundState(
  prev: RummyMasterState,
  round: number,
  dealerIndex: number
): RummyMasterState {
  const deck = createDeck();
  const handSize = prev.playerOrder.length === 2 ? 10 : 7;
  let offset = 0;
  const hands: Record<string, RummyCard[]> = {};

  for (const pid of prev.playerOrder) {
    hands[pid] = sortHand(deck.slice(offset, offset + handSize));
    offset += handSize;
  }

  const firstDiscard = deck[offset]!;
  offset += 1;
  const stock = deck.slice(offset);

  return {
    ...prev,
    phase: "play",
    round,
    dealerIndex,
    turnIndex: (dealerIndex + 1) % prev.playerOrder.length,
    turnStep: "draw",
    drawnFromDiscardId: null,
    stock,
    discardPile: [firstDiscard],
    hands,
    lastReveal: null,
    lastEvent: `Round ${round} dealt (${handSize} cards). Draw from stock or discard.`
  };
}

function resolveKnockRound(
  state: RummyMasterState,
  knockerId: string,
  discardCard: RummyCard,
  nextHands: Record<string, RummyCard[]>,
  nextDiscardPile: RummyCard[]
): RummyMasterState {
  const melds: Record<string, RummyMeld[]> = {};
  const deadwood: Record<string, number> = {};

  for (const pid of state.playerOrder) {
    const solved = solveMelds(nextHands[pid] ?? []);
    melds[pid] = solved.melds;
    deadwood[pid] = solved.deadwoodPoints;
  }

  const knockerDw = deadwood[knockerId] ?? 0;
  const wasGin = knockerDw === 0;
  const others = state.playerOrder.filter((id) => id !== knockerId);
  const lowestOtherId = others.reduce((best, id) =>
    (deadwood[id] ?? 999) < (deadwood[best] ?? 999) ? id : best
  , others[0]!);
  const lowestOtherDw = deadwood[lowestOtherId] ?? 0;

  let roundWinnerId = knockerId;
  let wasUndercut = false;
  let pointsAwarded = 0;

  if (wasGin) {
    pointsAwarded =
      25 + others.reduce((sum, id) => sum + (deadwood[id] ?? 0), 0);
  } else if (lowestOtherDw <= knockerDw) {
    wasUndercut = true;
    roundWinnerId = lowestOtherId;
    pointsAwarded = 25 + (knockerDw - lowestOtherDw);
  } else {
    pointsAwarded = others.reduce(
      (sum, id) => sum + Math.max(0, (deadwood[id] ?? 0) - knockerDw),
      0
    );
  }

  const nextScores = {
    ...state.scores,
    [roundWinnerId]: (state.scores[roundWinnerId] ?? 0) + pointsAwarded
  };

  const reveal: RummyRoundReveal = {
    round: state.round,
    winnerId: roundWinnerId,
    wasGin,
    wasUndercut,
    pointsAwarded,
    hands: nextHands,
    melds,
    deadwood
  };

  const reachedTarget =
    (nextScores[roundWinnerId] ?? 0) >= state.config.targetPoints;
  if (reachedTarget) {
    const maxScore = Math.max(...state.playerOrder.map((id) => nextScores[id] ?? 0));
    const winnerIds = state.playerOrder.filter(
      (id) => (nextScores[id] ?? 0) === maxScore
    );
    return {
      ...state,
      hands: nextHands,
      discardPile: nextDiscardPile,
      scores: nextScores,
      phase: "match_over",
      lastReveal: reveal,
      winnerIds,
      lastEvent: wasGin
        ? `GIN! Match won on +${pointsAwarded} pts.`
        : wasUndercut
          ? `Undercut! Match won on +${pointsAwarded} pts.`
          : `Knock wins the match on +${pointsAwarded} pts!`
    };
  }

  void discardCard;
  return {
    ...state,
    hands: nextHands,
    discardPile: nextDiscardPile,
    scores: nextScores,
    phase: "round_over",
    lastReveal: reveal,
    lastEvent: wasGin
      ? `GIN! +${pointsAwarded} points awarded.`
      : wasUndercut
        ? `Undercut! +${pointsAwarded} points to defender.`
        : `Knock wins +${pointsAwarded} points!`
  };
}

export const rummyModule: GameModule<
  RummyMasterState,
  RummyAction,
  RummyConfig,
  RummyPublicState
> = {
  id: "rummy",
  minPlayers: 2,
  maxPlayers: 4,
  defaultConfig: defaultRummyConfig,

  init(players: Player[], config: RummyConfig): RummyMasterState {
    const order = players.filter((p) => !p.isSpectator).map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const id of order) scores[id] = 0;

    const base: RummyMasterState = {
      playerOrder: order,
      config: { targetPoints: config.targetPoints === 100 ? 100 : 50 },
      phase: "play",
      round: 1,
      dealerIndex: 0,
      turnIndex: order.length > 1 ? 1 : 0,
      turnStep: "draw",
      drawnFromDiscardId: null,
      stock: [],
      discardPile: [],
      hands: {},
      scores,
      lastReveal: null,
      winnerIds: [],
      lastEvent: ""
    };

    return dealRoundState(base, 1, 0);
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase === "match_over") return "Match has ended.";
    if (!state.playerOrder.includes(playerId)) return "Not an active player.";

    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round is still active.";
      return null;
    }

    if (state.phase !== "play") return "Round has ended.";
    if (state.playerOrder[state.turnIndex] !== playerId) return "Not your turn.";

    if (action.type === "draw_stock") {
      if (state.turnStep !== "draw") return "Discard a card to finish your turn.";
      return null;
    }

    if (action.type === "draw_discard") {
      if (state.turnStep !== "draw") return "Discard a card to finish your turn.";
      if (state.discardPile.length === 0) return "Discard pile is empty.";
      return null;
    }

    if (action.type === "discard") {
      if (state.turnStep !== "discard") return "Draw a card first.";
      const hand = state.hands[playerId] ?? [];
      if (!hand.some((c) => c.id === action.cardId)) return "Card not in hand.";
      if (state.drawnFromDiscardId === action.cardId) {
        return "Cannot immediately discard the card drawn from discard pile.";
      }
      return null;
    }

    if (action.type === "knock") {
      if (state.turnStep !== "discard") return "Draw a card first.";
      const hand = state.hands[playerId] ?? [];
      if (!hand.some((c) => c.id === action.discardCardId)) return "Card not in hand.";
      const rest = hand.filter((c) => c.id !== action.discardCardId);
      const { deadwoodPoints } = solveMelds(rest);
      if (deadwoodPoints > 10) {
        return "Deadwood must be 10 or less to Knock.";
      }
      return null;
    }

    return "Invalid action.";
  },

  applyAction(state, playerId, action): RummyMasterState {
    if (action.type === "next_round") {
      const nextDealer = (state.dealerIndex + 1) % state.playerOrder.length;
      return dealRoundState(state, state.round + 1, nextDealer);
    }

    if (action.type === "draw_stock") {
      if (state.stock.length === 0) {
        // Wall exhausted -> draw round
        const melds: Record<string, RummyMeld[]> = {};
        const deadwood: Record<string, number> = {};
        for (const pid of state.playerOrder) {
          const solved = solveMelds(state.hands[pid] ?? []);
          melds[pid] = solved.melds;
          deadwood[pid] = solved.deadwoodPoints;
        }
        return {
          ...state,
          phase: "round_over",
          lastReveal: {
            round: state.round,
            winnerId: null,
            wasGin: false,
            wasUndercut: false,
            pointsAwarded: 0,
            hands: state.hands,
            melds,
            deadwood
          },
          lastEvent: "Stock exhausted — Draw round (0 points)."
        };
      }
      const card = state.stock[0]!;
      const nextStock = state.stock.slice(1);
      const nextHand = sortHand([...(state.hands[playerId] ?? []), card]);
      return {
        ...state,
        stock: nextStock,
        hands: { ...state.hands, [playerId]: nextHand },
        turnStep: "discard",
        drawnFromDiscardId: null,
        lastEvent: `Drew from stock (${nextStock.length} left).`
      };
    }

    if (action.type === "draw_discard") {
      const top = state.discardPile[state.discardPile.length - 1];
      if (!top) return state;
      const nextDiscardPile = state.discardPile.slice(0, -1);
      const nextHand = sortHand([...(state.hands[playerId] ?? []), top]);
      return {
        ...state,
        discardPile: nextDiscardPile,
        hands: { ...state.hands, [playerId]: nextHand },
        turnStep: "discard",
        drawnFromDiscardId: top.id,
        lastEvent: `Picked up from discard pile.`
      };
    }

    if (action.type === "discard") {
      const hand = state.hands[playerId] ?? [];
      const card = hand.find((c) => c.id === action.cardId);
      if (!card) return state;
      const nextHand = hand.filter((c) => c.id !== card.id);
      const nextDiscardPile = [...state.discardPile, card];
      const nextHands = { ...state.hands, [playerId]: nextHand };

      // Check auto-draw on empty stock
      if (state.stock.length === 0) {
        const melds: Record<string, RummyMeld[]> = {};
        const deadwood: Record<string, number> = {};
        for (const pid of state.playerOrder) {
          const solved = solveMelds(nextHands[pid] ?? []);
          melds[pid] = solved.melds;
          deadwood[pid] = solved.deadwoodPoints;
        }
        return {
          ...state,
          hands: nextHands,
          discardPile: nextDiscardPile,
          phase: "round_over",
          lastReveal: {
            round: state.round,
            winnerId: null,
            wasGin: false,
            wasUndercut: false,
            pointsAwarded: 0,
            hands: nextHands,
            melds,
            deadwood
          },
          lastEvent: "Stock exhausted — Draw round (0 points)."
        };
      }

      return {
        ...state,
        hands: nextHands,
        discardPile: nextDiscardPile,
        turnStep: "draw",
        drawnFromDiscardId: null,
        turnIndex: (state.turnIndex + 1) % state.playerOrder.length,
        lastEvent: `Discarded card.`
      };
    }

    if (action.type === "knock") {
      const hand = state.hands[playerId] ?? [];
      const card = hand.find((c) => c.id === action.discardCardId);
      if (!card) return state;
      const nextHand = hand.filter((c) => c.id !== card.id);
      const nextHands = { ...state.hands, [playerId]: nextHand };
      const nextDiscardPile = [...state.discardPile, card];
      return resolveKnockRound(state, playerId, card, nextHands, nextDiscardPile);
    }

    return state;
  },

  onTimeout(state): RummyMasterState {
    if (state.phase === "match_over") return state;
    if (state.phase === "round_over") {
      return this.applyAction(state, state.playerOrder[0]!, { type: "next_round" });
    }
    const activeId = state.playerOrder[state.turnIndex];
    if (!activeId) return state;
    if (state.turnStep === "draw") {
      return this.applyAction(state, activeId, { type: "draw_stock" });
    }
    const hand = state.hands[activeId] ?? [];
    const candidate =
      hand.find((c) => c.id !== state.drawnFromDiscardId) ?? hand[0];
    if (!candidate) return state;
    return this.applyAction(state, activeId, {
      type: "discard",
      cardId: candidate.id
    });
  },

  sanitizeForPlayer(state, viewerId): RummyPublicState {
    const activeId =
      state.phase === "play" ? (state.playerOrder[state.turnIndex] ?? null) : null;
    const myHand = state.hands[viewerId] ?? [];
    const solved = solveMelds(myHand);
    const { knockIds, ginIds } =
      state.phase === "play" &&
      activeId === viewerId &&
      state.turnStep === "discard"
        ? getKnockAndGinDiscards(myHand)
        : { knockIds: [], ginIds: [] };

    const handCounts: Record<string, number> = {};
    for (const pid of state.playerOrder) {
      handCounts[pid] = (state.hands[pid] ?? []).length;
    }

    return {
      game: "rummy",
      config: state.config,
      phase: state.phase,
      playerOrder: state.playerOrder,
      round: state.round,
      currentTurnId: activeId,
      turnStep: state.turnStep,
      stockCount: state.stock.length,
      topDiscard:
        state.discardPile.length > 0
          ? state.discardPile[state.discardPile.length - 1]!
          : null,
      drawnFromDiscardId: state.drawnFromDiscardId,
      myHand,
      myMelds: solved.melds,
      myDeadwood: solved.deadwoodPoints,
      knockDiscardIds: knockIds,
      ginDiscardIds: ginIds,
      handCounts,
      scores: state.scores,
      lastReveal: state.lastReveal,
      winnerIds: state.winnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): RummyAction | null {
    if (state.phase === "match_over") return null;
    if (state.phase === "round_over") {
      return botId === state.playerOrder[0] ? { type: "next_round" } : null;
    }
    const activeId = state.playerOrder[state.turnIndex];
    if (activeId !== botId) return null;

    const hand = state.hands[botId] ?? [];
    if (state.turnStep === "draw") {
      const topDiscard = state.discardPile[state.discardPile.length - 1];
      if (topDiscard) {
        const before = solveMelds(hand).deadwoodPoints;
        const test = solveMelds([...hand, topDiscard]);
        if (test.melds.length > solveMelds(hand).melds.length || test.deadwoodPoints < before - 3) {
          return { type: "draw_discard" };
        }
      }
      return { type: "draw_stock" };
    }

    const { knockIds, ginIds } = getKnockAndGinDiscards(hand);
    if (ginIds.length > 0) {
      return { type: "knock", discardCardId: ginIds[0]! };
    }
    if (knockIds.length > 0) {
      return { type: "knock", discardCardId: knockIds[0]! };
    }

    // Discard highest point deadwood card (excluding drawnFromDiscardId)
    const { deadwoodCards } = solveMelds(hand);
    const pool = (deadwoodCards.length > 0 ? deadwoodCards : hand).filter(
      (c) => c.id !== state.drawnFromDiscardId
    );
    const choices = pool.length > 0 ? pool : hand;
    choices.sort((a, b) => cardPoints(b) - cardPoints(a));
    return { type: "discard", cardId: choices[0]!.id };
  },

  getBotDelayMs: () => 1750,
  getActiveTurnPlayerIds: (state) => {
    if (state.phase !== "play") return [];
    const activeId = state.playerOrder[state.turnIndex];
    return activeId ? [activeId] : [];
  },
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
