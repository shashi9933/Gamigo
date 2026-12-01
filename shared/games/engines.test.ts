import { describe, expect, it } from "vitest";
import type { Player } from "../engine";
import {
  defaultWordleConfig,
  scoreGuess,
  validateHardMode,
  wordleModule
} from "./wordle/engine";
import { buildUnoDeck, defaultUnoConfig, unoModule } from "./uno/engine";
import {
  computeSidePots,
  defaultPokerConfig,
  pokerModule
} from "./poker/engine";
import { evaluateBestHand } from "./poker/evaluator";

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }).map((_, i) => ({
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

describe("Wordle Engine", () => {
  it("computes exact two-pass duplicate-letter marks", () => {
    // Solution: APPLE, Guess: PAPER -> P(present), A(present), P(correct), E(present), R(absent)
    expect(scoreGuess("PAPER", "APPLE")).toEqual([
      "present",
      "present",
      "correct",
      "present",
      "absent"
    ]);
    // Solution: ABBEY, Guess: BABES -> B(present), A(present), B(correct), E(correct), S(absent)
    expect(scoreGuess("BABES", "ABBEY")).toEqual([
      "present",
      "present",
      "correct",
      "correct",
      "absent"
    ]);
    // Extra duplicate in guess should be absent when solution only has 1 E
    expect(scoreGuess("SPEED", "ABIDE")).toEqual([
      "absent",
      "absent",
      "present",
      "absent",
      "present"
    ]);
  });

  it("enforces Hard Mode constraints", () => {
    const prev = [
      { word: "CRANE", marks: scoreGuess("CRANE", "STARE"), playerId: "p1" }
    ];
    expect(validateHardMode("SHOUT", prev)).not.toBeNull();
    expect(validateHardMode("STARE", prev)).toBeNull();
  });

  it("hides secret word and opponent letters via sanitizeForPlayer", () => {
    const players = makePlayers(2);
    let state = wordleModule.init(players, { ...defaultWordleConfig, mode: "race" });
    state = { ...state, secretWord: "APPLE" };
    state = wordleModule.applyAction(state, "p1", {
      type: "submit_guess",
      guess: "CRANE"
    });

    const p2View = wordleModule.sanitizeForPlayer(state, "p2");
    expect(p2View.revealedWord).toBeNull();
    expect(p2View.players["p1"]!.rows).toHaveLength(1);
    expect(p2View.players["p1"]!.ownGuesses).toBeUndefined();

    // Once p1 solves, p1 sees revealed word & round finishes
    state = wordleModule.applyAction(state, "p1", {
      type: "submit_guess",
      guess: "APPLE"
    });
    const endView = wordleModule.sanitizeForPlayer(state, "p2");
    expect(endView.revealedWord).toBe("APPLE");
    expect(endView.roundWinnerIds).toEqual(["p1"]);
  });
});

describe("UNO Engine", () => {
  it("builds standard 108-card deck and optional chaos cards", () => {
    expect(buildUnoDeck(false)).toHaveLength(108);
    expect(buildUnoDeck(true)).toHaveLength(114);
  });

  it("treats 2-player Reverse as Skip and hides opponent hands", () => {
    const players = makePlayers(2);
    let state = unoModule.init(players, defaultUnoConfig);
    state = {
      ...state,
      currentTurnIndex: 0,
      activeColor: "red",
      discardPile: [{ id: "top", color: "red", value: "5" }],
      hands: {
        p1: [
          { id: "r_rev", color: "red", value: "reverse" },
          { id: "r_2", color: "red", value: "2" }
        ],
        p2: [
          { id: "b_3", color: "blue", value: "3" },
          { id: "b_4", color: "blue", value: "4" }
        ]
      }
    };

    const p1View = unoModule.sanitizeForPlayer(state, "p1");
    expect(p1View.myHand).toHaveLength(2);
    expect(p1View.handCounts["p2"]).toBe(2);
    // @ts-expect-error verify private fields are not present
    expect(p1View.hands).toBeUndefined();

    state = unoModule.applyAction(state, "p1", { type: "play_card", cardId: "r_rev" });
    // In 2-player UNO, Reverse acts as Skip -> p1 keeps turn!
    expect(state.currentTurnIndex).toBe(0);
    // p1 dropped to 1 card without calling UNO -> catchable!
    expect(unoModule.validateAction(state, "p2", { type: "catch_uno", targetId: "p1" })).toBeNull();
    state = unoModule.applyAction(state, "p2", { type: "catch_uno", targetId: "p1" });
    expect(state.hands["p1"]).toHaveLength(3);
  });

  it("resolves Wild +4 bluff challenges accurately", () => {
    const players = makePlayers(2);
    let state = unoModule.init(players, defaultUnoConfig);
    state = {
      ...state,
      currentTurnIndex: 0,
      activeColor: "red",
      discardPile: [{ id: "top", color: "red", value: "5" }],
      hands: {
        p1: [
          { id: "w4", color: "wild", value: "wild4" },
          { id: "r_9", color: "red", value: "9" } // Bluff! p1 holds red
        ],
        p2: [
          { id: "b_3", color: "blue", value: "3" },
          { id: "b_4", color: "blue", value: "4" }
        ]
      }
    };

    state = unoModule.applyAction(state, "p1", {
      type: "play_card",
      cardId: "w4",
      chosenColor: "blue"
    });
    expect(state.pendingAction?.type).toBe("wild4_challenge");

    // p2 challenges -> catches p1 bluffing! p1 draws 4
    state = unoModule.applyAction(state, "p2", {
      type: "respond_wild4",
      accept: false
    });
    expect(state.hands["p1"]!.length).toBe(5);
    expect(state.hands["p2"]!.length).toBe(2);
  });
});

describe("Poker Engine", () => {
  it("uses Heads-Up Dealer = Small Blind rule and hides opponent hole cards", () => {
    const players = makePlayers(2);
    const state = pokerModule.init(players, defaultPokerConfig);
    expect(state.smallBlindIndex).toBe(state.dealerIndex);
    expect(state.bigBlindIndex).not.toBe(state.dealerIndex);
    expect(state.currentTurnIndex).toBe(state.dealerIndex);

    const p1View = pokerModule.sanitizeForPlayer(state, "p1");
    expect(p1View.players["p1"]!.holeCards).toHaveLength(2);
    expect(p1View.players["p2"]!.holeCards).toBeNull();
  });

  it("splits multi-way side pots accurately", () => {
    const players = makePlayers(3);
    const state = pokerModule.init(players, defaultPokerConfig);
    const customPlayers = {
      ...state.players,
      p1: { ...state.players["p1"]!, totalCommitted: 100, folded: false },
      p2: { ...state.players["p2"]!, totalCommitted: 300, folded: false },
      p3: { ...state.players["p3"]!, totalCommitted: 300, folded: false }
    };
    const pots = computeSidePots(["p1", "p2", "p3"], customPlayers);
    expect(pots).toEqual([
      { amount: 300, eligiblePlayerIds: ["p1", "p2", "p3"] },
      { amount: 400, eligiblePlayerIds: ["p2", "p3"] }
    ]);
  });

  it("evaluates PLO exact 2+3 and Short Deck Flush > Full House", () => {
    // PLO: 4 hearts in hand, 3 spades on board -> NOT a flush because must use exact 2 hole cards
    const ploHand = evaluateBestHand(
      ["Ah", "Kh", "Qh", "Jh"],
      ["As", "Ks", "Qs", "2d", "3c"],
      "plo"
    );
    expect(ploHand?.label).not.toContain("Flush");

    // Short Deck: Flush beats Full House
    const sdFlush = evaluateBestHand(["As", "Ks"], ["Qs", "9s", "6s", "7d", "8c"], "short_deck");
    const sdFullHouse = evaluateBestHand(
      ["Ah", "Ad"],
      ["Ac", "Kd", "Kc", "6s", "7s"],
      "short_deck"
    );
    expect(sdFlush!.score).toBeLessThan(sdFullHouse!.score);
  });
});
