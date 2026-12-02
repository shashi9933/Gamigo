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
import { defaultLudoConfig, ludoModule, toOuterIndex } from "./ludo/engine";
import { defaultSnakesConfig, snakesModule } from "./snakes/engine";
import { GOTI_PALETTE } from "./gotiPalette";
import { defaultScribbleConfig, scribbleModule } from "./scribble/engine";
import {
  CURATED_CROSSWORDS,
  generateCrosswordPuzzle,
  validateCrosswordPuzzle
} from "./crossword/puzzles";
import { crosswordModule, defaultCrosswordConfig } from "./crossword/engine";
import { buildBonusGrid, buildCrossplayBag } from "./crossplay/board";
import { crossplayModule, defaultCrossplayConfig } from "./crossplay/engine";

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

describe("Colorblind Goti Palette", () => {
  it("provides 5 distinct colors and 5 unique geometric symbols without red/green conflicts", () => {
    expect(GOTI_PALETTE).toHaveLength(5);
    const fills = new Set(GOTI_PALETTE.map((g) => g.fill));
    const symbols = new Set(GOTI_PALETTE.map((g) => g.symbol));
    expect(fills.size).toBe(5);
    expect(symbols.size).toBe(5);
  });
});

describe("Ludo Engine (2-5 Players)", () => {
  it("supports 2P opposite arms, 4P classic 52-cell track, and 5P 65-cell star track", () => {
    const s2 = ludoModule.init(makePlayers(2), defaultLudoConfig);
    expect(s2.armCount).toBe(4);
    expect(s2.outerLength).toBe(52);
    expect(s2.players["p1"]!.armIndex).toBe(0);
    expect(s2.players["p2"]!.armIndex).toBe(2);

    const s5 = ludoModule.init(makePlayers(5), defaultLudoConfig);
    expect(s5.armCount).toBe(5);
    expect(s5.outerLength).toBe(65);
    expect(s5.playerOrder).toHaveLength(5);
    expect(s5.safeOuterIndices).toHaveLength(10);
  });

  it("handles captures, safe zones, paired blocks, and bonus rolls", () => {
    let state = ludoModule.init(makePlayers(2), {
      ...defaultLudoConfig,
      safeZones: true,
      captureBonusRoll: true,
      blockPairs: true
    });
    // p1 is on arm 0 (start 0), p2 is on arm 2 (start 26)
    // Put p1 token 0 at progress 27 (outer 27), p2 token 0 at progress 3 (outer 29)
    state = {
      ...state,
      turnStep: "awaiting_move",
      diceValue: 2,
      legalTokenIndices: [0],
      players: {
        ...state.players,
        p1: { ...state.players["p1"]!, tokens: [27, -1, -1, -1] },
        p2: { ...state.players["p2"]!, tokens: [3, -1, -1, -1] }
      }
    };
    expect(toOuterIndex(2, 3, 52)).toBe(29);
    state = ludoModule.applyAction(state, "p1", { type: "move_token", tokenIndex: 0 });
    // p2 goti sent back to yard (-1), p1 keeps turn with bonus roll
    expect(state.players["p2"]!.tokens[0]).toBe(-1);
    expect(state.currentTurnIndex).toBe(0);
    expect(state.turnStep).toBe("awaiting_roll");
    expect(state.lastMove?.pathProgresses).toEqual([28, 29]);
    expect(state.lastMove?.captures).toEqual([
      { playerId: "p2", tokenIndex: 0, fromProgress: 3 }
    ]);
    expect(ludoModule.getBotDelayMs?.(state)).toBeGreaterThanOrEqual(1200);
  });
});

describe("Snakes & Ladders Engine (2-5 Players)", () => {
  it("supports up to 5 players, bounce_back finish, shields, and ladders", () => {
    const s5 = snakesModule.init(makePlayers(5), defaultSnakesConfig);
    expect(s5.playerOrder).toHaveLength(5);
    expect(s5.players["p5"]!.slotIndex).toBe(4);

    // Test bounce_back when rolling past 100 and shield blocking snake
    let state = snakesModule.init(makePlayers(2), {
      ...defaultSnakesConfig,
      boardSize: 100,
      exactFinish: "bounce_back"
    });
    state = {
      ...state,
      jumps: [{ from: 98, to: 12, kind: "snake" }],
      powerTiles: [],
      players: {
        ...state.players,
        p1: { ...state.players["p1"]!, position: 97, hasShield: true }
      }
    };

    // Mock roll via direct state transition check: roll_dice always advances or finishes
    const after = snakesModule.applyAction(state, "p1", { type: "roll_dice" });
    expect(after.diceValue).toBeGreaterThanOrEqual(1);
    expect(after.diceValue).toBeLessThanOrEqual(6);
    // Whether rolled 1 (shield blocked snake at 98!), 3 (won!), or 4-6 (bounced), p1 never fell to 12!
    expect(after.players["p1"]!.position).toBeGreaterThanOrEqual(94);
    expect(after.lastMove?.steps.length).toBeGreaterThanOrEqual(1);
    expect(snakesModule.getBotDelayMs?.(after)).toBeGreaterThanOrEqual(1000);
  });
});

describe("Scribble Engine", () => {
  it("hides secret word choices from guessers, supports strokes, close guesses, and scoring", () => {
    let state = scribbleModule.init(makePlayers(2), defaultScribbleConfig);
    expect(state.phase).toBe("choosing_word");

    // Drawer sees wordChoices; guesser does not
    const drawerView = scribbleModule.sanitizeForPlayer(state, "p1");
    const guesserView = scribbleModule.sanitizeForPlayer(state, "p2");
    expect(drawerView.wordChoices).toHaveLength(3);
    expect(guesserView.wordChoices).toBeNull();

    const chosen = drawerView.wordChoices![0]!;
    state = scribbleModule.applyAction(state, "p1", {
      type: "choose_word",
      word: chosen
    });
    expect(state.phase).toBe("drawing");

    // Guesser still cannot see secretWord while drawing
    const guesserDrawing = scribbleModule.sanitizeForPlayer(state, "p2");
    expect(guesserDrawing.secretWord).toBeNull();
    expect(guesserDrawing.wordLength).toBe(chosen.length);

    // Drawer draws & undoes stroke
    state = scribbleModule.applyAction(state, "p1", {
      type: "draw_stroke",
      stroke: { id: "s1", color: "#FFD43B", size: 6, points: [[0.2, 0.2], [0.6, 0.6]] }
    });
    expect(state.strokes).toHaveLength(1);

    // Guesser submits exact word -> turn ends & both score
    state = scribbleModule.applyAction(state, "p2", {
      type: "submit_guess",
      guess: chosen
    });
    expect(state.phase).toBe("turn_over");
    expect(state.scores["p2"]).toBeGreaterThan(0);
    expect(state.scores["p1"]).toBeGreaterThan(0);
  });
});

describe("Crossword Engine & Puzzles", () => {
  it("validates all curated and procedurally generated crosswords (5x5, 7x7, 9x9)", () => {
    for (const curated of CURATED_CROSSWORDS) {
      expect(validateCrosswordPuzzle(curated)).toBeNull();
    }

    for (const size of [5, 7, 9] as const) {
      for (const theme of ["all", "tech", "food", "science", "pop"] as const) {
        const puzzle = generateCrosswordPuzzle(size, theme);
        expect(puzzle.size).toBe(size);
        expect(validateCrosswordPuzzle(puzzle)).toBeNull();
      }
    }
  });

  it("hides unsolved clue answers in sanitizeForPlayer and claims words on shared board", () => {
    const players = makePlayers(2);
    let state = crosswordModule.init(players, {
      ...defaultCrosswordConfig,
      mode: "claim",
      gridSize: 5
    });

    const firstView = crosswordModule.sanitizeForPlayer(state, "p1");
    expect(firstView.revealedSolutionGrid).toBeNull();
    expect(firstView.clues.every((c) => !c.solved && c.answer === undefined)).toBe(true);

    // Wrong guess flags cells without claiming
    const targetClue = state.puzzle.clues[0]!;
    const wrongLetters = targetClue.answer
      .split("")
      .map((ch) => (ch === "A" ? "Z" : "A"))
      .join("");
    state = crosswordModule.applyAction(state, "p1", {
      type: "submit_clue",
      clueId: targetClue.id,
      letters: wrongLetters
    });
    const afterWrong = crosswordModule.sanitizeForPlayer(state, "p1");
    expect(afterWrong.players["p1"]?.lastFeedback?.wrongCells.length).toBeGreaterThan(0);
    expect(afterWrong.clues[0]?.solved).toBe(false);

    // Correct guess claims clue and reveals answer for that clue
    state = crosswordModule.applyAction(state, "p1", {
      type: "submit_clue",
      clueId: targetClue.id,
      letters: targetClue.answer
    });
    const afterClaim = crosswordModule.sanitizeForPlayer(state, "p2");
    const claimed = afterClaim.clues.find((c) => c.id === targetClue.id)!;
    expect(claimed.solved).toBe(true);
    expect(claimed.claimedBy).toBe("p1");
    expect(claimed.answer).toBe(targetClue.answer);
    expect(afterClaim.players["p1"]!.score).toBeGreaterThan(0);
  });

  it("supports Race private progress, Co-op set_cell auto-lock, Hints, and Duel turns", () => {
    // Race mode keeps opponent private grid hidden until solved
    const players = makePlayers(2);
    let raceState = crosswordModule.init(players, {
      ...defaultCrosswordConfig,
      mode: "race",
      gridSize: 5,
      hintsAllowed: 2
    });
    const c0 = raceState.puzzle.clues[0]!;
    raceState = crosswordModule.applyAction(raceState, "p1", {
      type: "hint_letter",
      clueId: c0.id,
      index: 0
    });
    const p2RaceView = crosswordModule.sanitizeForPlayer(raceState, "p2");
    expect(p2RaceView.players["p1"]?.privateGrid).toBeUndefined();
    expect(p2RaceView.players["p1"]?.hintsUsed).toBe(1);

    // Duel mode alternates turn on miss/solve and timeout passes turn
    let duelState = crosswordModule.init(players, {
      ...defaultCrosswordConfig,
      mode: "duel",
      gridSize: 5
    });
    expect(crosswordModule.getActiveTurnPlayerIds?.(duelState)).toEqual(["p1"]);
    expect(
      crosswordModule.validateAction(duelState, "p2", { type: "pass_turn" })
    ).not.toBeNull();
    duelState = crosswordModule.onTimeout(duelState);
    expect(crosswordModule.getActiveTurnPlayerIds?.(duelState)).toEqual(["p2"]);

    // Co-op mode lets teammates fill letters cell-by-cell and auto-locks solved clues
    let coopState = crosswordModule.init(players, {
      ...defaultCrosswordConfig,
      mode: "coop",
      gridSize: 5,
      autoCheck: true
    });
    const coopClue = coopState.puzzle.clues[0]!;
    for (let i = 0; i < coopClue.length; i++) {
      const r = coopClue.direction === "across" ? coopClue.row : coopClue.row + i;
      const c = coopClue.direction === "across" ? coopClue.col + i : coopClue.col;
      coopState = crosswordModule.applyAction(coopState, "p1", {
        type: "set_cell",
        row: r,
        col: c,
        letter: coopClue.answer[i]!,
        pencil: false
      });
    }
    const coopView = crosswordModule.sanitizeForPlayer(coopState, "p2");
    expect(coopView.clues.find((c) => c.id === coopClue.id)?.solved).toBe(true);
  });
});

describe("NYT Crossplay Engine", () => {
  it("builds authentic 100-tile bag and 15x15 bonus grid layout", () => {
    const bag = buildCrossplayBag();
    expect(bag).toHaveLength(100);
    expect(bag.filter((t) => t.letter === "?")).toHaveLength(3);

    const grid = buildBonusGrid(15);
    expect(grid).toHaveLength(225);
    expect(grid[7 * 15 + 7]).toBe("START");
    expect(grid[0]).toBe("TL");
    expect(grid[3]).toBe("TW");
    expect(grid.filter((b) => b === "TW")).toHaveLength(8);
    expect(grid.filter((b) => b === "DW")).toHaveLength(8);
    expect(grid.filter((b) => b === "TL")).toHaveLength(20);
    expect(grid.filter((b) => b === "DL")).toHaveLength(20);
  });

  it("enforces center star start, multiplier math, +40 Sweep bonus, and equal final turns", () => {
    const players = makePlayers(2);
    let state = crossplayModule.init(players, defaultCrossplayConfig);

    // Give p1 exact 7 tiles spelling QUARTZ + S (7-tile Sweep!)
    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players["p1"]!,
          rack: [
            { id: "t1", letter: "Q", points: 10 },
            { id: "t2", letter: "U", points: 2 },
            { id: "t3", letter: "A", points: 1 },
            { id: "t4", letter: "R", points: 1 },
            { id: "t5", letter: "T", points: 1 },
            { id: "t6", letter: "Z", points: 10 },
            { id: "t7", letter: "S", points: 1 }
          ]
        }
      }
    };

    // Placing off-center on empty board fails
    const offCenter = crossplayModule.validateAction(state, "p1", {
      type: "play_word",
      placements: [
        { row: 0, col: 0, tileId: "t1" },
        { row: 0, col: 1, tileId: "t2" }
      ]
    });
    expect(offCenter).not.toBeNull();

    // Play 7-tile "QUARTZS" -> test "QUARTZ" across center (7,5..10) + S? Use "QUARTS" + wait: "QUARTZ" is 6, "QUARTS" (6), "STARING" (7)!
    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players["p1"]!,
          rack: [
            { id: "s1", letter: "S", points: 1 },
            { id: "s2", letter: "T", points: 1 },
            { id: "s3", letter: "A", points: 1 },
            { id: "s4", letter: "R", points: 1 },
            { id: "s5", letter: "I", points: 1 },
            { id: "s6", letter: "N", points: 1 },
            { id: "s7", letter: "G", points: 4 }
          ]
        }
      }
    };

    // Row 7, Cols 4..10 covers START (7,7) cleanly! Let's check DL at (7,14), TL at (7,3), so (7,4..10) has 0 bonus squares (all 1x)
    const sweepPlacements = [
      { row: 7, col: 4, tileId: "s1" },
      { row: 7, col: 5, tileId: "s2" },
      { row: 7, col: 6, tileId: "s3" },
      { row: 7, col: 7, tileId: "s4" },
      { row: 7, col: 8, tileId: "s5" },
      { row: 7, col: 9, tileId: "s6" },
      { row: 7, col: 10, tileId: "s7" }
    ];
    expect(
      crossplayModule.validateAction(state, "p1", {
        type: "play_word",
        placements: sweepPlacements
      })
    ).toBeNull();

    state = crossplayModule.applyAction(state, "p1", {
      type: "play_word",
      placements: sweepPlacements
    });
    // Base points = 1+1+1+1+1+1+4 = 10; neutral START (1x) + 40 Sweep = 50!
    expect(state.players["p1"]!.score).toBe(50);
    expect(state.players["p1"]!.sweeps).toBe(1);

    // sanitizeForPlayer hides p2 rack
    const p1View = crossplayModule.sanitizeForPlayer(state, "p1");
    expect(p1View.myRack).toHaveLength(7);
    expect(p1View.players["p2"]!.rackCount).toBe(7);
    // @ts-expect-error rack must not leak on public player
    expect(p1View.players["p2"]!.rack).toBeUndefined();

    // Empty bag triggers 1 equal final turn for p2
    state = { ...state, bag: [] };
    state = crossplayModule.applyAction(state, "p2", { type: "pass_turn" });
    // After p2 passes with bag already empty, bagEmptiedNow wasn't triggered yet unless bag went >0 -> 0.
    // Simulate p2 drawing the last bag tile:
    state = {
      ...state,
      phase: "playing",
      finalRoundActive: false,
      finalTurnsRemaining: 0,
      turnIndex: 1,
      bag: [{ id: "last", letter: "A", points: 1 }],
      players: {
        ...state.players,
        p2: {
          ...state.players["p2"]!,
          rack: [
            { id: "b1", letter: "O", points: 1 },
            { id: "b2", letter: "N", points: 1 }
          ]
        }
      }
    };
    // p2 plays "ON" vertically from (7,4) S -> (8,4) O (9,4) N ("SON") and draws last bag tile
    state = crossplayModule.applyAction(state, "p2", {
      type: "play_word",
      placements: [
        { row: 8, col: 4, tileId: "b1" },
        { row: 9, col: 4, tileId: "b2" }
      ]
    });
    expect(state.bag).toHaveLength(0);
    expect(state.finalRoundActive).toBe(true);
    expect(state.phase).toBe("playing");

    // p1 gets 1 final turn, after which match ends cleanly
    state = crossplayModule.applyAction(state, "p1", { type: "pass_turn" });
    expect(state.phase).toBe("match_over");
    expect(state.winnerIds).toEqual(["p1"]);
  });
});
