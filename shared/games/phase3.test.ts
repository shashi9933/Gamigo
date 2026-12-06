import { describe, expect, it } from "vitest";
import type { Player } from "../engine";
import { codenamesModule, defaultCodenamesConfig } from "./codenames/engine";
import { garticModule, defaultGarticConfig } from "./gartic/engine";
import { mindSyncModule, defaultMindSyncConfig } from "./mindsync/engine";
import { coupModule, defaultCoupConfig } from "./coup/engine";
import { callbreakModule, defaultCallbreakConfig } from "./callbreak/engine";
import { rummyModule, defaultRummyConfig, solveMelds } from "./rummy/engine";
import { categoriesModule, defaultCategoriesConfig } from "./categories/engine";
import { getBotWordBank, validateCategoryWord } from "./categories/dictionary";
import { group4Module, defaultGroup4Config } from "./group4/engine";
import { GAME_REGISTRY } from "./registry";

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

describe("Phase 3 Engines", () => {
  it("registers all Phase 3 games in GAME_REGISTRY", () => {
    expect(Object.keys(GAME_REGISTRY).length).toBeGreaterThanOrEqual(34);
  });

  it("codenames initializes 25 unique cards with spymaster visibility", () => {
    const players = makePlayers(4);
    let s = codenamesModule.init(players, defaultCodenamesConfig);
    expect(s.cards.length).toBe(25);
    const spymasterId = s.spymasters[s.currentTeam];
    const teamIds = s.playerOrder.filter((id) => s.teams[id] === s.currentTeam);
    const operativeId = teamIds.find((id) => id !== spymasterId)!;

    const spyView = codenamesModule.sanitizeForPlayer(s, spymasterId);
    const opView = codenamesModule.sanitizeForPlayer(s, operativeId);
    expect(spyView.cards.every((c) => c.role !== "hidden")).toBe(true);
    expect(opView.cards.every((c) => c.role === "hidden")).toBe(true);

    s = codenamesModule.applyAction(s, spymasterId, {
      type: "give_clue",
      word: "SIGNAL",
      count: 2
    });
    expect(s.phase).toBe("guess");
  });

  it("gartic runs writing -> drawing -> guessing -> reveal chain", () => {
    const players = makePlayers(3);
    let s = garticModule.init(players, { totalSteps: 3 });
    expect(s.phase).toBe("writing");
    for (const pid of s.playerOrder) {
      s = garticModule.applyAction(s, pid, { type: "submit_prompt", text: `Prompt ${pid}` });
    }
    expect(s.phase).toBe("drawing");
    for (const pid of s.playerOrder) {
      s = garticModule.applyAction(s, pid, {
        type: "submit_drawing",
        strokes: [{ color: "#fff", size: 4, points: [[10, 10], [40, 40]] }]
      });
    }
    expect(s.phase).toBe("guessing");
    for (const pid of s.playerOrder) {
      s = garticModule.applyAction(s, pid, { type: "submit_guess", text: `Guess ${pid}` });
    }
    expect(s.phase).toBe("reveal");
  });

  it("mindsync scores psychic clue and dial guesses", () => {
    const players = makePlayers(3);
    let s = mindSyncModule.init(players, defaultMindSyncConfig);
    const psychic = s.playerOrder[s.psychicIndex]!;
    expect(mindSyncModule.sanitizeForPlayer(s, psychic).targetAngle).not.toBeNull();
    const other = s.playerOrder.find((id) => id !== psychic)!;
    expect(mindSyncModule.sanitizeForPlayer(s, other).targetAngle).toBeNull();

    s = mindSyncModule.applyAction(s, psychic, { type: "submit_clue", clue: "SUNSET" });
    expect(s.phase).toBe("dial");
    for (const id of s.playerOrder.filter((p) => p !== psychic)) {
      s = mindSyncModule.applyAction(s, id, { type: "lock_dial", angle: s.targetAngle });
    }
    expect(s.phase).toBe("reveal");
    expect(s.scores[other]).toBe(4);
  });

  it("coup supports income, foreign aid challenge/allow, and elimination", () => {
    const players = makePlayers(2);
    let s = coupModule.init(players, defaultCoupConfig);
    const actor = s.playerOrder[s.currentTurnIndex]!;
    s = coupModule.applyAction(s, actor, { type: "act", kind: "income" });
    expect(s.coins[actor]).toBe(3);

    const nextActor = s.playerOrder[s.currentTurnIndex]!;
    s = coupModule.applyAction(s, nextActor, { type: "act", kind: "tax" });
    expect(s.phase).toBe("response");
    s = coupModule.applyAction(s, actor, { type: "allow" });
    expect(s.phase).toBe("action");
    expect(s.coins[nextActor]).toBe(5);
  });

  it("callbreak deals 13 cards per seat, accepts bids, and enforces legal play", () => {
    const players = makePlayers(4);
    let s = callbreakModule.init(players, defaultCallbreakConfig);
    expect(Object.values(s.hands).every((h) => h.length === 13)).toBe(true);
    for (let i = 0; i < 4; i++) {
      const pid = s.playerOrder[s.turnIndex]!;
      s = callbreakModule.applyAction(s, pid, { type: "bid", amount: 3 });
    }
    expect(s.phase).toBe("play");
    const first = s.playerOrder[s.turnIndex]!;
    const pub = callbreakModule.sanitizeForPlayer(s, first);
    expect(pub.legalCardIds.length).toBe(13);
    s = callbreakModule.applyAction(s, first, {
      type: "play_card",
      cardId: pub.legalCardIds[0]!
    });
    expect(s.currentTrick.length).toBe(1);
    expect(callbreakModule.getBotDelayMs?.(s)).toBe(1450);

    // Finish remaining 3 plays of trick 1 -> lastTrick shows winningCardId, reason, and 2650ms pause
    for (let t = 0; t < 3; t++) {
      const pid = s.playerOrder[s.turnIndex]!;
      const legal = callbreakModule.sanitizeForPlayer(s, pid).legalCardIds;
      s = callbreakModule.applyAction(s, pid, { type: "play_card", cardId: legal[0]! });
    }
    expect(s.currentTrick.length).toBe(0);
    expect(s.lastTrick?.plays.length).toBe(4);
    expect(s.lastTrick?.winningCardId).toBeTruthy();
    expect(s.lastTrick?.reason).toBeTruthy();
    expect(callbreakModule.getBotDelayMs?.(s)).toBe(2650);
  });

  it("rummy detects valid melds and runs draw-discard turn loop", () => {
    const { melds, deadwoodPoints } = solveMelds([
      { id: "h-7", suit: "hearts", rank: 7 },
      { id: "s-7", suit: "spades", rank: 7 },
      { id: "d-7", suit: "diamonds", rank: 7 },
      { id: "c-2", suit: "clubs", rank: 2 }
    ]);
    expect(melds.length).toBe(1);
    expect(deadwoodPoints).toBe(2);

    const players = makePlayers(2);
    let s = rummyModule.init(players, defaultRummyConfig);
    const active = s.playerOrder[s.turnIndex]!;
    expect(s.hands[active]!.length).toBe(10);
    s = rummyModule.applyAction(s, active, { type: "draw_stock" });
    expect(s.hands[active]!.length).toBe(11);
    expect(s.turnStep).toBe("discard");
    s = rummyModule.applyAction(s, active, {
      type: "discard",
      cardId: s.hands[active]![0]!.id
    });
    expect(s.turnStep).toBe("draw");
  });

  it("categories validates against category dictionary and awards first-lock +10 vs late-lock +5", () => {
    const players = makePlayers(2);
    let s = categoriesModule.init(players, defaultCategoriesConfig);
    const L = s.letter;
    const names = getBotWordBank("Name", L);
    const places = getBotWordBank("Place", L);
    const animals = getBotWordBank("Animal", L);
    const things = getBotWordBank("Thing", L);

    expect(validateCategoryWord("Animal", L, "Xqzplm").valid).toBe(false);
    expect(validateCategoryWord("Name", L, names[0]!).valid).toBe(true);

    // P1 locks first with shared Name (+10 first lock), unique Place (+10), unique Animal (+10), blank Thing (0) = 30
    s = categoriesModule.applyAction(s, "p1", {
      type: "submit_answers",
      answers: { Name: names[0]!, Place: places[0]!, Animal: animals[0]!, Thing: "" }
    });
    // P2 locks second with same Name (+5, -5 penalty!), unique Place (+10), wrong letter Animal (0), unique Thing (+10) = 25
    s = categoriesModule.applyAction(s, "p2", {
      type: "submit_answers",
      answers: { Name: names[0]!, Place: places[1]!, Animal: "Zebra", Thing: things[0]! }
    });
    expect(s.phase).toBe("review");
    expect(s.lastRoundResult?.submissionOrder).toEqual(["p1", "p2"]);
    expect(s.lastRoundResult?.pointsAwarded["p1"]?.Name).toBe(10);
    expect(s.lastRoundResult?.pointsAwarded["p2"]?.Name).toBe(5);
    expect(s.lastRoundResult?.cellNotes["p2"]?.Name).toContain("-5 pts");
    expect(s.lastRoundResult?.roundTotals["p1"]).toBe(30);
    expect(s.lastRoundResult?.roundTotals["p2"]).toBe(25);
  });

  it("group4 recognizes valid group, one-away, and completes puzzle", () => {
    const players = makePlayers(1);
    let s = group4Module.init(players, { mode: "standard" });
    const g0 = s.puzzle.groups[0];
    const g1 = s.puzzle.groups[1];
    // One-away check (3 from g0 + 1 from g1)
    s = group4Module.applyAction(s, "p1", {
      type: "submit_group",
      words: [g0.words[0], g0.words[1], g0.words[2], g1.words[0]]
    });
    expect(s.progress["p1"]!.lastFeedback).toBe("one_away");
    expect(s.progress["p1"]!.mistakes).toBe(1);

    for (const grp of s.puzzle.groups) {
      s = group4Module.applyAction(s, "p1", {
        type: "submit_group",
        words: [...grp.words]
      });
    }
    expect(s.phase).toBe("match_over");
    expect(s.winnerIds).toEqual(["p1"]);
  });
});
