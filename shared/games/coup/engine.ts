import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import type {
  CoupAction,
  CoupCard,
  CoupConfig,
  CoupMasterState,
  CoupPublicState,
  CoupRole
} from "./types";

export const defaultCoupConfig: CoupConfig = {
  startingCoins: 2
};

const ALL_ROLES: CoupRole[] = ["duke", "assassin", "captain", "ambassador", "contessa"];

function buildDeck(): CoupRole[] {
  return cryptoShuffle([...ALL_ROLES, ...ALL_ROLES, ...ALL_ROLES]);
}

function isAlive(state: CoupMasterState, pid: string): boolean {
  return (state.cards[pid] ?? []).some((c) => !c.revealed);
}

function alivePlayers(state: CoupMasterState): string[] {
  return state.playerOrder.filter((id) => isAlive(state, id));
}

function nextTurnIndex(state: CoupMasterState): number {
  const len = state.playerOrder.length;
  for (let i = 1; i <= len; i++) {
    const idx = (state.currentTurnIndex + i) % len;
    if (isAlive(state, state.playerOrder[idx]!)) return idx;
  }
  return state.currentTurnIndex;
}

function advanceTurn(state: CoupMasterState, msg: string): CoupMasterState {
  const alive = alivePlayers(state);
  if (alive.length === 1) {
    return {
      ...state,
      phase: "match_over",
      pending: null,
      loseInfluencePlayerId: null,
      winnerId: alive[0]!,
      lastEvent: `${msg} Match over!`
    };
  }
  return {
    ...state,
    phase: "action",
    pending: null,
    loseInfluencePlayerId: null,
    currentTurnIndex: nextTurnIndex(state),
    lastEvent: msg
  };
}

function flipFirstUnrevealed(cards: CoupCard[]): { next: CoupCard[]; role: CoupRole | null } {
  let flipped: CoupRole | null = null;
  const next = cards.map((c) => {
    if (!c.revealed && !flipped) {
      flipped = c.role;
      return { ...c, revealed: true };
    }
    return c;
  });
  return { next, role: flipped };
}

function executePendingEffect(state: CoupMasterState): CoupMasterState {
  const p = state.pending;
  if (!p) return advanceTurn(state, state.lastEvent);

  const nextCoins = { ...state.coins };
  const nextCards = { ...state.cards };
  let nextDeck = [...state.deck];

  if (p.kind === "foreign_aid") {
    nextCoins[p.actorId] = (nextCoins[p.actorId] ?? 0) + 2;
    return advanceTurn({ ...state, coins: nextCoins }, `Foreign Aid succeeded (+2 coins).`);
  }

  if (p.kind === "tax") {
    nextCoins[p.actorId] = (nextCoins[p.actorId] ?? 0) + 3;
    return advanceTurn({ ...state, coins: nextCoins }, `Duke Tax collected (+3 coins)!`);
  }

  if (p.kind === "steal" && p.targetId) {
    const stolen = Math.min(2, nextCoins[p.targetId] ?? 0);
    nextCoins[p.targetId] = (nextCoins[p.targetId] ?? 0) - stolen;
    nextCoins[p.actorId] = (nextCoins[p.actorId] ?? 0) + stolen;
    return advanceTurn({ ...state, coins: nextCoins }, `Captain stole ${stolen} coin(s)!`);
  }

  if (p.kind === "exchange") {
    const actorCards = nextCards[p.actorId] ?? [];
    const aliveRoles = actorCards.filter((c) => !c.revealed).map((c) => c.role);
    const deadCards = actorCards.filter((c) => c.revealed);
    const drawn = nextDeck.splice(0, 2);
    const combined = cryptoShuffle([...aliveRoles, ...drawn]);
    const kept = combined.slice(0, aliveRoles.length).map((r) => ({ role: r, revealed: false }));
    nextDeck = cryptoShuffle([...nextDeck, ...combined.slice(aliveRoles.length)]);
    nextCards[p.actorId] = [...kept, ...deadCards];
    return advanceTurn(
      { ...state, cards: nextCards, deck: nextDeck },
      `Ambassador exchanged influence with the Court deck.`
    );
  }

  if (p.kind === "assassinate" && p.targetId && isAlive(state, p.targetId)) {
    return {
      ...state,
      phase: "lose_influence",
      pending: null,
      loseInfluencePlayerId: p.targetId,
      lastEvent: `Assassination hits! Choose a card to lose.`
    };
  }

  return advanceTurn(state, state.lastEvent);
}

function canBlockAction(kind: string, role: CoupRole): boolean {
  if (kind === "foreign_aid") return role === "duke";
  if (kind === "assassinate") return role === "contessa";
  if (kind === "steal") return role === "captain" || role === "ambassador";
  return false;
}

export const coupModule: GameModule<
  CoupMasterState,
  CoupAction,
  CoupConfig,
  CoupPublicState
> = {
  id: "coup",
  minPlayers: 2,
  maxPlayers: 6,
  defaultConfig: defaultCoupConfig,

  init(players: Player[], config: CoupConfig): CoupMasterState {
    const order = cryptoShuffle(players.filter((p) => !p.isSpectator).map((p) => p.id));
    const deck = buildDeck();
    const startCoins = config?.startingCoins === 3 ? 3 : 2;
    const coins: Record<string, number> = {};
    const cards: Record<string, CoupCard[]> = {};

    for (const id of order) {
      coins[id] = startCoins;
      cards[id] = [
        { role: deck.pop()!, revealed: false },
        { role: deck.pop()!, revealed: false }
      ];
    }

    return {
      phase: "action",
      config: { startingCoins: startCoins },
      playerOrder: order,
      currentTurnIndex: 0,
      deck,
      coins,
      cards,
      pending: null,
      loseInfluencePlayerId: null,
      winnerId: null,
      lastEvent: "Court Bluff started! Choose an action or bluff a role."
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase === "match_over") return "Match over.";
    if (!isAlive(state, playerId)) return "You have no influence left.";

    if (action.type === "lose_card") {
      if (state.phase !== "lose_influence" || state.loseInfluencePlayerId !== playerId) {
        return "You do not need to reveal a card.";
      }
      const c = state.cards[playerId]?.[action.cardIndex];
      if (!c || c.revealed) return "Choose an unrevealed card.";
      return null;
    }

    if (state.phase === "action") {
      if (action.type !== "act") return "Wait for current player action.";
      if (state.playerOrder[state.currentTurnIndex] !== playerId) return "Wait for your turn.";
      const myCoins = state.coins[playerId] ?? 0;
      if (myCoins >= 10 && action.kind !== "coup") return "You have 10+ coins and must Coup!";
      if (action.kind === "coup") {
        if (myCoins < 7) return "Need 7 coins to Coup.";
        if (!action.targetId || action.targetId === playerId || !isAlive(state, action.targetId)) {
          return "Choose a valid living target.";
        }
      }
      if (action.kind === "assassinate") {
        if (myCoins < 3) return "Need 3 coins to Assassinate.";
        if (!action.targetId || action.targetId === playerId || !isAlive(state, action.targetId)) {
          return "Choose a valid living target.";
        }
      }
      if (action.kind === "steal") {
        if (!action.targetId || action.targetId === playerId || !isAlive(state, action.targetId)) {
          return "Choose a valid target to steal from.";
        }
      }
      return null;
    }

    if (state.phase === "response" && state.pending) {
      const responder = state.pending.blockedBy
        ? state.pending.blockedBy.playerId
        : state.pending.actorId;
      if (playerId === responder) return "Cannot challenge/pass your own claim.";
      if (action.type === "allow") {
        return state.pending.passedIds.includes(playerId) ? "Already allowed." : null;
      }
      if (action.type === "challenge") {
        if (!state.pending.claimedRole && !state.pending.blockedBy) {
          return "This action cannot be challenged.";
        }
        return null;
      }
      if (action.type === "block") {
        if (state.pending.blockedBy) return "Already blocked.";
        if (!canBlockAction(state.pending.kind, action.role)) return "Invalid block role.";
        if (
          (state.pending.kind === "steal" || state.pending.kind === "assassinate") &&
          state.pending.targetId !== playerId
        ) {
          return "Only the target can block this action.";
        }
        return null;
      }
    }

    return "Invalid Court Bluff action.";
  },

  applyAction(state, playerId, action): CoupMasterState {
    if (action.type === "lose_card") {
      const nextCards = {
        ...state.cards,
        [playerId]: state.cards[playerId]!.map((c, idx) =>
          idx === action.cardIndex ? { ...c, revealed: true } : c
        )
      };
      return advanceTurn(
        { ...state, cards: nextCards },
        `Player revealed ${state.cards[playerId]![action.cardIndex]!.role.toUpperCase()}!`
      );
    }

    if (action.type === "act") {
      const nextCoins = { ...state.coins };
      if (action.kind === "income") {
        nextCoins[playerId] = (nextCoins[playerId] ?? 0) + 1;
        return advanceTurn({ ...state, coins: nextCoins }, `Took Income (+1 coin).`);
      }
      if (action.kind === "coup" && action.targetId) {
        nextCoins[playerId] = (nextCoins[playerId] ?? 0) - 7;
        return {
          ...state,
          phase: "lose_influence",
          coins: nextCoins,
          loseInfluencePlayerId: action.targetId,
          lastEvent: `💥 Coup launched! Target must lose an influence card.`
        };
      }

      if (action.kind === "assassinate") {
        nextCoins[playerId] = (nextCoins[playerId] ?? 0) - 3;
      }

      const claimedRole: CoupRole | undefined =
        action.kind === "tax"
          ? "duke"
          : action.kind === "assassinate"
            ? "assassin"
            : action.kind === "steal"
              ? "captain"
              : action.kind === "exchange"
                ? "ambassador"
                : undefined;

      return {
        ...state,
        phase: "response",
        coins: nextCoins,
        pending: {
          actorId: playerId,
          kind: action.kind,
          targetId: action.targetId,
          claimedRole,
          blockedBy: null,
          passedIds: []
        },
        lastEvent: `Action declared: ${action.kind.replace("_", " ").toUpperCase()}`
      };
    }

    if (!state.pending) return state;

    if (action.type === "allow") {
      const passed = [...state.pending.passedIds, playerId];
      const responder = state.pending.blockedBy
        ? state.pending.blockedBy.playerId
        : state.pending.actorId;
      const others = alivePlayers(state).filter((id) => id !== responder);
      if (others.every((id) => passed.includes(id))) {
        if (state.pending.blockedBy) {
          return advanceTurn(state, `Block succeeded! Action cancelled.`);
        }
        return executePendingEffect(state);
      }
      return {
        ...state,
        pending: { ...state.pending, passedIds: passed }
      };
    }

    if (action.type === "block") {
      return {
        ...state,
        pending: {
          ...state.pending,
          blockedBy: { playerId, role: action.role },
          passedIds: []
        },
        lastEvent: `🛡️ Blocked claiming ${action.role.toUpperCase()}!`
      };
    }

    if (action.type === "challenge") {
      const accusedId = state.pending.blockedBy
        ? state.pending.blockedBy.playerId
        : state.pending.actorId;
      const requiredRole = state.pending.blockedBy
        ? state.pending.blockedBy.role
        : state.pending.claimedRole!;
      const accusedCards = state.cards[accusedId] ?? [];
      const hasRoleIdx = accusedCards.findIndex((c) => !c.revealed && c.role === requiredRole);

      if (hasRoleIdx === -1) {
        // Bluff caught! Accused loses an influence card and action/block fails
        const { next } = flipFirstUnrevealed(accusedCards);
        const nextCards = { ...state.cards, [accusedId]: next };
        if (state.pending.blockedBy) {
          return executePendingEffect({ ...state, cards: nextCards });
        }
        return advanceTurn(
          { ...state, cards: nextCards },
          `🚨 Bluff caught! ${requiredRole.toUpperCase()} claim failed.`
        );
      }

      // Claim was true! Challenger loses 1 influence & accused swaps proved card
      let nextDeck = cryptoShuffle([...state.deck, requiredRole]);
      const newRole = nextDeck.pop()!;
      const updatedAccusedCards = accusedCards.map((c, idx) =>
        idx === hasRoleIdx ? { role: newRole, revealed: false } : c
      );
      const { next: challengerNextCards } = flipFirstUnrevealed(state.cards[playerId] ?? []);
      const nextCards = {
        ...state.cards,
        [accusedId]: updatedAccusedCards,
        [playerId]: challengerNextCards
      };
      const baseAfter = { ...state, cards: nextCards, deck: nextDeck };

      if (state.pending.blockedBy) {
        return advanceTurn(baseAfter, `Challenge failed! Block stands.`);
      }
      return executePendingEffect(baseAfter);
    }

    return state;
  },

  onTimeout(state): CoupMasterState {
    if (state.phase === "match_over") return state;
    if (state.phase === "lose_influence" && state.loseInfluencePlayerId) {
      const idx = (state.cards[state.loseInfluencePlayerId] ?? []).findIndex((c) => !c.revealed);
      if (idx >= 0) {
        return this.applyAction(state, state.loseInfluencePlayerId, {
          type: "lose_card",
          cardIndex: idx
        });
      }
    }
    if (state.phase === "response" && state.pending) {
      if (state.pending.blockedBy) return advanceTurn(state, "Block unchallenged.");
      return executePendingEffect(state);
    }
    const actor = state.playerOrder[state.currentTurnIndex]!;
    return this.applyAction(state, actor, { type: "act", kind: "income" });
  },

  sanitizeForPlayer(state, viewerId): CoupPublicState {
    const publicCards: CoupPublicState["publicCards"] = {};
    for (const pid of state.playerOrder) {
      const list = state.cards[pid] ?? [];
      publicCards[pid] = {
        aliveCount: list.filter((c) => !c.revealed).length,
        revealedRoles: list.filter((c) => c.revealed).map((c) => c.role)
      };
    }
    return {
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      currentTurnId: state.playerOrder[state.currentTurnIndex]!,
      coins: state.coins,
      myCards: state.cards[viewerId] ?? [],
      publicCards,
      pending: state.pending,
      loseInfluencePlayerId: state.loseInfluencePlayerId,
      winnerId: state.winnerId,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): CoupAction | null {
    if (state.phase === "match_over") return null;
    if (state.phase === "lose_influence" && state.loseInfluencePlayerId === botId) {
      const idx = (state.cards[botId] ?? []).findIndex((c) => !c.revealed);
      return idx >= 0 ? { type: "lose_card", cardIndex: idx } : null;
    }
    if (state.phase === "response" && state.pending) {
      const responder = state.pending.blockedBy
        ? state.pending.blockedBy.playerId
        : state.pending.actorId;
      if (botId !== responder && !state.pending.passedIds.includes(botId)) {
        if ((state.pending.claimedRole || state.pending.blockedBy) && cryptoRandomInt(10) < 2) {
          return { type: "challenge" };
        }
        return { type: "allow" };
      }
      return null;
    }
    if (state.phase === "action" && state.playerOrder[state.currentTurnIndex] === botId) {
      const myCoins = state.coins[botId] ?? 0;
      const targets = alivePlayers(state).filter((id) => id !== botId);
      const targetId = targets[cryptoRandomInt(targets.length)];
      if (myCoins >= 7 && targetId) return { type: "act", kind: "coup", targetId };
      if (myCoins >= 3 && targetId && cryptoRandomInt(3) === 0) {
        return { type: "act", kind: "assassinate", targetId };
      }
      const myRoles = (state.cards[botId] ?? []).filter((c) => !c.revealed).map((c) => c.role);
      if (myRoles.includes("duke") || cryptoRandomInt(4) === 0) {
        return { type: "act", kind: "tax" };
      }
      if (targetId && cryptoRandomInt(3) === 0) {
        return { type: "act", kind: "steal", targetId };
      }
      return { type: "act", kind: "income" };
    }
    return null;
  },

  getBotDelayMs: () => 1800,
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => (state.winnerId ? [state.winnerId] : [])
};
