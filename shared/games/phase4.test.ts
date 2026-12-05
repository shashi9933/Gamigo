import { describe, expect, it } from "vitest";
import type { Player } from "../engine";
import {
  defaultPocketTanksConfig,
  pocketTanksModule
} from "./pocket-tanks/engine";
import {
  applyTerrainMod,
  generateProceduralTerrain,
  simulateWeaponShot
} from "./pocket-tanks/physics";
import { POCKET_TERRAIN_WIDTH } from "./pocket-tanks/types";
import { GAME_REGISTRY } from "./registry";

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Commander ${i + 1}`,
    avatar: "🫡",
    color: "#38bdf8",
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

describe("Phase 4 — Tank Blitz (Pocket Tanks)", () => {
  it("registers 35 total games including pocket-tanks", () => {
    expect(Object.keys(GAME_REGISTRY).length).toBe(35);
    expect(GAME_REGISTRY["pocket-tanks"]).toBeDefined();
  });

  it("generates deterministic 800-point heightmap and supports craters and dirt mounds", () => {
    const terrain = generateProceduralTerrain();
    expect(terrain).toHaveLength(POCKET_TERRAIN_WIDTH);
    const beforeY = terrain[400]!;
    applyTerrainMod(terrain, 400, 30, "crater");
    expect(terrain[400]!).toBeGreaterThan(beforeY);

    const afterCraterY = terrain[400]!;
    applyTerrainMod(terrain, 400, 35, "dirt", 55);
    expect(terrain[400]!).toBeLessThan(afterCraterY);
  });

  it("runs draft phase, 4-move limit, deterministic ballistic shot, and match completion", () => {
    const players = makePlayers(2);
    let s = pocketTanksModule.init(players, { rounds: 3, draftEnabled: true });
    expect(s.phase).toBe("draft");
    expect(s.draftPool).toHaveLength(6);

    while (s.phase === "draft") {
      const pid = s.playerOrder[s.currentTurnIndex]!;
      s = pocketTanksModule.applyAction(s, pid, {
        type: "pick_weapon",
        weaponId: s.draftPool[0]!
      });
    }
    expect(s.phase).toBe("aim");
    expect(s.arsenals["p1"]).toHaveLength(3);
    expect(s.arsenals["p2"]).toHaveLength(3);

    // Move limit enforcement (4 moves max)
    for (let i = 0; i < 4; i++) {
      s = pocketTanksModule.applyAction(s, "p1", { type: "MOVE", direction: 1 });
    }
    expect(
      pocketTanksModule.validateAction(s, "p1", { type: "MOVE", direction: 1 })
    ).toBeTruthy();

    // Deterministic FIRE + AI Bot response through all 3 volleys
    while (s.phase === "aim") {
      const activeId = s.playerOrder[s.currentTurnIndex]!;
      const botMove = pocketTanksModule.getBotAction!(s, activeId)!;
      expect(botMove.type).toBe("FIRE");
      s = pocketTanksModule.applyAction(s, activeId, botMove);
    }

    expect(s.phase).toBe("match_over");
    expect(s.lastShotReplay).not.toBeNull();
    expect(s.winnerIds.length).toBeGreaterThanOrEqual(1);
  });

  it("simulates dirt_mover, digger, sniper, and three_shot without errors", () => {
    const terrain = generateProceduralTerrain();
    const tankX = { p1: 140, p2: 660 };
    for (const weaponId of ["sniper", "three_shot", "digger", "dirt_mover", "napalm", "air_strike"] as const) {
      const res = simulateWeaponShot({
        terrain,
        tankX,
        shooterId: "p1",
        weaponId,
        angle: 48,
        power: weaponId === "sniper" ? 46 : 62,
        wind: 5,
        startX: 140,
        startY: terrain[140]! - 12,
        recordTrace: true
      });
      expect(res.terrainAfter).toHaveLength(800);
      expect(res.impacts.length).toBeGreaterThanOrEqual(1);
    }
  });
});
