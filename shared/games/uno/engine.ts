import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import type {
  UnoAction,
  UnoCard,
  UnoCardValue,
  UnoColor,
  UnoConfig,
  UnoPendingAction,
  UnoPublicState
} from "./types";

const COLORS: readonly UnoColor[] = ["red", "yellow", "green", "blue"];

export interface UnoMasterState {
  phase: "playing" | "round_over" | "match_over";
  config: UnoConfig;
  roundNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  direction: 1 | -1;
  activeColor: UnoColor;
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  hands: Record<string, UnoCard[]>;
  unoCalled: Record<string, boolean>;
  pendingDrawCount: number;
  pendingDrawType: "draw2" | "wild4" | null;
  pendingAction: UnoPendingAction | null;
  scores: Record<string, number>;
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  lastEvent: string | null;
}

export const defaultUnoConfig: UnoConfig = {
  startingHandSize: 7,
  stacking: "standard",
  sevenZeroRule: false,
  jumpInRule: false,
  drawRule: "draw_one",
  chaosCards: false,
  matchFormat: "single_round"
};

export function buildUnoDeck(chaosCards: boolean): UnoCard[] {
  const cards: UnoCard[] = [];
  let seq = 1;
  const push = (color: UnoColor | "wild", value: UnoCardValue, count = 1) => {
    for (let i = 0; i < count; i++) {
      cards.push({ id: `u_${seq++}_${color}_${value}`, color, value });
    }
  };

  for (const c of COLORS) {
    push(c, "0", 1);
    for (const v of ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const) {
      push(c, v, 2);
    }
    push(c, "skip", 2);
    push(c, "reverse", 2);
    push(c, "draw2", 2);
    if (chaosCards) {
      push(c, "discard_all", 1);
    }
  }

  push("wild", "wild", 4);
  push("wild", "wild4", 4);
  if (chaosCards) {
    push("wild", "targeted_draw2", 2);
  }

  return cryptoShuffle(cards);
}

function drawCardsFromPile(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  count: number
): { drawn: UnoCard[]; drawPile: UnoCard[]; discardPile: UnoCard[] } {
  let pile = [...drawPile];
  let discard = [...discardPile];
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (pile.length === 0) {
      if (discard.length <= 1) break;
      const top = discard[discard.length - 1]!;
      const recyclable = discard.slice(0, -1);
      pile = cryptoShuffle(recyclable);
      discard = [top];
    }
    const card = pile.pop();
    if (card) drawn.push(card);
  }

  return { drawn, drawPile: pile, discardPile: discard };
}

function stepIndex(current: number, dir: 1 | -1, len: number, steps = 1): number {
  return (((current + dir * steps) % len) + len) % len;
}

function cardPoints(card: UnoCard): number {
  if (/^[0-9]$/.test(card.value)) return Number(card.value);
  if (card.value === "skip" || card.value === "reverse" || card.value === "draw2" || card.value === "discard_all") {
    return 20;
  }
  return 50;
}

export function isCardPlayable(state: UnoMasterState, card: UnoCard): boolean {
  const top = state.discardPile[state.discardPile.length - 1]!;

  if (state.pendingDrawCount > 0 && state.pendingDrawType) {
    if (state.config.stacking === "off") return false;
    if (state.config.stacking === "standard") {
      if (state.pendingDrawType === "draw2") return card.value === "draw2";
      if (state.pendingDrawType === "wild4") return card.value === "wild4";
    }
    if (state.config.stacking === "chaos") {
      if (state.pendingDrawType === "draw2") return card.value === "draw2" || card.value === "wild4";
      if (state.pendingDrawType === "wild4") return card.value === "wild4";
    }
    return false;
  }

  if (card.color === "wild") return true;
  if (card.color === state.activeColor) return true;
  if (card.value === top.value) return true;
  return false;
}

function completeRound(
  state: UnoMasterState,
  winnerId: string,
  reason: string
): UnoMasterState {
  let roundPoints = 0;
  for (const pid of state.playerOrder) {
    if (pid === winnerId) continue;
    for (const c of state.hands[pid] ?? []) {
      roundPoints += cardPoints(c);
    }
  }
  const nextScores = {
    ...state.scores,
    [winnerId]: (state.scores[winnerId] ?? 0) + roundPoints
  };

  const target =
    state.config.matchFormat === "points_200"
      ? 200
      : state.config.matchFormat === "points_500"
        ? 500
        : 0;
  const isMatchOver =
    state.config.matchFormat === "single_round" || nextScores[winnerId]! >= target;

  return {
    ...state,
    phase: isMatchOver ? "match_over" : "round_over",
    scores: nextScores,
    roundWinnerId: winnerId,
    matchWinnerId: isMatchOver ? winnerId : null,
    pendingAction: null,
    pendingDrawCount: 0,
    pendingDrawType: null,
    lastEvent: `${reason} (+${roundPoints} pts)`
  };
}

function dealRound(
  playerOrder: string[],
  config: UnoConfig,
  roundNumber: number,
  scores: Record<string, number>
): UnoMasterState {
  let deck = buildUnoDeck(config.chaosCards);
  const hands: Record<string, UnoCard[]> = {};
  const unoCalled: Record<string, boolean> = {};

  for (const pid of playerOrder) {
    hands[pid] = deck.splice(0, config.startingHandSize);
    unoCalled[pid] = false;
  }

  // Pick a non-wild4 starting card
  let firstIdx = deck.findIndex((c) => c.color !== "wild");
  if (firstIdx === -1) firstIdx = 0;
  const [firstCard] = deck.splice(firstIdx, 1);
  const activeColor: UnoColor = firstCard!.color === "wild" ? "red" : firstCard!.color;

  return {
    phase: "playing",
    config: { ...config },
    roundNumber,
    playerOrder,
    currentTurnIndex: 0,
    direction: 1,
    activeColor,
    drawPile: deck,
    discardPile: [firstCard!],
    hands,
    unoCalled,
    pendingDrawCount: 0,
    pendingDrawType: null,
    pendingAction: null,
    scores,
    roundWinnerId: null,
    matchWinnerId: null,
    lastEvent: `Round ${roundNumber} started!`
  };
}

function rotateAllHands(
  hands: Record<string, UnoCard[]>,
  playerOrder: string[],
  direction: 1 | -1
): Record<string, UnoCard[]> {
  const next: Record<string, UnoCard[]> = {};
  const len = playerOrder.length;
  for (let i = 0; i < len; i++) {
    const receiverId = playerOrder[i]!;
    const donorIndex = stepIndex(i, -direction as 1 | -1, len, 1);
    const donorId = playerOrder[donorIndex]!;
    next[receiverId] = [...(hands[donorId] ?? [])];
  }
  return next;
}

function applyPlayedCardEffect(
  state: UnoMasterState,
  playerId: string,
  card: UnoCard,
  chosenColor?: UnoColor,
  swapTargetId?: string,
  drawTargetId?: string,
  wasJumpIn = false
): UnoMasterState {
  const playerIdx = state.playerOrder.indexOf(playerId);
  const previousColor = state.activeColor;
  const nextColor: UnoColor =
    card.color === "wild" ? chosenColor ?? state.activeColor : card.color;

  let nextHands: Record<string, UnoCard[]> = { ...state.hands };
  let playerHand = (nextHands[playerId] ?? []).filter((c) => c.id !== card.id);
  let nextDiscard = [...state.discardPile, card];
  let nextDrawPile = [...state.drawPile];
  let nextUnoCalled = { ...state.unoCalled };

  // Chaos card: discard all of same color
  if (card.value === "discard_all" && card.color !== "wild") {
    const extras = playerHand.filter((c) => c.color === card.color);
    playerHand = playerHand.filter((c) => c.color !== card.color);
    nextDiscard = [...nextDiscard, ...extras];
  }

  nextHands[playerId] = playerHand;
  if (playerHand.length !== 1) {
    nextUnoCalled[playerId] = false;
  }

  let nextDir = state.direction;
  let steps = 1;
  let pendingDrawCount = state.pendingDrawCount;
  let pendingDrawType = state.pendingDrawType;
  let pendingAction: UnoPendingAction | null = null;
  let eventMsg = wasJumpIn ? `Jump-In! ${card.value} played.` : `Played ${card.color} ${card.value}.`;

  // Win check immediately (unless 0/7 swaps? In official UNO, playing your last card wins immediately)
  if (playerHand.length === 0) {
    return completeRound(
      {
        ...state,
        hands: nextHands,
        discardPile: nextDiscard,
        drawPile: nextDrawPile,
        activeColor: nextColor,
        unoCalled: nextUnoCalled
      },
      playerId,
      `Player emptied their hand!`
    );
  }

  if (card.value === "reverse") {
    if (state.playerOrder.length === 2) {
      steps = 2; // 2-player Reverse acts as Skip
      eventMsg = "Reverse (acts as Skip in 2-player)!";
    } else {
      nextDir = (state.direction * -1) as 1 | -1;
      eventMsg = "Direction reversed!";
    }
  } else if (card.value === "skip") {
    steps = 2;
    eventMsg = "Next player skipped!";
  } else if (card.value === "draw2") {
    pendingDrawCount += 2;
    pendingDrawType = "draw2";
    eventMsg = `Draw +${pendingDrawCount} stacked!`;
  } else if (card.value === "wild4") {
    const nextIdx = stepIndex(playerIdx, nextDir, state.playerOrder.length, 1);
    const nextPid = state.playerOrder[nextIdx]!;
    pendingDrawCount += 4;
    pendingDrawType = "wild4";
    // Offer bluff challenge if this is the initial +4 (pendingDrawCount === 4)
    if (pendingDrawCount === 4) {
      pendingAction = {
        type: "wild4_challenge",
        challengerId: nextPid,
        offenderId: playerId,
        previousColor
      };
      eventMsg = `Wild +4 played (${nextColor})! Challenger may accept or challenge bluff.`;
    } else {
      eventMsg = `Wild +4 stacked to +${pendingDrawCount}!`;
    }
  } else if (card.value === "targeted_draw2") {
    const others = state.playerOrder.filter((id) => id !== playerId);
    if (drawTargetId && others.includes(drawTargetId)) {
      const res = drawCardsFromPile(nextDrawPile, nextDiscard, 2);
      nextDrawPile = res.drawPile;
      nextDiscard = res.discardPile;
      nextHands[drawTargetId] = [...(nextHands[drawTargetId] ?? []), ...res.drawn];
      nextUnoCalled[drawTargetId] = false;
      eventMsg = `Targeted +2 hit ${drawTargetId}!`;
    } else if (others.length > 0) {
      pendingAction = { type: "target_draw2", playerId };
      return {
        ...state,
        currentTurnIndex: playerIdx,
        direction: nextDir,
        activeColor: nextColor,
        drawPile: nextDrawPile,
        discardPile: nextDiscard,
        hands: nextHands,
        unoCalled: nextUnoCalled,
        pendingDrawCount: 0,
        pendingDrawType: null,
        pendingAction,
        lastEvent: "Pick a target for +2!"
      };
    }
  }

  // 7-0 Rule
  if (state.config.sevenZeroRule) {
    if (card.value === "0" && state.playerOrder.length > 1) {
      nextHands = rotateAllHands(nextHands, state.playerOrder, nextDir);
      for (const pid of state.playerOrder) {
        if ((nextHands[pid]?.length ?? 0) !== 1) nextUnoCalled[pid] = false;
      }
      eventMsg = "0 played — all hands rotated!";
    } else if (card.value === "7" && state.playerOrder.length > 1) {
      const others = state.playerOrder.filter((id) => id !== playerId);
      if (swapTargetId && others.includes(swapTargetId)) {
        const temp = [...(nextHands[playerId] ?? [])];
        nextHands[playerId] = [...(nextHands[swapTargetId] ?? [])];
        nextHands[swapTargetId] = temp;
        nextUnoCalled[playerId] = false;
        nextUnoCalled[swapTargetId] = false;
        eventMsg = "7 played — hands swapped!";
      } else {
        return {
          ...state,
          currentTurnIndex: playerIdx,
          direction: nextDir,
          activeColor: nextColor,
          drawPile: nextDrawPile,
          discardPile: nextDiscard,
          hands: nextHands,
          unoCalled: nextUnoCalled,
          pendingDrawCount,
          pendingDrawType,
          pendingAction: { type: "swap_hand", playerId },
          lastEvent: "7 played — choose a player to swap hands with!"
        };
      }
    }
  }

  const nextTurnIndex = stepIndex(playerIdx, nextDir, state.playerOrder.length, steps);
  return {
    ...state,
    currentTurnIndex: nextTurnIndex,
    direction: nextDir,
    activeColor: nextColor,
    drawPile: nextDrawPile,
    discardPile: nextDiscard,
    hands: nextHands,
    unoCalled: nextUnoCalled,
    pendingDrawCount,
    pendingDrawType,
    pendingAction,
    lastEvent: eventMsg
  };
}

export const unoModule: GameModule<
  UnoMasterState,
  UnoAction,
  UnoConfig,
  UnoPublicState
> = {
  id: "uno",
  minPlayers: 2,
  maxPlayers: 10,
  defaultConfig: defaultUnoConfig,

  init(players: Player[], config: UnoConfig): UnoMasterState {
    const active = players.filter((p) => !p.isSpectator);
    const playerOrder = active.map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const pid of playerOrder) scores[pid] = 0;
    return dealRound(playerOrder, config, 1, scores);
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) return "Spectators cannot act.";

    if (action.type === "next_round") {
      if (state.phase !== "round_over") return "Round is not over.";
      return null;
    }

    if (state.phase !== "playing") return "Game is not in progress.";

    if (action.type === "call_uno") {
      const hand = state.hands[playerId] ?? [];
      if (hand.length > 2 || hand.length === 0) {
        return "You can only call UNO with 1 or 2 cards.";
      }
      return null;
    }

    if (action.type === "catch_uno") {
      if (action.targetId === playerId) return "Cannot catch yourself.";
      const targetHand = state.hands[action.targetId] ?? [];
      if (targetHand.length !== 1 || state.unoCalled[action.targetId]) {
        return "Target is not catchable.";
      }
      return null;
    }

    if (state.pendingAction) {
      if (state.pendingAction.type === "swap_hand") {
        if (action.type !== "choose_swap_target") return "Waiting for 7-swap target.";
        if (state.pendingAction.playerId !== playerId) return "Not your swap choice.";
        if (action.targetId === playerId || !state.playerOrder.includes(action.targetId)) {
          return "Invalid swap target.";
        }
        return null;
      }

      if (state.pendingAction.type === "target_draw2") {
        if (action.type !== "choose_draw_target") return "Waiting for Targeted +2 choice.";
        if (state.pendingAction.playerId !== playerId) return "Not your target choice.";
        if (action.targetId === playerId || !state.playerOrder.includes(action.targetId)) {
          return "Invalid target player.";
        }
        return null;
      }

      if (state.pendingAction.type === "drawn_playable") {
        if (state.pendingAction.playerId !== playerId) return "Waiting for current player.";
        if (action.type === "pass_after_draw") return null;
        if (action.type === "play_card" && action.cardId === state.pendingAction.cardId) {
          return null;
        }
        return "You must play the drawn card or pass.";
      }

      if (state.pendingAction.type === "wild4_challenge") {
        if (state.pendingAction.challengerId !== playerId) {
          return "Waiting for challenger response to Wild +4.";
        }
        if (action.type === "respond_wild4") return null;
        if (
          action.type === "play_card" &&
          state.config.stacking !== "off"
        ) {
          const card = (state.hands[playerId] ?? []).find((c) => c.id === action.cardId);
          if (card && card.value === "wild4") return null;
        }
        return "Accept, challenge, or stack Wild +4.";
      }
    }

    if (action.type === "jump_in") {
      if (!state.config.jumpInRule) return "Jump-In house rule is disabled.";
      if (state.pendingDrawCount > 0) return "Cannot Jump-In during draw penalty.";
      const card = (state.hands[playerId] ?? []).find((c) => c.id === action.cardId);
      if (!card) return "Card not in hand.";
      const top = state.discardPile[state.discardPile.length - 1]!;
      if (card.color !== top.color || card.value !== top.value) {
        return "Jump-In requires an exact duplicate of the top card.";
      }
      return null;
    }

    const currentPid = state.playerOrder[state.currentTurnIndex];
    if (currentPid !== playerId) return "Not your turn.";

    if (action.type === "draw_card") {
      return null;
    }

    if (action.type === "play_card") {
      const card = (state.hands[playerId] ?? []).find((c) => c.id === action.cardId);
      if (!card) return "Card not in your hand.";
      if (!isCardPlayable(state, card)) return "Card cannot be played on the current pile.";
      if (card.color === "wild" && !action.chosenColor) {
        return "Choose a color for your Wild card.";
      }
      return null;
    }

    return "Invalid UNO action.";
  },

  applyAction(state, playerId, action): UnoMasterState {
    if (action.type === "next_round") {
      return dealRound(state.playerOrder, state.config, state.roundNumber + 1, state.scores);
    }

    if (action.type === "call_uno") {
      return {
        ...state,
        unoCalled: { ...state.unoCalled, [playerId]: true },
        lastEvent: "UNO called!"
      };
    }

    if (action.type === "catch_uno") {
      const res = drawCardsFromPile(state.drawPile, state.discardPile, 2);
      const nextHands = {
        ...state.hands,
        [action.targetId]: [...(state.hands[action.targetId] ?? []), ...res.drawn]
      };
      return {
        ...state,
        drawPile: res.drawPile,
        discardPile: res.discardPile,
        hands: nextHands,
        unoCalled: { ...state.unoCalled, [action.targetId]: false },
        lastEvent: `Caught! ${action.targetId} drew +2 cards for forgetting UNO.`
      };
    }

    if (action.type === "choose_swap_target" && state.pendingAction?.type === "swap_hand") {
      const targetId = action.targetId;
      const nextHands = {
        ...state.hands,
        [playerId]: [...(state.hands[targetId] ?? [])],
        [targetId]: [...(state.hands[playerId] ?? [])]
      };
      const nextTurnIndex = stepIndex(state.currentTurnIndex, state.direction, state.playerOrder.length, 1);
      return {
        ...state,
        hands: nextHands,
        unoCalled: { ...state.unoCalled, [playerId]: false, [targetId]: false },
        pendingAction: null,
        currentTurnIndex: nextTurnIndex,
        lastEvent: "Hands swapped!"
      };
    }

    if (action.type === "choose_draw_target" && state.pendingAction?.type === "target_draw2") {
      const res = drawCardsFromPile(state.drawPile, state.discardPile, 2);
      const nextHands = {
        ...state.hands,
        [action.targetId]: [...(state.hands[action.targetId] ?? []), ...res.drawn]
      };
      const nextTurnIndex = stepIndex(state.currentTurnIndex, state.direction, state.playerOrder.length, 1);
      return {
        ...state,
        drawPile: res.drawPile,
        discardPile: res.discardPile,
        hands: nextHands,
        unoCalled: { ...state.unoCalled, [action.targetId]: false },
        pendingAction: null,
        currentTurnIndex: nextTurnIndex,
        lastEvent: `Targeted +2 hit ${action.targetId}!`
      };
    }

    if (action.type === "pass_after_draw" && state.pendingAction?.type === "drawn_playable") {
      const nextTurnIndex = stepIndex(state.currentTurnIndex, state.direction, state.playerOrder.length, 1);
      return {
        ...state,
        pendingAction: null,
        currentTurnIndex: nextTurnIndex,
        lastEvent: "Passed turn after drawing."
      };
    }

    if (action.type === "respond_wild4" && state.pendingAction?.type === "wild4_challenge") {
      const { challengerId, offenderId, previousColor } = state.pendingAction;
      if (action.accept) {
        const res = drawCardsFromPile(state.drawPile, state.discardPile, state.pendingDrawCount);
        const nextHands = {
          ...state.hands,
          [challengerId]: [...(state.hands[challengerId] ?? []), ...res.drawn]
        };
        const nextTurnIndex = stepIndex(state.currentTurnIndex, state.direction, state.playerOrder.length, 1);
        return {
          ...state,
          drawPile: res.drawPile,
          discardPile: res.discardPile,
          hands: nextHands,
          unoCalled: { ...state.unoCalled, [challengerId]: false },
          pendingDrawCount: 0,
          pendingDrawType: null,
          pendingAction: null,
          currentTurnIndex: nextTurnIndex,
          lastEvent: `Accepted +${state.pendingDrawCount} and skipped.`
        };
      }

      // Bluff challenge! Check if offender held any card matching previousColor
      const offenderHand = state.hands[offenderId] ?? [];
      const wasBluffing = offenderHand.some((c) => c.color === previousColor);
      if (wasBluffing) {
        const res = drawCardsFromPile(state.drawPile, state.discardPile, 4);
        const nextHands = {
          ...state.hands,
          [offenderId]: [...offenderHand, ...res.drawn]
        };
        return {
          ...state,
          drawPile: res.drawPile,
          discardPile: res.discardPile,
          hands: nextHands,
          unoCalled: { ...state.unoCalled, [offenderId]: false },
          pendingDrawCount: 0,
          pendingDrawType: null,
          pendingAction: null,
          lastEvent: "Bluff caught! Wild +4 sender drew 4 cards."
        };
      } else {
        const res = drawCardsFromPile(state.drawPile, state.discardPile, 6);
        const nextHands = {
          ...state.hands,
          [challengerId]: [...(state.hands[challengerId] ?? []), ...res.drawn]
        };
        const nextTurnIndex = stepIndex(state.currentTurnIndex, state.direction, state.playerOrder.length, 1);
        return {
          ...state,
          drawPile: res.drawPile,
          discardPile: res.discardPile,
          hands: nextHands,
          unoCalled: { ...state.unoCalled, [challengerId]: false },
          pendingDrawCount: 0,
          pendingDrawType: null,
          pendingAction: null,
          currentTurnIndex: nextTurnIndex,
          lastEvent: "Challenge failed! Challenger drew 6 cards."
        };
      }
    }

    if (action.type === "draw_card") {
      if (state.pendingDrawCount > 0) {
        const res = drawCardsFromPile(state.drawPile, state.discardPile, state.pendingDrawCount);
        const nextHands = {
          ...state.hands,
          [playerId]: [...(state.hands[playerId] ?? []), ...res.drawn]
        };
        const nextTurnIndex = stepIndex(state.currentTurnIndex, state.direction, state.playerOrder.length, 1);
        return {
          ...state,
          drawPile: res.drawPile,
          discardPile: res.discardPile,
          hands: nextHands,
          unoCalled: { ...state.unoCalled, [playerId]: false },
          pendingDrawCount: 0,
          pendingDrawType: null,
          lastEvent: `Drew ${res.drawn.length} penalty cards.`
        };
      }

      if (state.config.drawRule === "draw_until_playable") {
        let curDrawPile = state.drawPile;
        let curDiscard = state.discardPile;
        const added: UnoCard[] = [];
        let foundPlayable = false;

        for (let guard = 0; guard < 40; guard++) {
          const res = drawCardsFromPile(curDrawPile, curDiscard, 1);
          curDrawPile = res.drawPile;
          curDiscard = res.discardPile;
          if (res.drawn.length === 0) break;
          const card = res.drawn[0]!;
          added.push(card);
          if (isCardPlayable({ ...state, drawPile: curDrawPile, discardPile: curDiscard }, card)) {
            foundPlayable = true;
            break;
          }
        }

        const nextHands = {
          ...state.hands,
          [playerId]: [...(state.hands[playerId] ?? []), ...added]
        };
        if (foundPlayable) {
          const lastCard = added[added.length - 1]!;
          return {
            ...state,
            drawPile: curDrawPile,
            discardPile: curDiscard,
            hands: nextHands,
            unoCalled: { ...state.unoCalled, [playerId]: false },
            pendingAction: { type: "drawn_playable", playerId, cardId: lastCard.id },
            lastEvent: `Drew ${added.length} card(s) until playable!`
          };
        }
        const nextTurnIndex = stepIndex(state.currentTurnIndex, state.direction, state.playerOrder.length, 1);
        return {
          ...state,
          drawPile: curDrawPile,
          discardPile: curDiscard,
          hands: nextHands,
          unoCalled: { ...state.unoCalled, [playerId]: false },
          currentTurnIndex: nextTurnIndex,
          lastEvent: "Deck empty — turn passed."
        };
      }

      // Standard Draw 1
      const res = drawCardsFromPile(state.drawPile, state.discardPile, 1);
      const drawnCard = res.drawn[0];
      const nextHands = {
        ...state.hands,
        [playerId]: [...(state.hands[playerId] ?? []), ...res.drawn]
      };

      if (drawnCard && isCardPlayable(state, drawnCard)) {
        return {
          ...state,
          drawPile: res.drawPile,
          discardPile: res.discardPile,
          hands: nextHands,
          unoCalled: { ...state.unoCalled, [playerId]: false },
          pendingAction: { type: "drawn_playable", playerId, cardId: drawnCard.id },
          lastEvent: "Drew a playable card! Play it or pass."
        };
      }

      const nextTurnIndex = stepIndex(state.currentTurnIndex, state.direction, state.playerOrder.length, 1);
      return {
        ...state,
        drawPile: res.drawPile,
        discardPile: res.discardPile,
        hands: nextHands,
        unoCalled: { ...state.unoCalled, [playerId]: false },
        currentTurnIndex: nextTurnIndex,
        lastEvent: "Drew 1 card."
      };
    }

    if (action.type === "play_card" || action.type === "jump_in") {
      const card = (state.hands[playerId] ?? []).find((c) => c.id === action.cardId)!;
      const swapTargetId = action.type === "play_card" ? action.swapTargetId : undefined;
      const drawTargetId = action.type === "play_card" ? action.drawTargetId : undefined;
      const cleared = { ...state, pendingAction: null };
      return applyPlayedCardEffect(
        cleared,
        playerId,
        card,
        action.chosenColor,
        swapTargetId,
        drawTargetId,
        action.type === "jump_in"
      );
    }

    return state;
  },

  onTimeout(state): UnoMasterState {
    if (state.phase === "round_over") {
      return dealRound(state.playerOrder, state.config, state.roundNumber + 1, state.scores);
    }
    if (state.phase !== "playing") return state;

    if (state.pendingAction?.type === "wild4_challenge") {
      return unoModule.applyAction(state, state.pendingAction.challengerId, {
        type: "respond_wild4",
        accept: true
      });
    }
    if (state.pendingAction?.type === "drawn_playable") {
      return unoModule.applyAction(state, state.pendingAction.playerId, {
        type: "pass_after_draw"
      });
    }
    if (state.pendingAction?.type === "swap_hand") {
      const swapPid = state.pendingAction.playerId;
      const others = state.playerOrder.filter((id) => id !== swapPid);
      if (others[0]) {
        return unoModule.applyAction(state, swapPid, {
          type: "choose_swap_target",
          targetId: others[0]
        });
      }
    }
    if (state.pendingAction?.type === "target_draw2") {
      const targeterPid = state.pendingAction.playerId;
      const others = state.playerOrder.filter((id) => id !== targeterPid);
      if (others[0]) {
        return unoModule.applyAction(state, targeterPid, {
          type: "choose_draw_target",
          targetId: others[0]
        });
      }
    }

    const activePid = state.playerOrder[state.currentTurnIndex]!;
    return unoModule.applyAction(state, activePid, { type: "draw_card" });
  },

  sanitizeForPlayer(state, viewerId): UnoPublicState {
    const handCounts: Record<string, number> = {};
    const catchablePlayerIds: string[] = [];
    for (const pid of state.playerOrder) {
      const count = state.hands[pid]?.length ?? 0;
      handCounts[pid] = count;
      if (count === 1 && !state.unoCalled[pid]) {
        catchablePlayerIds.push(pid);
      }
    }

    return {
      phase: state.phase,
      config: state.config,
      roundNumber: state.roundNumber,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      direction: state.direction,
      activeColor: state.activeColor,
      topCard: state.discardPile[state.discardPile.length - 1]!,
      recentDiscards: state.discardPile.slice(-5),
      discardCount: state.discardPile.length,
      drawPileCount: state.drawPile.length,
      pendingDrawCount: state.pendingDrawCount,
      pendingDrawType: state.pendingDrawType,
      pendingAction: state.pendingAction,
      myHand: state.hands[viewerId] ? [...state.hands[viewerId]!] : [],
      handCounts,
      unoCalled: state.unoCalled,
      catchablePlayerIds,
      scores: state.scores,
      roundWinnerId: state.roundWinnerId,
      matchWinnerId: state.matchWinnerId,
      lastEvent: state.lastEvent
    };
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase !== "playing") return [];
    if (state.pendingAction) {
      if (state.pendingAction.type === "wild4_challenge") {
        return [state.pendingAction.challengerId];
      }
      return [state.pendingAction.playerId];
    }
    const id = state.playerOrder[state.currentTurnIndex];
    return id ? [id] : [];
  },

  getBotAction(state, botId): UnoAction | null {
    if (state.phase !== "playing") return null;

    // Catch anyone who forgot UNO!
    const catchable = state.playerOrder.find(
      (pid) => pid !== botId && (state.hands[pid]?.length ?? 0) === 1 && !state.unoCalled[pid]
    );
    if (catchable && cryptoRandomInt(4) === 0) {
      return { type: "catch_uno", targetId: catchable };
    }

    if (state.pendingAction) {
      if (state.pendingAction.type === "wild4_challenge" && state.pendingAction.challengerId === botId) {
        return { type: "respond_wild4", accept: cryptoRandomInt(3) !== 0 };
      }
      if (state.pendingAction.type === "drawn_playable" && state.pendingAction.playerId === botId) {
        return {
          type: "play_card",
          cardId: state.pendingAction.cardId,
          chosenColor: COLORS[cryptoRandomInt(COLORS.length)]!
        };
      }
      if (state.pendingAction.type === "swap_hand" && state.pendingAction.playerId === botId) {
        const others = state.playerOrder.filter((id) => id !== botId);
        const smallest = others.sort(
          (a, b) => (state.hands[a]?.length ?? 99) - (state.hands[b]?.length ?? 99)
        )[0];
        return smallest ? { type: "choose_swap_target", targetId: smallest } : null;
      }
      if (state.pendingAction.type === "target_draw2" && state.pendingAction.playerId === botId) {
        const others = state.playerOrder.filter((id) => id !== botId);
        const smallest = others.sort(
          (a, b) => (state.hands[a]?.length ?? 99) - (state.hands[b]?.length ?? 99)
        )[0];
        return smallest ? { type: "choose_draw_target", targetId: smallest } : null;
      }
      return null;
    }

    const currentPid = state.playerOrder[state.currentTurnIndex];
    if (currentPid !== botId) return null;

    const hand = state.hands[botId] ?? [];
    if (hand.length === 2 && !state.unoCalled[botId]) {
      const canPlayOne = hand.some((c) => isCardPlayable(state, c));
      if (canPlayOne) return { type: "call_uno" };
    }

    const playable = hand.filter((c) => isCardPlayable(state, c));
    if (playable.length === 0) {
      return { type: "draw_card" };
    }

    // Prefer non-wild cards first, pick color most common in hand
    const nonWild = playable.filter((c) => c.color !== "wild");
    const chosen = nonWild[0] ?? playable[0]!;
    const colorCounts: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
    for (const c of hand) {
      if (c.color !== "wild") colorCounts[c.color]++;
    }
    const bestColor = (Object.entries(colorCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "red") as UnoColor;
    const others = state.playerOrder.filter((id) => id !== botId);
    const smallestTarget = others.sort(
      (a, b) => (state.hands[a]?.length ?? 99) - (state.hands[b]?.length ?? 99)
    )[0];

    return {
      type: "play_card",
      cardId: chosen.id,
      chosenColor: chosen.color === "wild" ? bestColor : undefined,
      swapTargetId: chosen.value === "7" && state.config.sevenZeroRule ? smallestTarget : undefined,
      drawTargetId: chosen.value === "targeted_draw2" ? smallestTarget : undefined
    };
  },

  getBotDelayMs(state): number {
    if (state.pendingAction || state.pendingDrawCount > 0) {
      return 2250;
    }
    return 1850;
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerId ? [state.matchWinnerId] : [];
  }
};
