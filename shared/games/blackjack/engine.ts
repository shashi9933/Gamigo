import type { GameModule, Player } from "../../engine";
import { cryptoShuffle } from "../../random";
import type {
  BlackjackAction,
  BlackjackConfig,
  BlackjackMasterState,
  BlackjackOutcome,
  BlackjackPlayerMaster,
  BlackjackPublicState
} from "./types";

export const defaultBlackjackConfig: BlackjackConfig = {
  rounds: 5,
  startingBankroll: 1000
};

const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];
const SUITS = ["s", "h", "d", "c"];

function buildShoe(): string[] {
  const shoe: string[] = [];
  for (let d = 0; d < 2; d++) {
    for (const r of RANKS) for (const s of SUITS) shoe.push(`${r}${s}`);
  }
  return cryptoShuffle(shoe);
}

export function scoreBlackjackHand(cards: string[]): { total: number; isBlackjack: boolean; isBust: boolean } {
  let sum = 0;
  let aces = 0;
  for (const c of cards) {
    const r = c[0]!;
    if (r === "A") {
      sum += 11;
      aces += 1;
    } else if (r === "T" || r === "J" || r === "Q" || r === "K") {
      sum += 10;
    } else {
      sum += Number(r) || 0;
    }
  }
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces -= 1;
  }
  return {
    total: sum,
    isBlackjack: cards.length === 2 && sum === 21,
    isBust: sum > 21
  };
}

function setupRound(
  order: string[],
  bankrolls: Record<string, number>,
  config: BlackjackConfig,
  roundNumber: number
): BlackjackMasterState {
  const players: Record<string, BlackjackPlayerMaster> = {};
  for (const id of order) {
    players[id] = {
      playerId: id,
      bankroll: bankrolls[id] ?? config.startingBankroll,
      bet: 0,
      cards: [],
      stood: false,
      busted: false,
      doubled: false,
      outcome: null
    };
  }
  return {
    phase: "betting",
    config,
    roundNumber,
    playerOrder: order,
    currentTurnIndex: 0,
    deck: buildShoe(),
    dealerCards: [],
    players,
    matchWinnerIds: [],
    lastEvent: `Round ${roundNumber}/${config.rounds}: Place your bet!`
  };
}

function dealAllHands(state: BlackjackMasterState): BlackjackMasterState {
  const deck = state.deck.length < 20 ? buildShoe() : [...state.deck];
  const players = { ...state.players };

  for (const id of state.playerOrder) {
    const p = players[id]!;
    const defaultBet = p.bet > 0 ? p.bet : Math.min(p.bankroll, 100);
    const actualBet = Math.min(p.bankroll, defaultBet);
    const cards = [deck.pop()!, deck.pop()!];
    const evalP = scoreBlackjackHand(cards);
    players[id] = {
      ...p,
      bet: actualBet,
      bankroll: p.bankroll - actualBet,
      cards,
      stood: evalP.isBlackjack,
      busted: false,
      outcome: evalP.isBlackjack ? "blackjack" : null
    };
  }

  const dealerCards = [deck.pop()!, deck.pop()!];
  const firstActive = state.playerOrder.findIndex((id) => {
    const p = players[id]!;
    return !p.stood && !p.busted;
  });

  const dealt: BlackjackMasterState = {
    ...state,
    phase: "playing",
    deck,
    dealerCards,
    players,
    currentTurnIndex: firstActive === -1 ? 0 : firstActive,
    lastEvent: "Cards dealt! Hit, Stand, or Double Down."
  };

  if (firstActive === -1) {
    return finishDealerAndSettle(dealt);
  }
  return dealt;
}

function finishDealerAndSettle(state: BlackjackMasterState): BlackjackMasterState {
  const deck = [...state.deck];
  const dealerCards = [...state.dealerCards];
  const anyLiveNonBlackjack = state.playerOrder.some((id) => {
    const p = state.players[id]!;
    return !p.busted && !scoreBlackjackHand(p.cards).isBlackjack;
  });

  if (anyLiveNonBlackjack) {
    while (scoreBlackjackHand(dealerCards).total < 17 && deck.length > 0) {
      dealerCards.push(deck.pop()!);
    }
  }

  const dEval = scoreBlackjackHand(dealerCards);
  const players = { ...state.players };

  for (const id of state.playerOrder) {
    const p = players[id]!;
    const pEval = scoreBlackjackHand(p.cards);
    let outcome: BlackjackOutcome = "lose";
    let payout = 0;

    if (pEval.isBust) {
      outcome = "bust";
      payout = 0;
    } else if (pEval.isBlackjack && !dEval.isBlackjack) {
      outcome = "blackjack";
      payout = Math.floor(p.bet * 2.5);
    } else if (dEval.isBust || pEval.total > dEval.total) {
      outcome = "win";
      payout = p.bet * 2;
    } else if (pEval.total === dEval.total && pEval.isBlackjack === dEval.isBlackjack) {
      outcome = "push";
      payout = p.bet;
    } else {
      outcome = "lose";
      payout = 0;
    }

    players[id] = {
      ...p,
      bankroll: p.bankroll + payout,
      outcome
    };
  }

  const isFinal = state.roundNumber >= state.config.rounds;
  const maxBankroll = Math.max(...state.playerOrder.map((id) => players[id]!.bankroll));
  const matchWinnerIds = isFinal
    ? state.playerOrder.filter((id) => players[id]!.bankroll === maxBankroll)
    : [];

  return {
    ...state,
    phase: isFinal ? "match_over" : "round_over",
    deck,
    dealerCards,
    players,
    matchWinnerIds,
    lastEvent: isFinal
      ? `Final Round Settled! Dealer had ${dEval.total}.`
      : `Dealer drew to ${dEval.isBust ? "BUST" : dEval.total}!`
  };
}

function advanceOrSettle(state: BlackjackMasterState): BlackjackMasterState {
  for (let i = state.currentTurnIndex + 1; i < state.playerOrder.length; i++) {
    const p = state.players[state.playerOrder[i]!]!;
    if (!p.stood && !p.busted) {
      return { ...state, currentTurnIndex: i };
    }
  }
  return finishDealerAndSettle(state);
}

export const blackjackModule: GameModule<
  BlackjackMasterState,
  BlackjackAction,
  BlackjackConfig,
  BlackjackPublicState
> = {
  id: "blackjack",
  minPlayers: 1,
  maxPlayers: 6,
  defaultConfig: defaultBlackjackConfig,

  init(players: Player[], config: BlackjackConfig): BlackjackMasterState {
    const order = players.slice(0, 6).map((p) => p.id);
    const bankrolls = Object.fromEntries(order.map((id) => [id, config.startingBankroll]));
    return setupRound(order, bankrolls, config, 1);
  },

  validateAction(state, playerId, action): string | null {
    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round not finished.";
      return null;
    }
    if (action.type === "place_bet") {
      if (state.phase !== "betting") return "Betting closed.";
      const p = state.players[playerId];
      if (!p) return "Not seated.";
      if (p.bet > 0) return "Bet already placed.";
      return null;
    }
    if (state.phase !== "playing") return "Not in playing phase.";
    if (state.playerOrder[state.currentTurnIndex] !== playerId) return "Wait for your turn.";
    const p = state.players[playerId]!;
    if (action.type === "double_down") {
      if (p.cards.length !== 2 || p.bankroll < p.bet) {
        return "Cannot double down right now.";
      }
      return null;
    }
    if (action.type === "hit" || action.type === "stand") return null;
    return "Unknown Blackjack action.";
  },

  applyAction(state, playerId, action): BlackjackMasterState {
    if (action.type === "next_round") {
      const bankrolls = Object.fromEntries(
        state.playerOrder.map((id) => [
          id,
          Math.max(100, state.players[id]!.bankroll) // free rebuy floor if busted
        ])
      );
      return setupRound(state.playerOrder, bankrolls, state.config, state.roundNumber + 1);
    }

    if (action.type === "place_bet") {
      const p = state.players[playerId]!;
      const bet = Math.min(Math.max(50, p.bankroll), action.amount);
      const players = {
        ...state.players,
        [playerId]: { ...p, bet }
      };
      const next: BlackjackMasterState = { ...state, players };
      if (state.playerOrder.every((id) => players[id]!.bet > 0)) {
        return dealAllHands(next);
      }
      return { ...next, lastEvent: `Bet $${bet} locked in!` };
    }

    const deck = [...state.deck];
    const p = state.players[playerId]!;

    if (action.type === "stand") {
      const players = {
        ...state.players,
        [playerId]: { ...p, stood: true }
      };
      return advanceOrSettle({ ...state, players, lastEvent: "Stood." });
    }

    if (action.type === "hit" || action.type === "double_down") {
      const isDouble = action.type === "double_down";
      const extraBet = isDouble ? p.bet : 0;
      const cards = [...p.cards, deck.pop()!];
      const evalP = scoreBlackjackHand(cards);
      const players = {
        ...state.players,
        [playerId]: {
          ...p,
          bet: p.bet + extraBet,
          bankroll: p.bankroll - extraBet,
          cards,
          doubled: isDouble || p.doubled,
          busted: evalP.isBust,
          stood: isDouble || evalP.total === 21
        }
      };
      const next: BlackjackMasterState = {
        ...state,
        deck,
        players,
        lastEvent: evalP.isBust ? `Busted at ${evalP.total}!` : `Drew to ${evalP.total}`
      };
      if (evalP.isBust || isDouble || evalP.total === 21) {
        return advanceOrSettle(next);
      }
      return next;
    }

    return state;
  },

  onTimeout(state): BlackjackMasterState {
    if (state.phase === "betting") return dealAllHands(state);
    if (state.phase === "round_over") {
      return this.applyAction(state, state.playerOrder[0]!, { type: "next_round" });
    }
    if (state.phase === "playing") {
      return this.applyAction(state, state.playerOrder[state.currentTurnIndex]!, { type: "stand" });
    }
    return state;
  },

  sanitizeForPlayer(state): BlackjackPublicState {
    const hideHole = state.phase === "playing";
    const dealerCards = state.dealerCards.map((c, idx) =>
      hideHole && idx === 1 ? null : c
    );
    const dealerTotal =
      state.dealerCards.length === 0
        ? null
        : hideHole
          ? scoreBlackjackHand([state.dealerCards[0]!]).total
          : scoreBlackjackHand(state.dealerCards).total;
    return {
      phase: state.phase,
      config: state.config,
      roundNumber: state.roundNumber,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      dealerCards,
      dealerTotal,
      players: state.players,
      matchWinnerIds: state.matchWinnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): BlackjackAction | null {
    if (state.phase === "betting" && state.players[botId]?.bet === 0) {
      return { type: "place_bet", amount: 100 };
    }
    if (state.phase === "playing" && state.playerOrder[state.currentTurnIndex] === botId) {
      const p = state.players[botId]!;
      const total = scoreBlackjackHand(p.cards).total;
      if (total <= 16) return { type: "hit" };
      return { type: "stand" };
    }
    return null;
  },

  getBotDelayMs(): number {
    return 1750;
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase === "betting") {
      return state.playerOrder.filter((id) => state.players[id]!.bet === 0);
    }
    if (state.phase === "playing") {
      return [state.playerOrder[state.currentTurnIndex]!];
    }
    return [];
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerIds;
  }
};
