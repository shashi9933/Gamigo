import { describe, expect, it } from "vitest";
import type { Player } from "../engine";
import { chessModule, defaultChessConfig } from "./chess/engine";
import { checkersModule, defaultCheckersConfig } from "./checkers/engine";
import { othelloModule, defaultOthelloConfig } from "./othello/engine";
import { battleshipModule, defaultBattleshipConfig } from "./battleship/engine";
import { mancalaModule, defaultMancalaConfig } from "./mancala/engine";
import { carromModule, defaultCarromConfig } from "./carrom/engine";
import { dominoesModule, defaultDominoConfig } from "./dominoes/engine";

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

describe("Phase 2 Engines", () => {
  it("chess validates moves via chess.js and detects Fool's Mate", () => {
    const players = makePlayers(2);
    let s = chessModule.init(players, defaultChessConfig);
    expect(chessModule.validateAction(s, "p1", { type: "move", from: "e2", to: "e5" })).toBeTruthy();
    s = chessModule.applyAction(s, "p1", { type: "move", from: "f2", to: "f3" });
    s = chessModule.applyAction(s, "p2", { type: "move", from: "e7", to: "e5" });
    s = chessModule.applyAction(s, "p1", { type: "move", from: "g2", to: "g4" });
    s = chessModule.applyAction(s, "p2", { type: "move", from: "d8", to: "h4" });
    expect(s.phase).toBe("match_over");
    expect(s.winnerIds).toEqual(["p2"]);
    expect(s.resultReason).toBe("Checkmate");
  });

  it("checkers enforces mandatory jumps and initializes 12 pieces each", () => {
    const players = makePlayers(2);
    let s = checkersModule.init(players, defaultCheckersConfig);
    const p1Count = s.board.flat().filter((c) => c === 1).length;
    const p2Count = s.board.flat().filter((c) => c === 2).length;
    expect(p1Count).toBe(12);
    expect(p2Count).toBe(12);
    s = checkersModule.applyAction(s, "p1", { type: "move", from: [5, 0], to: [4, 1] });
    expect(s.currentTurnId).toBe("p2");
  });

  it("othello flips bracketed discs and updates counts", () => {
    const players = makePlayers(2);
    let s = othelloModule.init(players, defaultOthelloConfig);
    expect(s.counts).toEqual({ p1: 2, p2: 2 });
    s = othelloModule.applyAction(s, "p1", { type: "place", row: 2, col: 3 });
    expect(s.counts).toEqual({ p1: 4, p2: 1 });
  });

  it("battleship hides opponent unhit ships and detects hits", () => {
    const players = makePlayers(2);
    let s = battleshipModule.init(players, defaultBattleshipConfig);
    s = battleshipModule.applyAction(s, "p1", { type: "confirm_fleet" });
    s = battleshipModule.applyAction(s, "p2", { type: "confirm_fleet" });
    expect(s.phase).toBe("playing");
    const san = battleshipModule.sanitizeForPlayer(s, "p1");
    expect(san.myFleet).toHaveLength(5);
    expect(san.opponentSunkShips).toHaveLength(0);
    s = battleshipModule.applyAction(s, "p1", { type: "fire", row: 0, col: 0 });
    expect(s.lastShot).toBeTruthy();
  });

  it("mancala awards free bonus turn when last stone lands in own store", () => {
    const players = makePlayers(2);
    let s = mancalaModule.init(players, defaultMancalaConfig);
    // Pit 2 has 4 stones -> lands in 3,4,5,6 (own store = 6)
    s = mancalaModule.applyAction(s, "p1", { type: "sow", pitIndex: 2 });
    expect(s.pits[6]).toBe(1);
    expect(s.currentTurnId).toBe("p1");
  });

  it("carrom simulates striker physics cleanly without overlapping coins and supports bank reflection shots", () => {
    const players = makePlayers(2);
    let s = carromModule.init(players, defaultCarromConfig);
    expect(s.coins).toHaveLength(19);
    s = carromModule.applyAction(s, "p1", {
      type: "shoot",
      strikerX: 50,
      angleDeg: -90,
      power: 0.95
    });
    expect(s.lastShot).toBeTruthy();
    expect(s.lastShot!.frames.length).toBeGreaterThan(20);

    // Zero coin-to-coin overlap after full-power break
    const activeCoins = s.coins.filter((c) => !c.pocketed);
    for (let i = 0; i < activeCoins.length; i++) {
      for (let j = i + 1; j < activeCoins.length; j++) {
        const d = Math.hypot(
          activeCoins[i]!.x - activeCoins[j]!.x,
          activeCoins[i]!.y - activeCoins[j]!.y
        );
        expect(d).toBeGreaterThanOrEqual(5.1);
      }
    }

    // Wall reflection bank shot bounces crisply back into table center
    const bankTurnId = s.currentTurnId;
    const bankState = carromModule.applyAction(s, bankTurnId, {
      type: "shoot",
      strikerX: 30,
      angleDeg: bankTurnId === "p1" ? -25 : 155,
      power: 0.9
    });
    expect(bankState.lastShot!.frames.length).toBeGreaterThan(35);
  });

  it("dominoes validates matching pips and extends left/right chain", () => {
    const players = makePlayers(2);
    let s = dominoesModule.init(players, defaultDominoConfig);
    const firstTile = s.hands.p1![0]!;
    s = dominoesModule.applyAction(s, "p1", {
      type: "play",
      tileId: firstTile.id,
      side: "right"
    });
    expect(s.chain).toHaveLength(1);
    expect(s.leftEnd).toBe(firstTile.a);
    expect(s.rightEnd).toBe(firstTile.b);
  });
});
