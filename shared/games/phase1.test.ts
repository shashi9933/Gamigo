import { describe, expect, it } from "vitest";
import type { Player } from "../engine";
import { connect4Module, defaultConnect4Config } from "./connect4/engine";
import { tictactoeModule, defaultTicTacToeConfig } from "./tictactoe/engine";
import { dotsModule, defaultDotsConfig } from "./dots/engine";
import { rpsModule, defaultRpsConfig } from "./rps/engine";
import { bluffModule, defaultBluffConfig } from "./bluff/engine";
import {
  defaultTeenPattiConfig,
  evaluateTeenPattiHand,
  teenpattiModule
} from "./teenpatti/engine";
import {
  blackjackModule,
  defaultBlackjackConfig,
  scoreBlackjackHand
} from "./blackjack/engine";

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatar: "😎",
    color: "#6366f1",
    isHost: i === 0,
    isBot: false,
    isSpectator: false,
    connected: true,
    botTakeover: false,
    score: 0,
    wins: 0,
    gamesPlayed: 0
  }));
}

describe("Phase 1 Engines", () => {
  it("connect4 detects horizontal 4-in-a-row win", () => {
    const players = makePlayers(2);
    let state = connect4Module.init(players, { bestOf: 1 });
    for (let col = 0; col < 3; col++) {
      state = connect4Module.applyAction(state, "p1", { type: "drop", col });
      state = connect4Module.applyAction(state, "p2", { type: "drop", col });
    }
    state = connect4Module.applyAction(state, "p1", { type: "drop", col: 3 });
    expect(state.phase).toBe("match_over");
    expect(state.matchWinnerId).toBe("p1");
    expect(state.winningCells).toHaveLength(4);
  });

  it("tictactoe enforces ultimate sub-board routing and detects wins", () => {
    const players = makePlayers(2);
    let state = tictactoeModule.init(players, { mode: "ultimate", bestOf: 1 });
    state = tictactoeModule.applyAction(state, "p1", {
      type: "place",
      boardIndex: 0,
      cellIndex: 4
    });
    expect(state.forcedBoard).toBe(4);
    expect(
      tictactoeModule.validateAction(state, "p2", {
        type: "place",
        boardIndex: 1,
        cellIndex: 0
      })
    ).toBeTruthy();
    expect(
      tictactoeModule.validateAction(state, "p2", {
        type: "place",
        boardIndex: 4,
        cellIndex: 0
      })
    ).toBeNull();
  });

  it("dots grants bonus turn on closing a box", () => {
    const players = makePlayers(2);
    let state = dotsModule.init(players, defaultDotsConfig);
    state = dotsModule.applyAction(state, "p1", { type: "claim_edge", kind: "h", row: 0, col: 0 });
    state = dotsModule.applyAction(state, "p2", { type: "claim_edge", kind: "h", row: 1, col: 0 });
    state = dotsModule.applyAction(state, "p1", { type: "claim_edge", kind: "v", row: 0, col: 0 });
    state = dotsModule.applyAction(state, "p2", { type: "claim_edge", kind: "v", row: 0, col: 1 });
    expect(state.scores.p2).toBe(1);
    expect(state.currentTurnId).toBe("p2");
  });

  it("rps hides secret throws until all players pick then resolves winner", () => {
    const players = makePlayers(2);
    let state = rpsModule.init(players, { ...defaultRpsConfig, targetWins: 1 });
    state = rpsModule.applyAction(state, "p1", { type: "pick", move: "rock" });
    const pubForP2 = rpsModule.sanitizeForPlayer(state, "p2");
    expect(pubForP2.revealedPicks).toEqual({});
    expect(pubForP2.myPick).toBeNull();

    state = rpsModule.applyAction(state, "p2", { type: "pick", move: "scissors" });
    expect(state.phase).toBe("match_over");
    expect(state.matchWinnerIds).toEqual(["p1"]);
  });

  it("bluff detects false claims on call_bluff and awards pile", () => {
    const players = makePlayers(2);
    let state = bluffModule.init(players, defaultBluffConfig);
    const p1Cards = state.hands.p1!;
    const falseCard = p1Cards.find((c) => c[0] !== "K") ?? p1Cards[0]!;
    const honestRank = falseCard[0] === "K" ? "2" : "K";

    state = bluffModule.applyAction(state, "p1", {
      type: "play_cards",
      cards: [falseCard],
      claimedRank: honestRank
    });
    const pubForP2 = bluffModule.sanitizeForPlayer(state, "p2");
    expect(pubForP2.lastPlay?.canChallenge).toBe(true);

    const beforeCount = state.hands.p1!.length;
    state = bluffModule.applyAction(state, "p2", { type: "call_bluff" });
    expect(state.lastChallenge?.caughtBluffing).toBe(true);
    expect(state.hands.p1!.length).toBe(beforeCount + 1);
  });

  it("teenpatti ranks Trail > Pure Sequence > Sequence > Color > Pair > High Card", () => {
    const trail = evaluateTeenPattiHand(["As", "Ah", "Ad"]).score;
    const pure = evaluateTeenPattiHand(["Qs", "Ks", "As"]).score;
    const seq = evaluateTeenPattiHand(["As", "2h", "3d"]).score;
    const color = evaluateTeenPattiHand(["2h", "7h", "Jh"]).score;
    const pair = evaluateTeenPattiHand(["9s", "9d", "4c"]).score;
    const high = evaluateTeenPattiHand(["As", "Jd", "4c"]).score;

    expect(trail).toBeGreaterThan(pure);
    expect(pure).toBeGreaterThan(seq);
    expect(seq).toBeGreaterThan(color);
    expect(color).toBeGreaterThan(pair);
    expect(pair).toBeGreaterThan(high);

    const players = makePlayers(2);
    const tpState = teenpattiModule.init(players, defaultTeenPattiConfig);
    const san = teenpattiModule.sanitizeForPlayer(tpState, "p1");
    expect(san.players.p1!.cards).toEqual([null, null, null]);
    expect(san.players.p2!.cards).toEqual([null, null, null]);
  });

  it("blackjack hides dealer hole card during playing and scores hands accurately", () => {
    expect(scoreBlackjackHand(["As", "Kh"])).toEqual({ total: 21, isBlackjack: true, isBust: false });
    expect(scoreBlackjackHand(["As", "7h", "9d"]).total).toBe(17);
    expect(scoreBlackjackHand(["Ks", "Qh", "5d"]).isBust).toBe(true);

    const players = makePlayers(1);
    let state = blackjackModule.init(players, defaultBlackjackConfig);
    state = blackjackModule.applyAction(state, "p1", { type: "place_bet", amount: 100 });
    expect(state.phase === "playing" || state.phase === "round_over").toBe(true);
    const san = blackjackModule.sanitizeForPlayer(state, "p1");
    if (state.phase === "playing") {
      expect(san.dealerCards[1]).toBeNull();
    }
  });
});
