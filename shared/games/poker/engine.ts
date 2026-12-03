import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import { createPokerDeck, evaluateBestHand } from "./evaluator";
import type {
  PokerAction,
  PokerConfig,
  PokerPublicPlayer,
  PokerPublicState,
  PokerShowdownWinner,
  PokerSidePot,
  PokerStreet
} from "./types";

export interface PokerPlayerState {
  playerId: string;
  stack: number;
  betThisStreet: number;
  totalCommitted: number;
  folded: boolean;
  allIn: boolean;
  busted: boolean;
  hasActedThisStreet: boolean;
  lastActionText: string | null;
  holeCards: string[];
  revealedAtShowdown: boolean;
  showCardsOverride: boolean;
  timeBankRemaining: number;
}

export interface PokerMasterState {
  phase: "playing" | "run_it_twice_vote" | "hand_over" | "match_over";
  config: PokerConfig;
  handNumber: number;
  street: PokerStreet;
  currentSmallBlind: number;
  currentBigBlind: number;
  dealerIndex: number;
  smallBlindIndex: number;
  bigBlindIndex: number;
  currentTurnIndex: number | null;
  playerOrder: string[];
  players: Record<string, PokerPlayerState>;
  deck: string[];
  communityCards: string[];
  secondBoardCards: string[];
  rabbitCards: string[];
  currentBet: number;
  lastRaiseIncrement: number;
  streetRaisesCount: number;
  straddled: boolean;
  straddleEligiblePlayerId: string | null;
  runItTwiceVotes: Record<string, boolean | null>;
  showdownWinners: PokerShowdownWinner[];
  winningCardsHighlight: string[];
  foldedOutWin: boolean;
  matchWinnerIds: string[];
  lastEvent: string | null;
}

export const defaultPokerConfig: PokerConfig = {
  variant: "nlhe",
  format: "cash",
  startingStack: 1000,
  smallBlind: 10,
  bigBlind: 20,
  ante: 0,
  straddle: false,
  runItTwice: true,
  rabbitHunting: true,
  showHandStrengthAid: true,
  timeBankSeconds: 30,
  blindEscalationHands: 5
};

function nextActiveIndex(
  playerOrder: string[],
  players: Record<string, PokerPlayerState>,
  fromIndex: number,
  predicate: (p: PokerPlayerState) => boolean
): number | null {
  const n = playerOrder.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (fromIndex + offset) % n;
    const p = players[playerOrder[idx]!]!;
    if (predicate(p)) return idx;
  }
  return null;
}

function activeNonBustedIndices(
  playerOrder: string[],
  players: Record<string, PokerPlayerState>
): number[] {
  const out: number[] = [];
  for (let i = 0; i < playerOrder.length; i++) {
    if (!players[playerOrder[i]!]!.busted) out.push(i);
  }
  return out;
}

export function computeSidePots(
  playerOrder: string[],
  players: Record<string, PokerPlayerState>
): PokerSidePot[] {
  const levels = Array.from(
    new Set(
      playerOrder
        .map((id) => players[id]!.totalCommitted)
        .filter((amt) => amt > 0)
    )
  ).sort((a, b) => a - b);

  const pots: PokerSidePot[] = [];
  let prevLevel = 0;

  for (const level of levels) {
    let sliceAmount = 0;
    for (const id of playerOrder) {
      const committed = players[id]!.totalCommitted;
      if (committed > prevLevel) {
        sliceAmount += Math.min(committed, level) - prevLevel;
      }
    }

    let eligible = playerOrder.filter(
      (id) => !players[id]!.folded && players[id]!.totalCommitted >= level
    );
    if (eligible.length === 0) {
      // Uncalled excess when others folded at lower commitment:
      // attribute to remaining non-folded players
      eligible = playerOrder.filter((id) => !players[id]!.folded);
    }

    if (sliceAmount > 0 && eligible.length > 0) {
      const prevPot = pots[pots.length - 1];
      if (
        prevPot &&
        prevPot.eligiblePlayerIds.length === eligible.length &&
        prevPot.eligiblePlayerIds.every((id, idx) => id === eligible[idx])
      ) {
        prevPot.amount += sliceAmount;
      } else {
        pots.push({ amount: sliceAmount, eligiblePlayerIds: eligible });
      }
    }
    prevLevel = level;
  }

  return pots;
}

function getPotTotal(players: Record<string, PokerPlayerState>): number {
  return Object.values(players).reduce((sum, p) => sum + p.totalCommitted, 0);
}

function getRaiseBounds(
  state: PokerMasterState,
  playerId: string
): { callAmount: number; minRaiseTo: number; maxRaiseTo: number } {
  const p = state.players[playerId]!;
  const callAmount = Math.min(p.stack, Math.max(0, state.currentBet - p.betThisStreet));
  const maxStackTotal = p.betThisStreet + p.stack;

  const minInc =
    state.config.variant === "flhe"
      ? state.street === "preflop" || state.street === "flop"
        ? state.currentBigBlind
        : state.currentBigBlind * 2
      : Math.max(state.currentBigBlind, state.lastRaiseIncrement);

  const rawMinRaiseTo = state.currentBet === 0 ? state.currentBigBlind : state.currentBet + minInc;
  const minRaiseTo = Math.min(maxStackTotal, rawMinRaiseTo);

  let maxRaiseTo = maxStackTotal;
  if (state.config.variant === "flhe") {
    maxRaiseTo = Math.min(maxStackTotal, state.currentBet + minInc);
  } else if (state.config.variant === "plhe" || state.config.variant === "plo") {
    const potAfterCall = getPotTotal(state.players) + callAmount;
    const potLimitTotal = state.currentBet + potAfterCall;
    maxRaiseTo = Math.min(maxStackTotal, Math.max(minRaiseTo, potLimitTotal));
  }

  return { callAmount, minRaiseTo, maxRaiseTo };
}

function postChips(p: PokerPlayerState, amount: number): PokerPlayerState {
  const paid = Math.min(p.stack, Math.max(0, amount));
  const nextStack = p.stack - paid;
  return {
    ...p,
    stack: nextStack,
    betThisStreet: p.betThisStreet + paid,
    totalCommitted: p.totalCommitted + paid,
    allIn: nextStack === 0
  };
}

function startHand(
  playerOrder: string[],
  prevPlayers: Record<string, PokerPlayerState> | null,
  config: PokerConfig,
  handNumber: number,
  prevDealerIndex: number
): PokerMasterState {
  const players: Record<string, PokerPlayerState> = {};
  for (const pid of playerOrder) {
    const old = prevPlayers?.[pid];
    const stack = old ? old.stack : config.startingStack;
    players[pid] = {
      playerId: pid,
      stack,
      betThisStreet: 0,
      totalCommitted: 0,
      folded: stack <= 0,
      allIn: false,
      busted: stack <= 0,
      hasActedThisStreet: false,
      lastActionText: null,
      holeCards: [],
      revealedAtShowdown: false,
      showCardsOverride: false,
      timeBankRemaining: old ? old.timeBankRemaining : config.timeBankSeconds
    };
  }

  const activeIndices = activeNonBustedIndices(playerOrder, players);
  if (activeIndices.length <= 1) {
    return {
      phase: "match_over",
      config,
      handNumber,
      street: "showdown",
      currentSmallBlind: config.smallBlind,
      currentBigBlind: config.bigBlind,
      dealerIndex: 0,
      smallBlindIndex: 0,
      bigBlindIndex: 0,
      currentTurnIndex: null,
      playerOrder,
      players,
      deck: [],
      communityCards: [],
      secondBoardCards: [],
      rabbitCards: [],
      currentBet: 0,
      lastRaiseIncrement: config.bigBlind,
      streetRaisesCount: 0,
      straddled: false,
      straddleEligiblePlayerId: null,
      runItTwiceVotes: {},
      showdownWinners: [],
      winningCardsHighlight: [],
      foldedOutWin: false,
      matchWinnerIds: activeIndices.map((idx) => playerOrder[idx]!),
      lastEvent: "Match complete!"
    };
  }

  const levelMultiplier =
    config.format === "tournament" && config.blindEscalationHands > 0
      ? Math.pow(2, Math.floor((handNumber - 1) / config.blindEscalationHands))
      : 1;
  const sb = config.smallBlind * levelMultiplier;
  const bb = config.bigBlind * levelMultiplier;

  const dealerIndex =
    handNumber === 1
      ? activeIndices[0]!
      : nextActiveIndex(playerOrder, players, prevDealerIndex, (p) => !p.busted) ?? activeIndices[0]!;

  const isHeadsUp = activeIndices.length === 2;
  const smallBlindIndex = isHeadsUp
    ? dealerIndex
    : nextActiveIndex(playerOrder, players, dealerIndex, (p) => !p.busted)!;
  const bigBlindIndex = nextActiveIndex(
    playerOrder,
    players,
    smallBlindIndex,
    (p) => !p.busted
  )!;

  // Post antes (do not count toward street bet)
  if (config.ante > 0) {
    for (const idx of activeIndices) {
      const pid = playerOrder[idx]!;
      const p = players[pid]!;
      const paid = Math.min(p.stack, config.ante);
      players[pid] = {
        ...p,
        stack: p.stack - paid,
        totalCommitted: p.totalCommitted + paid,
        allIn: p.stack - paid === 0
      };
    }
  }

  // Post Small Blind and Big Blind
  const sbPid = playerOrder[smallBlindIndex]!;
  players[sbPid] = {
    ...postChips(players[sbPid]!, sb),
    lastActionText: `SB ${Math.min(players[sbPid]!.stack, sb)}`
  };

  const bbPid = playerOrder[bigBlindIndex]!;
  players[bbPid] = {
    ...postChips(players[bbPid]!, bb),
    lastActionText: `BB ${Math.min(players[bbPid]!.stack, bb)}`
  };

  // Deal hole cards
  const deck = cryptoShuffle(createPokerDeck(config.variant));
  const holeCount = config.variant === "plo" ? 4 : 2;
  for (const idx of activeIndices) {
    const pid = playerOrder[idx]!;
    players[pid] = {
      ...players[pid]!,
      holeCards: deck.splice(0, holeCount)
    };
  }

  const firstToActIndex = isHeadsUp
    ? smallBlindIndex
    : nextActiveIndex(
        playerOrder,
        players,
        bigBlindIndex,
        (p) => !p.folded && !p.allIn
      );

  const canActCount = activeIndices.filter((i) => !players[playerOrder[i]!]!.allIn).length;
  const straddleEligiblePlayerId =
    config.straddle &&
    !isHeadsUp &&
    firstToActIndex !== null &&
    players[playerOrder[firstToActIndex]!]!.stack >= bb * 2
      ? playerOrder[firstToActIndex]!
      : null;

  const baseState: PokerMasterState = {
    phase: "playing",
    config,
    handNumber,
    street: "preflop",
    currentSmallBlind: sb,
    currentBigBlind: bb,
    dealerIndex,
    smallBlindIndex,
    bigBlindIndex,
    currentTurnIndex: canActCount >= 2 ? firstToActIndex : null,
    playerOrder,
    players,
    deck,
    communityCards: [],
    secondBoardCards: [],
    rabbitCards: [],
    currentBet: Math.max(players[sbPid]!.betThisStreet, players[bbPid]!.betThisStreet),
    lastRaiseIncrement: bb,
    streetRaisesCount: 1,
    straddled: false,
    straddleEligiblePlayerId,
    runItTwiceVotes: {},
    showdownWinners: [],
    winningCardsHighlight: [],
    foldedOutWin: false,
    matchWinnerIds: [],
    lastEvent: `Hand #${handNumber} dealt (Blinds ${sb}/${bb}).`
  };

  if (canActCount <= 1) {
    return advanceToNextStreetOrShowdown(baseState);
  }
  return baseState;
}

function resolveFoldOutWin(state: PokerMasterState, winnerId: string): PokerMasterState {
  const pots = computeSidePots(state.playerOrder, state.players);
  const totalWon = pots.reduce((s, p) => s + p.amount, 0);
  const nextPlayers = { ...state.players };
  nextPlayers[winnerId] = {
    ...nextPlayers[winnerId]!,
    stack: nextPlayers[winnerId]!.stack + totalWon
  };

  for (const pid of state.playerOrder) {
    if (nextPlayers[pid]!.stack <= 0) {
      nextPlayers[pid] = { ...nextPlayers[pid]!, busted: true };
    }
  }

  const survivors = state.playerOrder.filter((id) => !nextPlayers[id]!.busted);
  const isTournamentOver =
    state.config.format === "tournament" && survivors.length <= 1;

  return {
    ...state,
    phase: isTournamentOver ? "match_over" : "hand_over",
    street: "showdown",
    currentTurnIndex: null,
    players: nextPlayers,
    showdownWinners: [
      {
        potIndex: 0,
        amount: totalWon,
        playerIds: [winnerId],
        handDescription: "Opponents Folded",
        bestFiveCards: []
      }
    ],
    winningCardsHighlight: [],
    foldedOutWin: true,
    matchWinnerIds: isTournamentOver ? survivors : [],
    lastEvent: `Everyone folded! Winner collected ${totalWon}.`
  };
}

function awardPotOnBoard(
  pot: PokerSidePot,
  potIndex: number,
  potAmount: number,
  board: string[],
  state: PokerMasterState,
  payouts: Record<string, number>
): { winnerRecord: PokerShowdownWinner; bestCards: string[] } {
  const evals = pot.eligiblePlayerIds.map((pid) => ({
    pid,
    eval: evaluateBestHand(state.players[pid]!.holeCards, board, state.config.variant)!
  }));
  const bestScore = Math.min(...evals.map((e) => e.eval.score));
  const winners = evals.filter((e) => e.eval.score === bestScore);

  // Order winners clockwise starting left of Dealer for odd chips
  const n = state.playerOrder.length;
  winners.sort((a, b) => {
    const ia = (state.playerOrder.indexOf(a.pid) - state.dealerIndex - 1 + n) % n;
    const ib = (state.playerOrder.indexOf(b.pid) - state.dealerIndex - 1 + n) % n;
    return ia - ib;
  });

  const share = Math.floor(potAmount / winners.length);
  const odd = potAmount % winners.length;
  winners.forEach((w, idx) => {
    payouts[w.pid] = (payouts[w.pid] ?? 0) + share + (idx < odd ? 1 : 0);
  });

  return {
    winnerRecord: {
      potIndex,
      amount: potAmount,
      playerIds: winners.map((w) => w.pid),
      handDescription: winners[0]!.eval.label,
      bestFiveCards: winners[0]!.eval.bestFiveCards
    },
    bestCards: winners.flatMap((w) => w.eval.bestFiveCards)
  };
}

function resolveShowdown(
  state: PokerMasterState,
  runTwice: boolean
): PokerMasterState {
  const deck = [...state.deck];
  const board1 = [...state.communityCards];
  while (board1.length < 5 && deck.length > 0) {
    board1.push(deck.shift()!);
  }

  let board2: string[] = [];
  if (runTwice) {
    board2 = [...state.communityCards];
    while (board2.length < 5 && deck.length > 0) {
      board2.push(deck.shift()!);
    }
  }

  const pots = computeSidePots(state.playerOrder, state.players);
  const payouts: Record<string, number> = {};
  const winnerRecords: PokerShowdownWinner[] = [];
  const highlightSet = new Set<string>();

  pots.forEach((pot, idx) => {
    if (runTwice && board2.length === 5) {
      const half1 = Math.ceil(pot.amount / 2);
      const half2 = pot.amount - half1;
      const r1 = awardPotOnBoard(pot, idx, half1, board1, state, payouts);
      const r2 = awardPotOnBoard(pot, idx, half2, board2, state, payouts);
      winnerRecords.push(r1.winnerRecord);
      winnerRecords.push({
        ...r2.winnerRecord,
        handDescription: `Run 2: ${r2.winnerRecord.handDescription}`
      });
      r1.bestCards.forEach((c) => highlightSet.add(c));
      r2.bestCards.forEach((c) => highlightSet.add(c));
    } else {
      const r = awardPotOnBoard(pot, idx, pot.amount, board1, state, payouts);
      winnerRecords.push(r.winnerRecord);
      r.bestCards.forEach((c) => highlightSet.add(c));
    }
  });

  const nextPlayers: Record<string, PokerPlayerState> = { ...state.players };
  for (const pid of state.playerOrder) {
    const p = nextPlayers[pid]!;
    const won = payouts[pid] ?? 0;
    const nextStack = p.stack + won;
    nextPlayers[pid] = {
      ...p,
      stack: nextStack,
      revealedAtShowdown: !p.folded,
      busted: nextStack <= 0
    };
  }

  const survivors = state.playerOrder.filter((id) => !nextPlayers[id]!.busted);
  const isTournamentOver =
    state.config.format === "tournament" && survivors.length <= 1;

  const summary = winnerRecords
    .map((w) => `${w.handDescription} (${w.amount})`)
    .join(" | ");

  return {
    ...state,
    phase: isTournamentOver ? "match_over" : "hand_over",
    street: "showdown",
    currentTurnIndex: null,
    deck,
    communityCards: board1,
    secondBoardCards: board2,
    players: nextPlayers,
    showdownWinners: winnerRecords,
    winningCardsHighlight: Array.from(highlightSet),
    foldedOutWin: false,
    matchWinnerIds: isTournamentOver ? survivors : [],
    lastEvent: runTwice ? `Run It Twice! ${summary}` : `Showdown: ${summary}`
  };
}

function advanceToNextStreetOrShowdown(state: PokerMasterState): PokerMasterState {
  const nonFolded = state.playerOrder.filter((id) => !state.players[id]!.folded);
  if (nonFolded.length === 1) {
    return resolveFoldOutWin(state, nonFolded[0]!);
  }

  const canBetCount = nonFolded.filter((id) => !state.players[id]!.allIn).length;

  // All-in runout check
  if (canBetCount <= 1) {
    if (
      state.config.runItTwice &&
      state.communityCards.length < 5 &&
      nonFolded.length >= 2 &&
      state.phase !== "run_it_twice_vote"
    ) {
      const votes: Record<string, boolean | null> = {};
      for (const pid of nonFolded) votes[pid] = null;
      return {
        ...state,
        phase: "run_it_twice_vote",
        currentTurnIndex: null,
        runItTwiceVotes: votes,
        lastEvent: "All-in! Vote to Run It Twice."
      };
    }
    return resolveShowdown(state, false);
  }

  if (state.street === "river") {
    return resolveShowdown(state, false);
  }

  const deck = [...state.deck];
  let nextStreet: PokerStreet = "flop";
  let nextCommunity = [...state.communityCards];

  if (state.street === "preflop") {
    nextStreet = "flop";
    nextCommunity = [...nextCommunity, ...deck.splice(0, 3)];
  } else if (state.street === "flop") {
    nextStreet = "turn";
    nextCommunity = [...nextCommunity, ...deck.splice(0, 1)];
  } else if (state.street === "turn") {
    nextStreet = "river";
    nextCommunity = [...nextCommunity, ...deck.splice(0, 1)];
  }

  const nextPlayers: Record<string, PokerPlayerState> = {};
  for (const pid of state.playerOrder) {
    nextPlayers[pid] = {
      ...state.players[pid]!,
      betThisStreet: 0,
      hasActedThisStreet: false,
      lastActionText: state.players[pid]!.folded
        ? "Fold"
        : state.players[pid]!.allIn
          ? "All-In"
          : null
    };
  }

  const firstPostFlopIdx = nextActiveIndex(
    state.playerOrder,
    nextPlayers,
    state.dealerIndex,
    (p) => !p.folded && !p.allIn
  );

  return {
    ...state,
    street: nextStreet,
    deck,
    communityCards: nextCommunity,
    players: nextPlayers,
    currentBet: 0,
    lastRaiseIncrement: state.currentBigBlind,
    streetRaisesCount: 0,
    straddleEligiblePlayerId: null,
    currentTurnIndex: firstPostFlopIdx,
    lastEvent: `${nextStreet.toUpperCase()} dealt.`
  };
}

function isBettingRoundComplete(state: PokerMasterState): boolean {
  const active = state.playerOrder
    .map((id) => state.players[id]!)
    .filter((p) => !p.folded && !p.allIn);
  if (active.length === 0) return true;
  if (active.length === 1 && active[0]!.betThisStreet >= state.currentBet) {
    return true;
  }
  return active.every((p) => p.hasActedThisStreet && p.betThisStreet === state.currentBet);
}

function advanceTurnOrStreet(state: PokerMasterState): PokerMasterState {
  const nonFolded = state.playerOrder.filter((id) => !state.players[id]!.folded);
  if (nonFolded.length === 1) {
    return resolveFoldOutWin(state, nonFolded[0]!);
  }

  if (isBettingRoundComplete(state)) {
    return advanceToNextStreetOrShowdown(state);
  }

  const nextIdx = nextActiveIndex(
    state.playerOrder,
    state.players,
    state.currentTurnIndex!,
    (p) => !p.folded && !p.allIn
  );

  if (nextIdx === null) {
    return advanceToNextStreetOrShowdown(state);
  }

  return {
    ...state,
    currentTurnIndex: nextIdx
  };
}

export const pokerModule: GameModule<
  PokerMasterState,
  PokerAction,
  PokerConfig,
  PokerPublicState
> = {
  id: "poker",
  minPlayers: 2,
  maxPlayers: 10,
  defaultConfig: defaultPokerConfig,

  init(players: Player[], config: PokerConfig): PokerMasterState {
    const active = players.filter((p) => !p.isSpectator);
    const playerOrder = active.map((p) => p.id);
    return startHand(playerOrder, null, config, 1, 0);
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) return "Spectators cannot act.";

    if (action.type === "next_hand") {
      if (state.phase !== "hand_over") return "Hand is not over.";
      return null;
    }

    if (action.type === "rebuy") {
      if (state.config.format !== "cash") return "Rebuys are only allowed in Cash Games.";
      if (state.phase !== "hand_over" && state.phase !== "match_over") {
        return "Rebuy between hands.";
      }
      const p = state.players[playerId];
      if (!p) return "Player not found.";
      if (p.stack >= state.config.startingStack) return "Stack is already at or above buy-in.";
      return null;
    }

    if (action.type === "toggle_show_cards") {
      if (state.phase !== "hand_over") return "Can only toggle show/muck at hand end.";
      return null;
    }

    if (action.type === "rabbit_hunt") {
      if (!state.config.rabbitHunting) return "Rabbit Hunting is disabled.";
      if (state.phase !== "hand_over" || !state.foldedOutWin || state.communityCards.length >= 5) {
        return "Rabbit Hunt only available after an uncontested fold before River.";
      }
      if (state.rabbitCards.length > 0) return "Already rabbit hunted.";
      return null;
    }

    if (action.type === "respond_run_it_twice") {
      if (state.phase !== "run_it_twice_vote") return "Not voting on Run It Twice.";
      if (!(playerId in state.runItTwiceVotes)) return "Only all-in players vote.";
      return null;
    }

    if (state.phase !== "playing" || state.currentTurnIndex === null) {
      return "Hand is not accepting betting actions.";
    }

    const turnPid = state.playerOrder[state.currentTurnIndex];
    if (turnPid !== playerId) return "Not your turn.";

    const p = state.players[playerId]!;
    const { callAmount, minRaiseTo, maxRaiseTo } = getRaiseBounds(state, playerId);

    switch (action.type) {
      case "fold":
        return null;
      case "check":
        return callAmount === 0 ? null : `Cannot check; must call ${callAmount}.`;
      case "call":
        return callAmount > 0 ? null : "Nothing to call; you can check.";
      case "all_in":
        return p.stack > 0 ? null : "Already all-in.";
      case "use_time_bank":
        return p.timeBankRemaining > 0 ? null : "No Time Bank remaining.";
      case "straddle":
        if (state.straddleEligiblePlayerId !== playerId || state.straddled) {
          return "Straddle not available right now.";
        }
        if (p.stack < state.currentBigBlind * 2) return "Not enough chips to straddle.";
        return null;
      case "bet":
      case "raise": {
        if (
          state.config.variant === "flhe" &&
          state.streetRaisesCount >= 4
        ) {
          return "Fixed-Limit cap (4 bets) reached for this street.";
        }
        const target = Math.floor(action.amount);
        if (!Number.isFinite(target) || target <= state.currentBet) {
          return "Bet/Raise amount must exceed current bet.";
        }
        const maxPossible = p.betThisStreet + p.stack;
        if (target > maxRaiseTo && target !== maxPossible) {
          return `Exceeds max allowed bet (${maxRaiseTo}).`;
        }
        if (target < minRaiseTo && target < maxPossible) {
          return `Minimum raise-to is ${minRaiseTo}.`;
        }
        return null;
      }
      default:
        return "Invalid Poker action.";
    }
  },

  applyAction(state, playerId, action): PokerMasterState {
    if (action.type === "next_hand") {
      return startHand(
        state.playerOrder,
        state.players,
        state.config,
        state.handNumber + 1,
        state.dealerIndex
      );
    }

    if (action.type === "rebuy") {
      const p = state.players[playerId]!;
      const topUp = action.amount
        ? Math.min(state.config.startingStack, p.stack + action.amount)
        : state.config.startingStack;
      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: { ...p, stack: topUp, busted: false }
        },
        lastEvent: `${playerId} topped up to ${topUp}.`
      };
    }

    if (action.type === "toggle_show_cards") {
      const p = state.players[playerId]!;
      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: { ...p, showCardsOverride: action.show }
        }
      };
    }

    if (action.type === "rabbit_hunt") {
      const needed = 5 - state.communityCards.length;
      const rabbitCards = state.deck.slice(0, needed);
      return {
        ...state,
        rabbitCards,
        lastEvent: `Rabbit Hunt: ${rabbitCards.join(" ")}`
      };
    }

    if (action.type === "use_time_bank") {
      const p = state.players[playerId]!;
      return {
        ...state,
        players: {
          ...state.players,
          [playerId]: { ...p, timeBankRemaining: 0 }
        },
        lastEvent: "Time Bank activated!"
      };
    }

    if (action.type === "respond_run_it_twice") {
      const nextVotes = { ...state.runItTwiceVotes, [playerId]: action.agree };
      const allVoted = Object.values(nextVotes).every((v) => v !== null);
      if (!allVoted) {
        return { ...state, runItTwiceVotes: nextVotes };
      }
      const unanimous = Object.values(nextVotes).every((v) => v === true);
      return resolveShowdown({ ...state, runItTwiceVotes: nextVotes }, unanimous);
    }

    const p = state.players[playerId]!;
    let nextPlayers = { ...state.players };
    let nextBet = state.currentBet;
    let nextInc = state.lastRaiseIncrement;
    let nextRaises = state.streetRaisesCount;
    let straddled = state.straddled;
    let event = state.lastEvent;

    if (action.type === "fold") {
      nextPlayers[playerId] = {
        ...p,
        folded: true,
        hasActedThisStreet: true,
        lastActionText: "Fold"
      };
      event = "Player folded.";
    } else if (action.type === "check") {
      nextPlayers[playerId] = {
        ...p,
        hasActedThisStreet: true,
        lastActionText: "Check"
      };
      event = "Check.";
    } else if (action.type === "call") {
      const callAmt = Math.min(p.stack, Math.max(0, state.currentBet - p.betThisStreet));
      const updated = postChips(p, callAmt);
      nextPlayers[playerId] = {
        ...updated,
        hasActedThisStreet: true,
        lastActionText: updated.allIn ? `All-In ${updated.betThisStreet}` : `Call ${callAmt}`
      };
      event = `Called ${callAmt}.`;
    } else if (action.type === "straddle") {
      const straddleAmt = state.currentBigBlind * 2 - p.betThisStreet;
      const updated = postChips(p, straddleAmt);
      nextPlayers[playerId] = {
        ...updated,
        hasActedThisStreet: false,
        lastActionText: `Straddle ${updated.betThisStreet}`
      };
      nextBet = updated.betThisStreet;
      nextInc = state.currentBigBlind;
      straddled = true;
      event = `UTG Straddle ${updated.betThisStreet}!`;
    } else if (action.type === "all_in" || action.type === "bet" || action.type === "raise") {
      const target =
        action.type === "all_in"
          ? p.betThisStreet + p.stack
          : Math.floor(action.amount);
      const delta = Math.max(0, target - p.betThisStreet);
      const updated = postChips(p, delta);
      const isRaise = updated.betThisStreet > state.currentBet;
      if (isRaise) {
        const inc = updated.betThisStreet - state.currentBet;
        if (inc >= state.lastRaiseIncrement) {
          nextInc = inc;
        }
        nextBet = updated.betThisStreet;
        nextRaises++;
        // Re-open action for other active players when bet increases
        for (const pid of state.playerOrder) {
          if (pid !== playerId && !nextPlayers[pid]!.folded && !nextPlayers[pid]!.allIn) {
            nextPlayers[pid] = { ...nextPlayers[pid]!, hasActedThisStreet: false };
          }
        }
      }
      nextPlayers[playerId] = {
        ...updated,
        hasActedThisStreet: true,
        lastActionText: updated.allIn
          ? `All-In ${updated.betThisStreet}`
          : state.currentBet === 0
            ? `Bet ${updated.betThisStreet}`
            : `Raise ${updated.betThisStreet}`
      };
      event = nextPlayers[playerId]!.lastActionText;
    }

    return advanceTurnOrStreet({
      ...state,
      players: nextPlayers,
      currentBet: nextBet,
      lastRaiseIncrement: nextInc,
      streetRaisesCount: nextRaises,
      straddled,
      straddleEligiblePlayerId: null,
      lastEvent: event
    });
  },

  onTimeout(state): PokerMasterState {
    if (state.phase === "hand_over") {
      return pokerModule.applyAction(state, state.playerOrder[0]!, { type: "next_hand" });
    }
    if (state.phase === "run_it_twice_vote") {
      const pending = Object.entries(state.runItTwiceVotes)
        .filter(([, v]) => v === null)
        .map(([pid]) => pid);
      let cur = state;
      for (const pid of pending) {
        cur = pokerModule.applyAction(cur, pid, { type: "respond_run_it_twice", agree: false });
      }
      return cur;
    }
    if (state.phase !== "playing" || state.currentTurnIndex === null) return state;

    const pid = state.playerOrder[state.currentTurnIndex]!;
    const { callAmount } = getRaiseBounds(state, pid);
    return pokerModule.applyAction(
      state,
      pid,
      callAmount === 0 ? { type: "check" } : { type: "fold" }
    );
  },

  sanitizeForPlayer(state, viewerId): PokerPublicState {
    const isEnd = state.phase === "hand_over" || state.phase === "match_over";
    const publicPlayers: Record<string, PokerPublicPlayer> = {};

    for (const pid of state.playerOrder) {
      const p = state.players[pid]!;
      const canSeeCards =
        pid === viewerId ||
        p.showCardsOverride ||
        (isEnd && p.revealedAtShowdown);
      publicPlayers[pid] = {
        playerId: p.playerId,
        stack: p.stack,
        betThisStreet: p.betThisStreet,
        totalCommitted: p.totalCommitted,
        folded: p.folded,
        allIn: p.allIn,
        busted: p.busted,
        hasActedThisStreet: p.hasActedThisStreet,
        lastActionText: p.lastActionText,
        holeCards: canSeeCards ? [...p.holeCards] : null,
        revealedAtShowdown: p.revealedAtShowdown,
        timeBankRemaining: p.timeBankRemaining
      };
    }

    const currentTurnPlayerId =
      state.currentTurnIndex !== null ? state.playerOrder[state.currentTurnIndex] ?? null : null;

    const viewer = state.players[viewerId];
    let callAmount = 0;
    let minRaiseTo = state.currentBet + state.currentBigBlind;
    let maxRaiseTo = state.currentBet + state.currentBigBlind;
    if (viewer && !viewer.folded && !viewer.allIn && state.phase === "playing") {
      const bounds = getRaiseBounds(state, viewerId);
      callAmount = bounds.callAmount;
      minRaiseTo = bounds.minRaiseTo;
      maxRaiseTo = bounds.maxRaiseTo;
    }

    let myHandStrengthLabel: string | null = null;
    if (
      state.config.showHandStrengthAid &&
      viewer &&
      viewer.holeCards.length > 0 &&
      !viewer.folded
    ) {
      const evaluated = evaluateBestHand(
        viewer.holeCards,
        state.communityCards,
        state.config.variant
      );
      myHandStrengthLabel = evaluated?.label ?? null;
    }

    return {
      phase: state.phase,
      config: state.config,
      handNumber: state.handNumber,
      street: state.street,
      currentSmallBlind: state.currentSmallBlind,
      currentBigBlind: state.currentBigBlind,
      dealerIndex: state.dealerIndex,
      smallBlindIndex: state.smallBlindIndex,
      bigBlindIndex: state.bigBlindIndex,
      currentTurnPlayerId,
      playerOrder: state.playerOrder,
      players: publicPlayers,
      communityCards: state.communityCards,
      secondBoardCards: state.secondBoardCards,
      rabbitCards: state.rabbitCards,
      potTotal: getPotTotal(state.players),
      sidePots: computeSidePots(state.playerOrder, state.players),
      currentBet: state.currentBet,
      minRaiseTo,
      maxRaiseTo,
      callAmount,
      myHandStrengthLabel,
      runItTwiceVotes: state.runItTwiceVotes,
      showdownWinners: state.showdownWinners,
      winningCardsHighlight: state.winningCardsHighlight,
      canRabbitHunt:
        state.config.rabbitHunting &&
        state.phase === "hand_over" &&
        state.foldedOutWin &&
        state.communityCards.length < 5 &&
        state.rabbitCards.length === 0,
      canStraddle:
        state.phase === "playing" &&
        state.straddleEligiblePlayerId === viewerId &&
        !state.straddled,
      matchWinnerIds: state.matchWinnerIds,
      lastEvent: state.lastEvent
    };
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase === "run_it_twice_vote") {
      return Object.entries(state.runItTwiceVotes)
        .filter(([, v]) => v === null)
        .map(([pid]) => pid);
    }
    if (state.phase === "playing" && state.currentTurnIndex !== null) {
      const pid = state.playerOrder[state.currentTurnIndex];
      return pid ? [pid] : [];
    }
    return [];
  },

  getBotAction(state, botId): PokerAction | null {
    if (state.phase === "run_it_twice_vote") {
      if (state.runItTwiceVotes[botId] === null) {
        return { type: "respond_run_it_twice", agree: true };
      }
      return null;
    }

    if (state.phase !== "playing" || state.currentTurnIndex === null) return null;
    if (state.playerOrder[state.currentTurnIndex] !== botId) return null;

    const p = state.players[botId]!;
    const { callAmount, minRaiseTo, maxRaiseTo } = getRaiseBounds(state, botId);
    const roll = cryptoRandomInt(100);

    if (callAmount === 0) {
      if (roll < 70 || minRaiseTo > maxRaiseTo || p.stack <= 0) {
        return { type: "check" };
      }
      if (state.config.variant === "flhe" && state.streetRaisesCount >= 4) {
        return { type: "check" };
      }
      return { type: "bet", amount: minRaiseTo };
    }

    // Facing a bet
    const pot = Math.max(1, getPotTotal(state.players));
    const potRatio = callAmount / pot;
    if (potRatio > 0.8 && roll < 55) {
      return { type: "fold" };
    }
    if (roll < 82 || minRaiseTo > maxRaiseTo || (state.config.variant === "flhe" && state.streetRaisesCount >= 4)) {
      return { type: "call" };
    }
    return { type: "raise", amount: minRaiseTo };
  },

  getBotDelayMs(state): number {
    if (state.street === "flop" || state.street === "turn" || state.street === "river") {
      return 2100;
    }
    return 1800;
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerIds;
  }
};

/**
 * Seats a newly added bot or spectator onto an in-progress Poker table.
 * They sit out the active street (if any) and receive cards automatically on the next hand.
 */
export function injectPokerPlayer(
  state: PokerMasterState,
  playerId: string
): PokerMasterState {
  if (state.playerOrder.includes(playerId) && state.players[playerId]) {
    return state;
  }
  const waitingNextHand = state.phase === "playing" || state.phase === "run_it_twice_vote";
  const nextPlayer: PokerPlayerState = {
    playerId,
    stack: state.config.startingStack,
    betThisStreet: 0,
    totalCommitted: 0,
    folded: waitingNextHand,
    allIn: false,
    busted: false,
    hasActedThisStreet: waitingNextHand,
    lastActionText: waitingNextHand ? "Next Hand" : null,
    holeCards: [],
    revealedAtShowdown: false,
    showCardsOverride: false,
    timeBankRemaining: state.config.timeBankSeconds
  };
  return {
    ...state,
    playerOrder: state.playerOrder.includes(playerId)
      ? state.playerOrder
      : [...state.playerOrder, playerId],
    players: {
      ...state.players,
      [playerId]: nextPlayer
    }
  };
}

/**
 * Safely retires a removed bot/player from an active Poker table without stalling the current hand.
 */
export function removePokerPlayer(
  state: PokerMasterState,
  playerId: string
): PokerMasterState {
  if (!state.players[playerId]) return state;
  let nextState = state;
  if (
    nextState.phase === "playing" &&
    nextState.currentTurnIndex !== null &&
    nextState.playerOrder[nextState.currentTurnIndex] === playerId
  ) {
    nextState = pokerModule.applyAction(nextState, playerId, { type: "fold" });
  }
  const existing = nextState.players[playerId];
  if (!existing) return nextState;
  return {
    ...nextState,
    players: {
      ...nextState.players,
      [playerId]: {
        ...existing,
        folded: true,
        busted: true,
        lastActionText: "Left"
      }
    }
  };
}
