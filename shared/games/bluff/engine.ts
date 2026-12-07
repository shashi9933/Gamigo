import type { GameModule, Player } from "../../engine";
import { cryptoShuffle } from "../../random";
import {
  BLUFF_RANKS,
  type BluffAction,
  type BluffConfig,
  type BluffMasterState,
  type BluffPublicState,
  type BluffRank
} from "./types";

export const defaultBluffConfig: BluffConfig = {
  allowPassToClear: true
};

const SUITS = ["s", "h", "d", "c"];
const RANK_ORDER: Record<string, number> = Object.fromEntries(
  BLUFF_RANKS.map((r, i) => [r, i])
);

function buildDeck(): string[] {
  const deck: string[] = [];
  for (const r of BLUFF_RANKS) {
    for (const s of SUITS) deck.push(`${r}${s}`);
  }
  return cryptoShuffle(deck);
}

function sortHand(hand: string[]): string[] {
  return [...hand].sort((a, b) => (RANK_ORDER[a[0]!] ?? 0) - (RANK_ORDER[b[0]!] ?? 0));
}

export function formatBluffRank(rank: BluffRank): string {
  return rank === "T" ? "10" : rank;
}

function advanceTurn(state: BluffMasterState): number {
  return (state.currentTurnIndex + 1) % state.playerOrder.length;
}

export const bluffModule: GameModule<
  BluffMasterState,
  BluffAction,
  BluffConfig,
  BluffPublicState
> = {
  id: "bluff",
  minPlayers: 2,
  maxPlayers: 8,
  defaultConfig: defaultBluffConfig,

  init(players: Player[], config: BluffConfig): BluffMasterState {
    const order = players.map((p) => p.id);
    const deck = buildDeck();
    const hands: Record<string, string[]> = {};
    for (const pid of order) hands[pid] = [];
    deck.forEach((c, idx) => {
      const target = order[idx % order.length]!;
      hands[target]!.push(c);
    });
    for (const pid of order) hands[pid] = sortHand(hands[pid]!);

    return {
      phase: "playing",
      config,
      playerOrder: order,
      currentTurnIndex: 0,
      hands,
      pile: [],
      claimedRank: null,
      consecutivePasses: 0,
      lastPlay: null,
      lastChallenge: null,
      winnerId: null,
      lastEvent: "New game! Lead by placing 1–4 cards and declaring a rank."
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase === "match_over") return "Match is over.";
    if (!state.playerOrder.includes(playerId)) return "Not seated.";

    if (action.type === "call_bluff") {
      if (!state.lastPlay || state.lastPlay.challengerId !== null) {
        return "Nothing open to challenge right now.";
      }
      if (state.lastPlay.playerId === playerId) {
        return "You cannot call bluff on yourself.";
      }
      return null;
    }

    if (state.phase === "challenge_last") {
      return "Wait for opponents to accept or call Bluff on the final cards!";
    }

    const activeId = state.playerOrder[state.currentTurnIndex];
    if (playerId !== activeId) return "Not your turn.";

    if (action.type === "pass") {
      if (!state.claimedRank) return "You must start a new rank instead of passing.";
      return null;
    }

    if (action.type === "play_cards") {
      const hand = state.hands[playerId] ?? [];
      if (!Array.isArray(action.cards) || action.cards.length < 1 || action.cards.length > 4) {
        return "Select 1 to 4 cards to play.";
      }
      const unique = new Set(action.cards);
      if (unique.size !== action.cards.length || !action.cards.every((c) => hand.includes(c))) {
        return "Selected cards are not in your hand.";
      }
      if (!state.claimedRank) {
        if (!action.claimedRank || !BLUFF_RANKS.includes(action.claimedRank)) {
          return "Choose which rank you are claiming.";
        }
      }
      return null;
    }

    return "Unknown Bluff action.";
  },

  applyAction(state, playerId, action): BluffMasterState {
    if (action.type === "call_bluff" && state.lastPlay) {
      const play = state.lastPlay;
      const caughtBluffing = play.actualCards.some((c) => c[0] !== play.claimedRank);
      const loserId = caughtBluffing ? play.playerId : playerId;
      const hands = { ...state.hands };
      hands[loserId] = sortHand([...(hands[loserId] ?? []), ...state.pile]);
      const loserIdx = state.playerOrder.indexOf(loserId);

      const nextTurnIndex =
        state.phase === "challenge_last" && !caughtBluffing
          ? state.playerOrder.indexOf(play.playerId)
          : (loserIdx + 1) % state.playerOrder.length;

      // If final play turned out honest, the placer wins!
      if (state.phase === "challenge_last" && !caughtBluffing) {
        return {
          ...state,
          phase: "match_over",
          hands,
          pile: [],
          claimedRank: null,
          winnerId: play.playerId,
          lastPlay: { ...play, challengerId: playerId },
          lastChallenge: {
            challengerId: playerId,
            accusedId: play.playerId,
            claimedRank: play.claimedRank,
            revealedCards: play.actualCards,
            caughtBluffing: false,
            cardsPickedUp: state.pile.length
          },
          lastEvent: `Cards were honest (${formatBluffRank(play.claimedRank)})! Out of cards — Winner!`
        };
      }

      return {
        ...state,
        phase: "playing",
        hands,
        pile: [],
        claimedRank: null,
        consecutivePasses: 0,
        currentTurnIndex: nextTurnIndex,
        lastPlay: { ...play, challengerId: playerId },
        lastChallenge: {
          challengerId: playerId,
          accusedId: play.playerId,
          claimedRank: play.claimedRank,
          revealedCards: play.actualCards,
          caughtBluffing,
          cardsPickedUp: state.pile.length
        },
        lastEvent: caughtBluffing
          ? `BLUFF CAUGHT! ${state.pile.length} cards picked up!`
          : `Honest play! Challenger picks up ${state.pile.length} cards!`
      };
    }

    if (action.type === "pass") {
      const nextPasses = state.consecutivePasses + 1;
      const clearTable = nextPasses >= state.playerOrder.length - 1;
      return {
        ...state,
        currentTurnIndex: advanceTurn(state),
        pile: clearTable ? [] : state.pile,
        claimedRank: clearTable ? null : state.claimedRank,
        consecutivePasses: clearTable ? 0 : nextPasses,
        lastChallenge: null,
        lastEvent: clearTable
          ? "Everyone passed — table cleared! Next player leads freely."
          : "Passed turn."
      };
    }

    if (action.type === "play_cards") {
      const rankToClaim: BluffRank = state.claimedRank ?? action.claimedRank!;
      const selectedSet = new Set(action.cards);
      const nextHand = (state.hands[playerId] ?? []).filter((c) => !selectedSet.has(c));
      const hands = { ...state.hands, [playerId]: nextHand };
      const pile = [...state.pile, ...action.cards];
      const nextPlay = {
        playerId,
        count: action.cards.length,
        claimedRank: rankToClaim,
        actualCards: [...action.cards],
        challengerId: null
      };

      if (nextHand.length === 0) {
        return {
          ...state,
          phase: "challenge_last",
          hands,
          pile,
          claimedRank: rankToClaim,
          consecutivePasses: 0,
          lastPlay: nextPlay,
          lastChallenge: null,
          lastEvent: `Played last ${action.cards.length} as ${formatBluffRank(rankToClaim)}! Call Bluff or let it stand!`
        };
      }

      return {
        ...state,
        phase: "playing",
        hands,
        pile,
        claimedRank: rankToClaim,
        consecutivePasses: 0,
        currentTurnIndex: advanceTurn(state),
        lastPlay: nextPlay,
        lastChallenge: null,
        lastEvent: `Played ${action.cards.length}× "${formatBluffRank(rankToClaim)}"`
      };
    }

    return state;
  },

  onTimeout(state): BluffMasterState {
    if (state.phase === "challenge_last" && state.lastPlay) {
      return {
        ...state,
        phase: "match_over",
        winnerId: state.lastPlay.playerId,
        lastEvent: "No challenge — Out of cards Winner!"
      };
    }
    if (state.phase !== "playing") return state;
    const activeId = state.playerOrder[state.currentTurnIndex]!;
    const botAct = this.getBotAction?.(state, activeId);
    if (botAct) return this.applyAction(state, activeId, botAct);
    return state;
  },

  sanitizeForPlayer(state, viewerId): BluffPublicState {
    const handCounts: Record<string, number> = {};
    for (const pid of state.playerOrder) {
      handCounts[pid] = state.hands[pid]?.length ?? 0;
    }
    return {
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      myHand: state.hands[viewerId] ?? [],
      handCounts,
      pileCount: state.pile.length,
      claimedRank: state.claimedRank,
      consecutivePasses: state.consecutivePasses,
      lastPlay: state.lastPlay
        ? {
            playerId: state.lastPlay.playerId,
            count: state.lastPlay.count,
            claimedRank: state.lastPlay.claimedRank,
            canChallenge:
              state.lastPlay.challengerId === null && state.lastPlay.playerId !== viewerId
          }
        : null,
      lastChallenge: state.lastChallenge,
      winnerId: state.winnerId,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): BluffAction | null {
    if (state.phase === "challenge_last" && state.lastPlay && state.lastPlay.playerId !== botId) {
      if (state.lastPlay.count >= 4 || Math.random() < 0.45) {
        return { type: "call_bluff" };
      }
      return null;
    }
    if (state.phase !== "playing") return null;
    const activeId = state.playerOrder[state.currentTurnIndex];
    if (activeId !== botId) return null;

    // Occasionally challenge suspicious plays of 3+ cards
    if (
      state.lastPlay &&
      state.lastPlay.challengerId === null &&
      state.lastPlay.playerId !== botId &&
      (state.lastPlay.count >= 4 || Math.random() < 0.16)
    ) {
      return { type: "call_bluff" };
    }

    const hand = state.hands[botId] ?? [];
    if (hand.length === 0) return null;

    if (!state.claimedRank) {
      // Pick most frequent rank in hand
      const freq = new Map<BluffRank, string[]>();
      for (const c of hand) {
        const r = c[0] as BluffRank;
        freq.set(r, [...(freq.get(r) ?? []), c]);
      }
      let bestRank = hand[0]![0] as BluffRank;
      let bestCards: string[] = [];
      for (const [r, cards] of freq.entries()) {
        if (cards.length > bestCards.length) {
          bestRank = r;
          bestCards = cards;
        }
      }
      return { type: "play_cards", cards: bestCards.slice(0, 4), claimedRank: bestRank };
    }

    const matching = hand.filter((c) => c[0] === state.claimedRank);
    if (matching.length > 0) {
      return { type: "play_cards", cards: matching.slice(0, 4) };
    }
    if (Math.random() < 0.48) {
      return { type: "play_cards", cards: [hand[0]!] };
    }
    return { type: "pass" };
  },

  getBotDelayMs(): number {
    return 1800;
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase === "playing") return [state.playerOrder[state.currentTurnIndex]!];
    if (state.phase === "challenge_last" && state.lastPlay) {
      return state.playerOrder.filter((id) => id !== state.lastPlay!.playerId);
    }
    return [];
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.winnerId ? [state.winnerId] : [];
  }
};
