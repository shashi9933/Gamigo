import type { GameModule, Player } from "../../engine";
import { cryptoShuffle } from "../../random";
import type {
  DominoAction,
  DominoConfig,
  DominoMasterState,
  DominoPublicState,
  DominoTile
} from "./types";

export const defaultDominoConfig: DominoConfig = {
  allowDraw: true
};

function createDominoSet(): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: `${a}_${b}`, a, b });
    }
  }
  return cryptoShuffle(tiles);
}

function tilePipSum(tiles: DominoTile[]): number {
  return tiles.reduce((sum, t) => sum + t.a + t.b, 0);
}

function canFitOnSide(tile: DominoTile, end: number | null): boolean {
  if (end === null) return true;
  return tile.a === end || tile.b === end;
}

export const dominoesModule: GameModule<
  DominoMasterState,
  DominoAction,
  DominoConfig,
  DominoPublicState
> = {
  id: "dominoes",
  minPlayers: 2,
  maxPlayers: 4,
  defaultConfig: defaultDominoConfig,

  init(players: Player[], config: DominoConfig): DominoMasterState {
    const order = players.slice(0, 4).map((p) => p.id);
    const deck = createDominoSet();
    const hands: Record<string, DominoTile[]> = {};
    const perHand = order.length <= 2 ? 7 : 6;
    for (const pid of order) {
      hands[pid] = deck.splice(0, perHand);
    }
    return {
      phase: "playing",
      config,
      playerOrder: order,
      currentTurnIndex: 0,
      hands,
      boneyard: deck,
      chain: [],
      leftEnd: null,
      rightEnd: null,
      consecutivePasses: 0,
      winnerIds: [],
      scores: Object.fromEntries(order.map((id) => [id, 0])),
      lastEvent: "Play any domino to start the train!"
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase !== "playing") return "Match finished.";
    const activeId = state.playerOrder[state.currentTurnIndex];
    if (playerId !== activeId) return "Wait for your turn.";
    const hand = state.hands[playerId] ?? [];

    if (action.type === "draw") {
      if (!state.config.allowDraw || state.boneyard.length === 0) return "Boneyard is empty.";
      const hasPlay = hand.some(
        (t) => canFitOnSide(t, state.leftEnd) || canFitOnSide(t, state.rightEnd)
      );
      if (hasPlay) return "You already have a playable domino.";
      return null;
    }

    if (action.type === "pass") {
      const hasPlay = hand.some(
        (t) => canFitOnSide(t, state.leftEnd) || canFitOnSide(t, state.rightEnd)
      );
      if (hasPlay) return "You have a legal move!";
      if (state.config.allowDraw && state.boneyard.length > 0) {
        return "Draw from the boneyard first.";
      }
      return null;
    }

    if (action.type === "play") {
      const tile = hand.find((t) => t.id === action.tileId);
      if (!tile) return "Domino not in your hand.";
      const end = action.side === "left" ? state.leftEnd : state.rightEnd;
      if (!canFitOnSide(tile, end)) return "Domino pips do not match that end.";
      return null;
    }

    return "Unknown Domino action.";
  },

  applyAction(state, playerId, action): DominoMasterState {
    if (action.type === "draw") {
      const boneyard = [...state.boneyard];
      const drawn = boneyard.pop()!;
      const hands = {
        ...state.hands,
        [playerId]: [...(state.hands[playerId] ?? []), drawn]
      };
      return {
        ...state,
        hands,
        boneyard,
        lastEvent: "Drew a domino from the boneyard."
      };
    }

    if (action.type === "pass") {
      const nextPasses = state.consecutivePasses + 1;
      if (nextPasses >= state.playerOrder.length) {
        const pipTotals = Object.fromEntries(
          state.playerOrder.map((id) => [id, tilePipSum(state.hands[id] ?? [])])
        );
        const minPips = Math.min(...Object.values(pipTotals));
        const winnerIds = state.playerOrder.filter((id) => pipTotals[id] === minPips);
        const totalOpponentPips = state.playerOrder
          .filter((id) => !winnerIds.includes(id))
          .reduce((s, id) => s + pipTotals[id]!, 0);
        const scores = { ...state.scores };
        for (const w of winnerIds) scores[w] = totalOpponentPips;
        return {
          ...state,
          phase: "match_over",
          winnerIds,
          scores,
          lastEvent: `Board locked! Lowest pip count (${minPips}) wins!`
        };
      }
      return {
        ...state,
        consecutivePasses: nextPasses,
        currentTurnIndex: (state.currentTurnIndex + 1) % state.playerOrder.length,
        lastEvent: "Passed turn."
      };
    }

    // Play tile
    const hand = state.hands[playerId] ?? [];
    const tile = hand.find((t) => t.id === action.tileId)!;
    const nextHand = hand.filter((t) => t.id !== tile.id);
    const hands = { ...state.hands, [playerId]: nextHand };

    let chain = [...state.chain];
    let leftEnd = state.leftEnd;
    let rightEnd = state.rightEnd;

    if (chain.length === 0) {
      chain = [tile];
      leftEnd = tile.a;
      rightEnd = tile.b;
    } else if (action.side === "left") {
      const oriented: DominoTile =
        tile.b === leftEnd ? tile : { id: tile.id, a: tile.b, b: tile.a };
      chain = [oriented, ...chain];
      leftEnd = oriented.a;
    } else {
      const oriented: DominoTile =
        tile.a === rightEnd ? tile : { id: tile.id, a: tile.b, b: tile.a };
      chain = [...chain, oriented];
      rightEnd = oriented.b;
    }

    if (nextHand.length === 0) {
      const totalOpponentPips = state.playerOrder
        .filter((id) => id !== playerId)
        .reduce((s, id) => s + tilePipSum(hands[id] ?? []), 0);
      return {
        ...state,
        phase: "match_over",
        hands,
        chain,
        leftEnd,
        rightEnd,
        winnerIds: [playerId],
        scores: { ...state.scores, [playerId]: Math.max(10, totalOpponentPips) },
        lastEvent: `Domino! Out of tiles (+${Math.max(10, totalOpponentPips)} pts)!`
      };
    }

    return {
      ...state,
      hands,
      chain,
      leftEnd,
      rightEnd,
      consecutivePasses: 0,
      currentTurnIndex: (state.currentTurnIndex + 1) % state.playerOrder.length,
      lastEvent: `Played [${tile.a} | ${tile.b}]`
    };
  },

  onTimeout(state): DominoMasterState {
    if (state.phase !== "playing") return state;
    const activeId = state.playerOrder[state.currentTurnIndex]!;
    const botAct = this.getBotAction?.(state, activeId);
    return botAct ? this.applyAction(state, activeId, botAct) : state;
  },

  sanitizeForPlayer(state, viewerId): DominoPublicState {
    const handCounts = Object.fromEntries(
      state.playerOrder.map((id) => [id, state.hands[id]?.length ?? 0])
    );
    return {
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      myHand: state.hands[viewerId] ?? [],
      handCounts,
      boneyardCount: state.boneyard.length,
      chain: state.chain,
      leftEnd: state.leftEnd,
      rightEnd: state.rightEnd,
      winnerIds: state.winnerIds,
      scores: state.scores,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): DominoAction | null {
    if (state.phase !== "playing" || state.playerOrder[state.currentTurnIndex] !== botId) {
      return null;
    }
    const hand = state.hands[botId] ?? [];
    for (const t of hand) {
      if (canFitOnSide(t, state.leftEnd)) return { type: "play", tileId: t.id, side: "left" };
      if (canFitOnSide(t, state.rightEnd)) return { type: "play", tileId: t.id, side: "right" };
    }
    if (state.config.allowDraw && state.boneyard.length > 0) return { type: "draw" };
    return { type: "pass" };
  },

  getBotDelayMs(): number {
    return 1750;
  },

  getActiveTurnPlayerIds(state): string[] {
    return state.phase === "playing" ? [state.playerOrder[state.currentTurnIndex]!] : [];
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.winnerIds;
  }
};
