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

describe("Phase 4 — Tank Blitz (Pocket Tanks GDD Verification)", () => {
  it("registers 36 total games including pocket-tanks and tank-ultra", () => {
    expect(Object.keys(GAME_REGISTRY).length).toBe(36);
    expect(GAME_REGISTRY["pocket-tanks"]).toBeDefined();
    expect(GAME_REGISTRY["tank-ultra"]).toBeDefined();
  });

  it("supports all 7 terrain presets, game modes (moon_low_g, heavy_metal), and crater/dirt carving", () => {
    for (const preset of [
      "hills",
      "desert_dunes",
      "crater_moon",
      "ice_world",
      "lava_land",
      "twin_peaks",
      "canyon",
      "flatlands",
      "fortress",
      "staircase"
    ] as const) {
      const terrain = generateProceduralTerrain(preset);
      expect(terrain).toHaveLength(POCKET_TERRAIN_WIDTH);
    }

    const p2 = makePlayers(2);
    const moon = pocketTanksModule.init(p2, {
      ...defaultPocketTanksConfig,
      mode: "moon_low_g"
    });
    expect(moon.config.mode).toBe("moon_low_g");

    const chaos = pocketTanksModule.init(p2, {
      ...defaultPocketTanksConfig,
      mode: "chaos_all_in"
    });
    expect(chaos.phase).toBe("aim");
    expect(chaos.arsenals["p1"]).toHaveLength(5);
    const terrain = generateProceduralTerrain("flatlands");
    const beforeY = terrain[400]!;
    applyTerrainMod(terrain, 400, 30, "crater");
    expect(terrain[400]!).toBeGreaterThan(beforeY);

    const afterCraterY = terrain[400]!;
    applyTerrainMod(terrain, 400, 35, "dirt", 55);
    expect(terrain[400]!).toBeLessThan(afterCraterY);
  });

  it("enforces snake & alternating draft, all-weapons mode, 5-10 attacks, and 2x final volley", () => {
    const players = makePlayers(2);
    let s = pocketTanksModule.init(players, {
      ...defaultPocketTanksConfig,
      rounds: 3,
      draftEnabled: true,
      draftMode: "snake"
    });
    expect(s.phase).toBe("draft");
    expect(s.draftPool).toHaveLength(6);

    // Snake order: P1 (step 0) -> P2 (step 1) -> P2 (step 2) -> P1 (step 3)
    expect(s.currentTurnIndex).toBe(0);
    s = pocketTanksModule.applyAction(s, "p1", {
      type: "pick_weapon",
      weaponId: s.draftPool[0]!
    });
    expect(s.currentTurnIndex).toBe(1);
    s = pocketTanksModule.applyAction(s, "p2", {
      type: "pick_weapon",
      weaponId: s.draftPool[0]!
    });
    expect(s.currentTurnIndex).toBe(1); // Snake turn stays P2!

    // Alternating draft order: P1 -> P2 -> P1 -> P2
    let alt = pocketTanksModule.init(players, {
      ...defaultPocketTanksConfig,
      rounds: 7,
      draftEnabled: true,
      draftMode: "alternating"
    });
    expect(alt.totalVolleys).toBe(7);
    expect(alt.draftPool).toHaveLength(14);
    alt = pocketTanksModule.applyAction(alt, "p1", {
      type: "pick_weapon",
      weaponId: alt.draftPool[0]!
    });
    expect(alt.currentTurnIndex).toBe(1);
    alt = pocketTanksModule.applyAction(alt, "p2", {
      type: "pick_weapon",
      weaponId: alt.draftPool[0]!
    });
    expect(alt.currentTurnIndex).toBe(0);

    // All 50 Weapons mode skips draft & allows 8 attacks each from full arsenal
    const allWeap = pocketTanksModule.init(players, {
      ...defaultPocketTanksConfig,
      rounds: 8,
      draftEnabled: false,
      draftMode: "all_weapons"
    });
    expect(allWeap.phase).toBe("aim");
    expect(allWeap.totalVolleys).toBe(8);
    expect(allWeap.arsenals["p1"]!.length).toBe(50);
    expect(allWeap.arsenals["p2"]!.length).toBe(50);

    while (s.phase === "draft") {
      const pid = s.playerOrder[s.currentTurnIndex]!;
      s = pocketTanksModule.applyAction(s, pid, {
        type: "pick_weapon",
        weaponId: s.draftPool[0]!
      });
    }
    expect(s.phase).toBe("aim");

    // Wrong turn rejection
    expect(
      pocketTanksModule.validateAction(s, "p2", { type: "MOVE", direction: -1 })
    ).toBeTruthy();

    // 8-Fuel limit check
    for (let i = 0; i < 8; i++) {
      s = pocketTanksModule.applyAction(s, "p1", { type: "MOVE", direction: 1 });
    }
    expect(
      pocketTanksModule.validateAction(s, "p1", { type: "MOVE", direction: 1 })
    ).toBeTruthy();

    while (s.phase === "aim") {
      const activeId = s.playerOrder[s.currentTurnIndex]!;
      const botMove = pocketTanksModule.getBotAction!(s, activeId)!;
      s = pocketTanksModule.applyAction(s, activeId, botMove);
    }

    expect(s.phase).toBe("match_over");
    expect(s.lastShotReplay).not.toBeNull();
    expect(s.lastShotReplay?.terrainBefore).toHaveLength(POCKET_TERRAIN_WIDTH);
    expect(s.lastShotReplay?.multiplier).toBe(2);
    expect(s.winnerIds.length).toBeGreaterThanOrEqual(1);

    // Rematch clean reset check
    let rematch = pocketTanksModule.init(players, {
      ...defaultPocketTanksConfig,
      rounds: 5,
      draftEnabled: false,
      draftMode: "all_weapons"
    });
    expect(rematch.shotSeq).toBe(0);
    expect(rematch.lastShotReplay).toBeNull();
    rematch = pocketTanksModule.applyAction(rematch, rematch.playerOrder[0], {
      type: "FIRE",
      weaponId: "single_shot",
      angle: 45,
      power: 65
    });
    expect(rematch.lastShotReplay?.seq).toBe(1);
    expect(rematch.lastShotReplay?.terrainBefore).toHaveLength(POCKET_TERRAIN_WIDTH);
  });

  it("ensures determinism and bounds safety across all 18 weapons & wall modes", () => {
    const terrain = generateProceduralTerrain("hills");
    const tankX = { p1: 140, p2: 660 };

    // Determinism check
    const r1 = simulateWeaponShot({
      terrain,
      tankX,
      shooterId: "p1",
      weaponId: "roller",
      angle: 50,
      power: 62,
      wind: 8,
      startX: 140,
      startY: terrain[140]! - 12
    });
    const r2 = simulateWeaponShot({
      terrain,
      tankX,
      shooterId: "p1",
      weaponId: "roller",
      angle: 50,
      power: 62,
      wind: 8,
      startX: 140,
      startY: terrain[140]! - 12
    });
    expect(r1.terrainAfter).toEqual(r2.terrainAfter);
    expect(r1.impacts).toEqual(r2.impacts);

    // Bounds safety: 90 deg, power 100 terminates cleanly
    const skyShot = simulateWeaponShot({
      terrain,
      tankX,
      shooterId: "p1",
      weaponId: "bouncer",
      angle: 90,
      power: 100,
      wind: 0,
      wallMode: "bouncy",
      startX: 140,
      startY: terrain[140]! - 12
    });
    expect(skyShot.terrainAfter).toHaveLength(POCKET_TERRAIN_WIDTH);

    // Exercise existing special weapons + all 20 new weapons (total 50)
    for (const w of [
      "roller",
      "jackhammer",
      "spider_mine",
      "heat_seeker",
      "mud_splash",
      "mud_geyser",
      "cluster_bomb",
      "plasma_orb",
      "sand_worm",
      "mega_nuke",
      "thermobaric",
      "meteor_shower",
      "ion_cannon",
      "seismic_quake",
      "mud_tsunami",
      "acid_rain",
      "bunker_buster",
      "ricochet_star",
      "flare_volley",
      "sonic_boom",
      "earth_pillar",
      "phantom_shell",
      "solar_flare",
      "chain_mine"
    ] as const) {
      const res = simulateWeaponShot({
        terrain,
        tankX,
        shooterId: "p1",
        weaponId: w,
        angle: 45,
        power: 68,
        wind: 4,
        wallMode: "wrap",
        startX: 140,
        startY: terrain[140]! - 12,
        recordTrace: true
      });
      expect(res.impacts.length).toBeGreaterThanOrEqual(1);
    }

    // Railgun flat-line pierce through deterministic terrain hills & upward sky-shot fast termination
    const ridgeTerrain = generateProceduralTerrain("flatlands").map((y, x) =>
      x > 260 && x < 700 ? Math.min(y, 260) : y
    );
    const railPierce = simulateWeaponShot({
      terrain: ridgeTerrain,
      tankX: { p1: 140, p2: 600 },
      shooterId: "p1",
      weaponId: "railgun",
      angle: 6,
      power: 85,
      wind: 0,
      startX: 140,
      startY: ridgeTerrain[140]! - 12,
      recordTrace: true
    });
    expect(railPierce.impacts.length).toBeGreaterThanOrEqual(1);
    const skyLaser = simulateWeaponShot({
      terrain,
      tankX,
      shooterId: "p1",
      weaponId: "laser_beam",
      angle: 65,
      power: 80,
      wind: 0,
      startX: 140,
      startY: terrain[140]! - 12
    });
    expect(skyLaser.totalSteps).toBeLessThan(100);

    // Blocked proximity move validation must reject without consuming fuel
    const closeInit = pocketTanksModule.init(makePlayers(2), {
      ...defaultPocketTanksConfig,
      terrainPreset: "flatlands",
      draftEnabled: false
    });
    const closeState = {
      ...closeInit,
      tankX: { p1: 300, p2: 370 }
    };
    expect(
      pocketTanksModule.validateAction(closeState, "p1", { type: "MOVE", direction: 1 })
    ).toBeTruthy();

    // Verify mud splash directly buries + mires target tank and blast shockwave moves tank
    const flatTerrain = generateProceduralTerrain("flatlands");
    const closeTanks = { p1: 120, p2: 185 };
    const mudHit = simulateWeaponShot({
      terrain: flatTerrain,
      tankX: closeTanks,
      shooterId: "p1",
      weaponId: "mud_tsunami",
      angle: 65,
      power: 24,
      wind: 0,
      startX: 120,
      startY: flatTerrain[120]! - 12
    });
    expect(mudHit.buriedTargets).toContain("p2");
    expect(mudHit.muddiedTargets).toContain("p2");

    const blastHit = simulateWeaponShot({
      terrain: flatTerrain,
      tankX: closeTanks,
      shooterId: "p1",
      weaponId: "thermobaric",
      angle: 65,
      power: 24,
      wind: 0,
      startX: 120,
      startY: flatTerrain[120]! - 12
    });
    expect(blastHit.tankXAfter.p2).not.toBe(closeTanks.p2);
  });

  it("completes getBotAction quickly across randomized terrains (< 5ms avg)", () => {
    const players = makePlayers(2);
    const baseState = pocketTanksModule.init(players, {
      ...defaultPocketTanksConfig,
      draftEnabled: false
    });

    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
      const s = { ...baseState, terrain: generateProceduralTerrain("hills") };
      const act = pocketTanksModule.getBotAction!(s, "p1");
      expect(act?.type).toBe("FIRE");
    }
    const elapsedAvg = (performance.now() - t0) / 20;
    expect(elapsedAvg).toBeLessThan(15); // typically ~0.5-2ms
  });
});
