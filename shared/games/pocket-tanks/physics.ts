import { cryptoRandomInt } from "../../random";
import {
  POCKET_TERRAIN_HEIGHT,
  POCKET_TERRAIN_WIDTH,
  type PocketShotImpact,
  type PocketWeaponDef,
  type PocketWeaponId
} from "./types";

export const GRAVITY = 320;
export const DT = 1 / 60;
export const TANK_HIT_RADIUS = 20;

export const POCKET_WEAPONS: Record<PocketWeaponId, PocketWeaponDef> = {
  single_shot: {
    id: "single_shot",
    name: "Single Shot",
    shortDesc: "Reliable standard artillery shell",
    damage: 30,
    radius: 28,
    color: "#FDE047",
    badge: "CLASSIC"
  },
  three_shot: {
    id: "three_shot",
    name: "Tri-Spread",
    shortDesc: "Fires 3 fan-spread shells at once",
    damage: 15,
    radius: 21,
    color: "#38BDF8",
    badge: "3X"
  },
  five_shot: {
    id: "five_shot",
    name: "Volley 5",
    shortDesc: "5-shell wide saturation cluster",
    damage: 10,
    radius: 17,
    color: "#22D3EE",
    badge: "5X"
  },
  big_bertha: {
    id: "big_bertha",
    name: "Big Bertha",
    shortDesc: "Massive blast & huge terrain crater",
    damage: 46,
    radius: 48,
    color: "#F97316",
    badge: "HEAVY"
  },
  sniper: {
    id: "sniper",
    name: "Rail Sniper",
    shortDesc: "High-speed pinpoint shot, zero wind",
    damage: 42,
    radius: 14,
    color: "#A78BFA",
    badge: "SNIPER"
  },
  bouncer: {
    id: "bouncer",
    name: "Bouncer",
    shortDesc: "Ricochets twice before detonating",
    damage: 34,
    radius: 28,
    color: "#34D399",
    badge: "BOUNCE"
  },
  digger: {
    id: "digger",
    name: "Mole Digger",
    shortDesc: "Tunnels under armor then explodes",
    damage: 34,
    radius: 27,
    color: "#FBBF24",
    badge: "DIG"
  },
  dirt_mover: {
    id: "dirt_mover",
    name: "Dirt Mound",
    shortDesc: "Piles terrain wall to bury/block",
    damage: 8,
    radius: 36,
    color: "#D97706",
    badge: "DIRT"
  },
  dirt_ball: {
    id: "dirt_ball",
    name: "Super Heap",
    shortDesc: "Massive mountain of defensive earth",
    damage: 10,
    radius: 54,
    color: "#B45309",
    badge: "WALL"
  },
  napalm: {
    id: "napalm",
    name: "Napalm Burn",
    shortDesc: "5 fiery globs roll downhill on impact",
    damage: 10,
    radius: 16,
    color: "#EF4444",
    badge: "FIRE"
  },
  air_strike: {
    id: "air_strike",
    name: "Air Strike",
    shortDesc: "Beacon calls 3 sky bombs on target X",
    damage: 18,
    radius: 23,
    color: "#FB7185",
    badge: "SKY"
  },
  hopper: {
    id: "hopper",
    name: "Frog Hopper",
    shortDesc: "3 consecutive explosive hops forward",
    damage: 15,
    radius: 20,
    color: "#4ADE80",
    badge: "HOP"
  },
  laser_beam: {
    id: "laser_beam",
    name: "Sky Laser",
    shortDesc: "Straight-line beam immune to wind & gravity",
    damage: 36,
    radius: 24,
    color: "#EC4899",
    badge: "LASER"
  },
  pineapple: {
    id: "pineapple",
    name: "Pineapple Split",
    shortDesc: "Splits into 4 bomblets on impact",
    damage: 13,
    radius: 19,
    color: "#FACC15",
    badge: "SPLIT"
  }
};

export const ALL_POCKET_WEAPON_IDS = Object.keys(POCKET_WEAPONS) as PocketWeaponId[];

export function clampX(x: number): number {
  return Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(x)));
}

export function getTerrainY(terrain: number[], x: number): number {
  return terrain[clampX(x)] ?? 300;
}

export function generateProceduralTerrain(): number[] {
  const terrain = new Array<number>(POCKET_TERRAIN_WIDTH);
  const p1 = (cryptoRandomInt(628) / 100);
  const p2 = (cryptoRandomInt(628) / 100);
  const p3 = (cryptoRandomInt(628) / 100);
  const a1 = 42 + cryptoRandomInt(38);
  const a2 = 22 + cryptoRandomInt(24);
  const a3 = 10 + cryptoRandomInt(14);
  const baseHeight = 258 + cryptoRandomInt(36);

  for (let x = 0; x < POCKET_TERRAIN_WIDTH; x++) {
    const t = x / POCKET_TERRAIN_WIDTH;
    const ridgeBoost = Math.sin(t * Math.PI) * -36; // dramatic center mountain
    const y =
      baseHeight +
      ridgeBoost +
      Math.sin(t * Math.PI * 2.2 + p1) * a1 +
      Math.cos(t * Math.PI * 5.1 + p2) * a2 +
      Math.sin(t * Math.PI * 11.4 + p3) * a3;
    terrain[x] = Math.round(Math.max(120, Math.min(POCKET_TERRAIN_HEIGHT - 24, y)));
  }
  return terrain;
}

export function applyTerrainMod(
  terrain: number[],
  cx: number,
  radius: number,
  mode: "crater" | "dirt",
  heightDelta = 46
): void {
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(POCKET_TERRAIN_WIDTH - 1, Math.ceil(cx + radius));
  for (let x = minX; x <= maxX; x++) {
    const dx = x - cx;
    const ratio = 1 - (dx * dx) / (radius * radius);
    if (ratio <= 0) continue;
    if (mode === "crater") {
      const depth = Math.sqrt(ratio) * radius * 0.92;
      terrain[x] = Math.min(
        POCKET_TERRAIN_HEIGHT - 12,
        Math.round((terrain[x] ?? 300) + depth)
      );
    } else {
      const lift = ratio * heightDelta;
      terrain[x] = Math.max(72, Math.round((terrain[x] ?? 300) - lift));
    }
  }
}

export interface ProjectileTracePoint {
  step: number;
  x: number;
  y: number;
  color: string;
}

export interface TimedImpactEvent {
  step: number;
  impact: PocketShotImpact;
}

export interface ShotSimulationResult {
  terrainAfter: number[];
  impacts: PocketShotImpact[];
  damageTotals: Record<string, number>;
  points: ProjectileTracePoint[];
  timedImpacts: TimedImpactEvent[];
}

function computeSplashDamage(
  cx: number,
  cy: number,
  radius: number,
  maxDmg: number,
  terrain: number[],
  tankX: Record<string, number>,
  shooterId: string
): { byPlayer: Record<string, number>; shooterTotal: number } {
  const byPlayer: Record<string, number> = {};
  let shooterTotal = 0;

  for (const [pid, tx] of Object.entries(tankX)) {
    const ty = getTerrainY(terrain, tx) - 10;
    const dist = Math.hypot(tx - cx, ty - cy);
    const effectiveR = radius + TANK_HIT_RADIUS * 0.65;
    if (dist <= effectiveR) {
      const falloff = Math.max(0.32, 1 - dist / effectiveR);
      const directBonus = dist <= 13 ? 5 : 0;
      const dmg = Math.max(1, Math.round(maxDmg * falloff + directBonus));
      byPlayer[pid] = dmg;
      if (pid === shooterId) {
        shooterTotal -= Math.round(dmg * 0.5);
      } else {
        shooterTotal += dmg;
      }
    }
  }

  return { byPlayer, shooterTotal };
}

interface ActiveShell {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravityScale: number;
  windScale: number;
  color: string;
  bouncesLeft: number;
  digStepsLeft: number;
  maxDmg: number;
  radius: number;
  mode: "crater" | "dirt";
  heightDelta?: number;
  onImpactKind?: "normal" | "napalm_parent" | "air_strike_beacon" | "hopper" | "pineapple_parent";
  hopsLeft?: number;
}

export function simulateWeaponShot(params: {
  terrain: number[];
  tankX: Record<string, number>;
  shooterId: string;
  weaponId: PocketWeaponId;
  angle: number;
  power: number;
  wind: number;
  startX: number;
  startY: number;
  recordTrace?: boolean;
}): ShotSimulationResult {
  const terrain = [...params.terrain];
  const weapon = POCKET_WEAPONS[params.weaponId];
  const rad = (params.angle * Math.PI) / 180;
  const baseSpeed =
    params.weaponId === "sniper"
      ? params.power * 6.0
      : params.weaponId === "laser_beam"
        ? 880
        : params.power * 5.25;
  const windFactor =
    params.weaponId === "sniper" || params.weaponId === "laser_beam" ? 0 : 1.1;
  const gravityFactor =
    params.weaponId === "sniper"
      ? 0.62
      : params.weaponId === "laser_beam"
        ? 0
        : 1;

  const shells: ActiveShell[] = [];

  const spawnAtAngle = (degOffset: number, overrides: Partial<ActiveShell> = {}) => {
    const a = ((params.angle + degOffset) * Math.PI) / 180;
    shells.push({
      x: params.startX + Math.cos(rad) * 18,
      y: params.startY - Math.sin(rad) * 18,
      vx: Math.cos(a) * baseSpeed,
      vy: -Math.sin(a) * baseSpeed,
      gravityScale: gravityFactor,
      windScale: windFactor,
      color: weapon.color,
      bouncesLeft: params.weaponId === "bouncer" ? 2 : 0,
      digStepsLeft: 0,
      maxDmg: weapon.damage,
      radius: weapon.radius,
      mode:
        params.weaponId === "dirt_mover" || params.weaponId === "dirt_ball"
          ? "dirt"
          : "crater",
      heightDelta: params.weaponId === "dirt_ball" ? 66 : 46,
      onImpactKind: "normal",
      ...overrides
    });
  };

  if (params.weaponId === "three_shot") {
    spawnAtAngle(-6);
    spawnAtAngle(0);
    spawnAtAngle(6);
  } else if (params.weaponId === "five_shot") {
    for (const off of [-10, -5, 0, 5, 10]) spawnAtAngle(off);
  } else if (params.weaponId === "napalm") {
    spawnAtAngle(0, { onImpactKind: "napalm_parent" });
  } else if (params.weaponId === "air_strike") {
    spawnAtAngle(0, { onImpactKind: "air_strike_beacon" });
  } else if (params.weaponId === "hopper") {
    spawnAtAngle(0, { onImpactKind: "hopper", hopsLeft: 3 });
  } else if (params.weaponId === "pineapple") {
    spawnAtAngle(0, { onImpactKind: "pineapple_parent" });
  } else {
    spawnAtAngle(0);
  }

  const impacts: PocketShotImpact[] = [];
  const timedImpacts: TimedImpactEvent[] = [];
  const points: ProjectileTracePoint[] = [];
  const damageTotals: Record<string, number> = { [params.shooterId]: 0 };

  const triggerBlast = (
    step: number,
    bx: number,
    by: number,
    radius: number,
    dmg: number,
    mode: "crater" | "dirt",
    color: string,
    heightDelta?: number
  ) => {
    const { byPlayer, shooterTotal } = computeSplashDamage(
      bx,
      by,
      radius,
      dmg,
      terrain,
      params.tankX,
      params.shooterId
    );
    damageTotals[params.shooterId] =
      (damageTotals[params.shooterId] ?? 0) + shooterTotal;
    applyTerrainMod(terrain, bx, radius, mode, heightDelta);
    const impact: PocketShotImpact = {
      x: Math.round(bx),
      y: Math.round(by),
      radius,
      mode,
      ...(mode === "dirt" ? { heightDelta } : {}),
      color,
      damageByPlayer: byPlayer
    };
    impacts.push(impact);
    if (params.recordTrace) {
      timedImpacts.push({ step, impact });
    }
  };

  let step = 0;
  const MAX_STEPS = 420;

  while (shells.length > 0 && step < MAX_STEPS) {
    step += 1;
    const nextWave: ActiveShell[] = [];

    for (const s of shells) {
      if (s.digStepsLeft > 0) {
        s.digStepsLeft -= 1;
        s.y += 2.8;
        applyTerrainMod(terrain, s.x, 10, "crater");
        if (params.recordTrace && step % 2 === 0) {
          points.push({ step, x: s.x, y: s.y, color: s.color });
        }
        if (s.digStepsLeft === 0 || s.y >= POCKET_TERRAIN_HEIGHT - 16) {
          triggerBlast(step, s.x, s.y, s.radius, s.maxDmg, "crater", s.color);
        } else {
          nextWave.push(s);
        }
        continue;
      }

      s.vx += params.wind * s.windScale * DT;
      s.vy += GRAVITY * s.gravityScale * DT;
      s.x += s.vx * DT;
      s.y += s.vy * DT;

      if (params.recordTrace && step % 2 === 0) {
        points.push({ step, x: s.x, y: s.y, color: s.color });
      }

      // Left / right bounds
      if (s.x < 0 || s.x >= POCKET_TERRAIN_WIDTH) {
        if (s.bouncesLeft > 0) {
          s.bouncesLeft -= 1;
          s.vx = -s.vx * 0.8;
          s.x = Math.max(2, Math.min(POCKET_TERRAIN_WIDTH - 3, s.x));
          nextWave.push(s);
        }
        continue;
      }
      if (s.y > POCKET_TERRAIN_HEIGHT + 20) continue;

      const groundY = getTerrainY(terrain, s.x);
      // Direct tank collision check
      const directHitTank = Object.values(params.tankX).some((tx) => {
        const ty = getTerrainY(terrain, tx) - 10;
        return Math.hypot(tx - s.x, ty - s.y) <= 13;
      });

      if (s.y >= groundY || directHitTank) {
        const hitY = Math.min(s.y, groundY);

        if (params.weaponId === "digger" && s.onImpactKind === "normal" && !directHitTank && s.digStepsLeft === 0 && hitY < POCKET_TERRAIN_HEIGHT - 55) {
          s.digStepsLeft = 14;
          nextWave.push(s);
          continue;
        }

        if (s.bouncesLeft > 0) {
          s.bouncesLeft -= 1;
          s.y = groundY - 3;
          s.vy = -Math.max(120, Math.abs(s.vy) * 0.72);
          s.vx *= 0.85;
          nextWave.push(s);
          continue;
        }

        if (s.onImpactKind === "air_strike_beacon") {
          for (const offset of [-32, 0, 32]) {
            const dropX = Math.max(18, Math.min(POCKET_TERRAIN_WIDTH - 18, s.x + offset));
            nextWave.push({
              x: dropX,
              y: 4,
              vx: 0,
              vy: 210,
              gravityScale: 0.9,
              windScale: 0,
              color: weapon.color,
              bouncesLeft: 0,
              digStepsLeft: 0,
              maxDmg: weapon.damage,
              radius: weapon.radius,
              mode: "crater",
              onImpactKind: "normal"
            });
          }
          continue;
        }

        if (s.onImpactKind === "pineapple_parent") {
          triggerBlast(step, s.x, hitY, 15, 10, "crater", s.color);
          for (const svx of [-85, -28, 28, 85]) {
            nextWave.push({
              x: s.x,
              y: hitY - 8,
              vx: svx,
              vy: -185,
              gravityScale: 1,
              windScale: 0.3,
              color: weapon.color,
              bouncesLeft: 0,
              digStepsLeft: 0,
              maxDmg: weapon.damage,
              radius: weapon.radius,
              mode: "crater",
              onImpactKind: "normal"
            });
          }
          continue;
        }

        if (s.onImpactKind === "napalm_parent") {
          triggerBlast(step, s.x, hitY, 18, 12, "crater", "#F97316");
          for (const nvx of [-90, -45, 0, 45, 90]) {
            nextWave.push({
              x: s.x,
              y: hitY - 4,
              vx: nvx,
              vy: -95 - Math.abs(nvx) * 0.3,
              gravityScale: 1.15,
              windScale: 0.2,
              color: "#EF4444",
              bouncesLeft: 0,
              digStepsLeft: 0,
              maxDmg: weapon.damage,
              radius: weapon.radius,
              mode: "crater",
              onImpactKind: "normal"
            });
          }
          continue;
        }

        if (s.onImpactKind === "hopper" && (s.hopsLeft ?? 0) > 0) {
          triggerBlast(step, s.x, hitY, s.radius, s.maxDmg, "crater", s.color);
          s.hopsLeft = (s.hopsLeft ?? 1) - 1;
          s.y = hitY - 6;
          s.vy = -175;
          s.vx = s.vx === 0 ? 90 : Math.sign(s.vx) * Math.max(95, Math.abs(s.vx) * 0.8);
          nextWave.push(s);
          continue;
        }

        triggerBlast(
          step,
          s.x,
          hitY,
          s.radius,
          s.maxDmg,
          s.mode,
          s.color,
          s.heightDelta
        );
      } else {
        nextWave.push(s);
      }
    }

    shells.length = 0;
    shells.push(...nextWave);
  }

  return {
    terrainAfter: terrain,
    impacts,
    damageTotals,
    points,
    timedImpacts
  };
}
