import { cryptoRandomInt } from "../../random";
import {
  POCKET_TERRAIN_HEIGHT,
  POCKET_TERRAIN_WIDTH,
  type PocketShotImpact,
  type PocketTerrainPreset,
  type PocketWallMode,
  type PocketWeaponDef,
  type PocketWeaponId
} from "./types";

export const GRAVITY = 320;
export const DT = 1 / 60;
export const TANK_HIT_RADIUS = 20;

export const POCKET_WEAPONS: Record<PocketWeaponId, PocketWeaponDef> = {
  single_shot: {
    id: "single_shot",
    name: "Standard Shell",
    shortDesc: "Reliable blast & medium crater",
    damage: 40,
    radius: 28,
    color: "#FDE047",
    badge: "CLASSIC"
  },
  three_shot: {
    id: "three_shot",
    name: "Three-Shot",
    shortDesc: "3-shell spread arc",
    damage: 25,
    radius: 21,
    color: "#38BDF8",
    badge: "3X"
  },
  five_shot: {
    id: "five_shot",
    name: "Five-Shot",
    shortDesc: "5-shell wide saturation cluster",
    damage: 18,
    radius: 17,
    color: "#22D3EE",
    badge: "5X"
  },
  big_bertha: {
    id: "big_bertha",
    name: "Big Bertha",
    shortDesc: "Massive blast & deep crater",
    damage: 85,
    radius: 48,
    color: "#F97316",
    badge: "HEAVY"
  },
  sniper: {
    id: "sniper",
    name: "Sniper Rifle",
    shortDesc: "High-speed pinpoint shot, zero wind",
    damage: 75,
    radius: 14,
    color: "#A78BFA",
    badge: "SNIPER"
  },
  bouncer: {
    id: "bouncer",
    name: "Bouncer",
    shortDesc: "Ricochets 3 times off hills/walls",
    damage: 50,
    radius: 28,
    color: "#34D399",
    badge: "BOUNCE"
  },
  digger: {
    id: "digger",
    name: "Digger",
    shortDesc: "Tunnels through hills then explodes",
    damage: 38,
    radius: 27,
    color: "#FBBF24",
    badge: "DIG"
  },
  dirt_mover: {
    id: "dirt_mover",
    name: "Dirt Mover",
    shortDesc: "Buries enemy under earth (+15 bury bonus)",
    damage: 0,
    radius: 38,
    color: "#D97706",
    badge: "BURY"
  },
  dirt_ball: {
    id: "dirt_ball",
    name: "Mega Dirt",
    shortDesc: "Massive earth wall (+15 bury bonus)",
    damage: 10,
    radius: 54,
    color: "#B45309",
    badge: "WALL"
  },
  mud_splash: {
    id: "mud_splash",
    name: "Mud Bomb",
    shortDesc: "Sticky sludge puddle slows & weakens (+15 bonus)",
    damage: 16,
    radius: 42,
    color: "#78350F",
    badge: "MUD"
  },
  mud_geyser: {
    id: "mud_geyser",
    name: "Mud Geyser",
    shortDesc: "Erupts 3 sticky mud globs across terrain",
    damage: 18,
    radius: 28,
    color: "#92400E",
    badge: "OOZE"
  },
  napalm: {
    id: "napalm",
    name: "Napalm",
    shortDesc: "6 fiery globs cascade down slopes",
    damage: 15,
    radius: 16,
    color: "#EF4444",
    badge: "FIRE"
  },
  air_strike: {
    id: "air_strike",
    name: "Air Strike",
    shortDesc: "Beacon calls 3 sky bombs on target X",
    damage: 24,
    radius: 24,
    color: "#FB7185",
    badge: "SKY"
  },
  hopper: {
    id: "hopper",
    name: "Frog Hopper",
    shortDesc: "3 consecutive explosive hops forward",
    damage: 20,
    radius: 21,
    color: "#4ADE80",
    badge: "HOP"
  },
  laser_beam: {
    id: "laser_beam",
    name: "Sky Laser",
    shortDesc: "Straight-line beam immune to wind",
    damage: 52,
    radius: 24,
    color: "#EC4899",
    badge: "LASER"
  },
  pineapple: {
    id: "pineapple",
    name: "Pineapple Split",
    shortDesc: "Splits into 4 bomblets on impact",
    damage: 18,
    radius: 20,
    color: "#FACC15",
    badge: "SPLIT"
  },
  cluster_bomb: {
    id: "cluster_bomb",
    name: "Cluster Storm",
    shortDesc: "Airbursts into 6 high-speed warheads",
    damage: 16,
    radius: 19,
    color: "#FB7185",
    badge: "6X"
  },
  plasma_orb: {
    id: "plasma_orb",
    name: "Plasma Sphere",
    shortDesc: "High-energy plasma bolt ignoring wind",
    damage: 62,
    radius: 34,
    color: "#38BDF8",
    badge: "PLASMA"
  },
  roller: {
    id: "roller",
    name: "Roller",
    shortDesc: "Rolls downhill along terrain before booming",
    damage: 55,
    radius: 30,
    color: "#2DD4BF",
    badge: "ROLL"
  },
  jackhammer: {
    id: "jackhammer",
    name: "Jackhammer",
    shortDesc: "Drills 5 vertical blasts in one spot",
    damage: 14,
    radius: 22,
    color: "#FB923C",
    badge: "DRILL"
  },
  spider_mine: {
    id: "spider_mine",
    name: "Spider Mine",
    shortDesc: "Plants 3 proximity mines on terrain",
    damage: 20,
    radius: 24,
    color: "#E879F9",
    badge: "TRAP"
  },
  heat_seeker: {
    id: "heat_seeker",
    name: "Heat Seeker",
    shortDesc: "Curves toward enemy tank past arc peak",
    damage: 45,
    radius: 26,
    color: "#F43F5E",
    badge: "HOMING"
  },
  sand_worm: {
    id: "sand_worm",
    name: "Tunnel Worm",
    shortDesc: "Burrows underground & erupts beneath rival",
    damage: 64,
    radius: 34,
    color: "#FB7185",
    badge: "WORM"
  },
  mega_nuke: {
    id: "mega_nuke",
    name: "Super Nuke",
    shortDesc: "Colossal nuclear crater & blast shockwave",
    damage: 100,
    radius: 64,
    color: "#FACC15",
    badge: "NUKE"
  },
  thermobaric: {
    id: "thermobaric",
    name: "Thermobaric",
    shortDesc: "Heavy shockwave hurls tanks across hills",
    damage: 88,
    radius: 52,
    color: "#EF4444",
    badge: "BLAST"
  },
  meteor_shower: {
    id: "meteor_shower",
    name: "Meteor Storm",
    shortDesc: "Beacon rains 5 blazing sky meteors",
    damage: 28,
    radius: 24,
    color: "#F97316",
    badge: "METEOR"
  },
  ion_cannon: {
    id: "ion_cannon",
    name: "Orbital Ion",
    shortDesc: "Calls precision sky beam directly onto lock",
    damage: 84,
    radius: 34,
    color: "#38BDF8",
    badge: "ION"
  },
  seismic_quake: {
    id: "seismic_quake",
    name: "Quake Hammer",
    shortDesc: "3 tectonic ground blasts march forward",
    damage: 34,
    radius: 32,
    color: "#A855F7",
    badge: "QUAKE"
  },
  mud_tsunami: {
    id: "mud_tsunami",
    name: "Mud Slide",
    shortDesc: "Wide sludge surge buries & traps enemy",
    damage: 24,
    radius: 66,
    color: "#92400E",
    badge: "BURY+"
  },
  acid_rain: {
    id: "acid_rain",
    name: "Acid Rain",
    shortDesc: "Airbursts into 7 corrosive acid drops",
    damage: 20,
    radius: 20,
    color: "#84CC16",
    badge: "7X"
  }
};

export const ALL_POCKET_WEAPON_IDS = Object.keys(POCKET_WEAPONS) as PocketWeaponId[];

export function clampX(x: number): number {
  return Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(x)));
}

export function getTerrainY(terrain: number[], x: number): number {
  return terrain[clampX(x)] ?? 320;
}

export function generateProceduralTerrain(preset: PocketTerrainPreset = "hills"): number[] {
  const terrain = new Array<number>(POCKET_TERRAIN_WIDTH);
  const p1 = cryptoRandomInt(628) / 100;
  const p2 = cryptoRandomInt(628) / 100;
  const p3 = cryptoRandomInt(628) / 100;

  for (let x = 0; x < POCKET_TERRAIN_WIDTH; x++) {
    const t = x / POCKET_TERRAIN_WIDTH;
    let y = 300;
    if (preset === "flatlands") {
      y = 345 + Math.sin(t * Math.PI * 3 + p1) * 14 + Math.cos(t * Math.PI * 7 + p2) * 6;
    } else if (preset === "twin_peaks") {
      const peakL = Math.exp(-Math.pow((t - 0.36) * 6.5, 2)) * 135;
      const peakR = Math.exp(-Math.pow((t - 0.64) * 6.5, 2)) * 135;
      y = 355 - peakL - peakR + Math.sin(t * Math.PI * 8 + p1) * 10;
    } else if (preset === "canyon") {
      const pit = Math.exp(-Math.pow((t - 0.5) * 4.5, 2)) * 145;
      y = 220 + pit + Math.sin(t * Math.PI * 5 + p1) * 16;
    } else if (preset === "fortress") {
      const leftBastion = t < 0.24 ? -55 : 0;
      const rightBastion = t > 0.76 ? -55 : 0;
      const centerSpire = Math.exp(-Math.pow((t - 0.5) * 9, 2)) * 175;
      y = 335 + leftBastion + rightBastion - centerSpire + Math.sin(t * Math.PI * 6 + p1) * 8;
    } else if (preset === "staircase") {
      const stepIndex = Math.floor(t * 7);
      const stepHeights = [330, 295, 255, 215, 255, 295, 330];
      y = (stepHeights[stepIndex] ?? 300) + Math.sin(t * Math.PI * 12 + p1) * 5;
    } else if (preset === "crater_moon") {
      const c1 = Math.exp(-Math.pow((t - 0.3) * 11, 2)) * 45;
      const c2 = Math.exp(-Math.pow((t - 0.52) * 9, 2)) * 68;
      const c3 = Math.exp(-Math.pow((t - 0.72) * 12, 2)) * 42;
      y = 305 + c1 + c2 + c3 + Math.sin(t * Math.PI * 4 + p1) * 18;
    } else {
      const ridgeBoost = Math.sin(t * Math.PI) * -42;
      y =
        286 +
        ridgeBoost +
        Math.sin(t * Math.PI * 2.2 + p1) * 48 +
        Math.cos(t * Math.PI * 5.1 + p2) * 24 +
        Math.sin(t * Math.PI * 11.4 + p3) * 11;
    }
    terrain[x] = Math.round(Math.max(115, Math.min(POCKET_TERRAIN_HEIGHT - 26, y)));
  }
  return terrain;
}

export function applyTerrainMod(
  terrain: number[],
  cx: number,
  radius: number,
  mode: "crater" | "dirt" | "mud",
  heightDelta = 48,
  ultraMud = false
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
        Math.round((terrain[x] ?? 320) + depth)
      );
    } else {
      const lift =
        mode === "mud"
          ? ratio * (ultraMud ? Math.round(heightDelta * 0.92) : Math.round(heightDelta * 0.62))
          : ratio * heightDelta;
      terrain[x] = Math.max(76, Math.round((terrain[x] ?? 320) - lift));
    }
  }
}

export interface ProjectileTracePoint {
  step: number;
  shellId?: number;
  x: number;
  y: number;
  color: string;
}

export interface TimedImpactEvent {
  step: number;
  impact: PocketShotImpact;
}

export type ProjectileSpecialCueKind =
  | "bounce"
  | "split"
  | "burrow"
  | "drill"
  | "hopper"
  | "ion_strike"
  | "mine_plant";

export interface TimedSpecialCue {
  step: number;
  x: number;
  y: number;
  cue: ProjectileSpecialCueKind;
  color?: string;
}

export interface ShotSimulationResult {
  terrainAfter: number[];
  tankXAfter: Record<string, number>;
  impacts: PocketShotImpact[];
  damageTotals: Record<string, number>;
  selfDamageTotal: number;
  buryBonus: number;
  buriedTargets: string[];
  unburiedTargets: string[];
  muddiedTargets: string[];
  plantedMud: { x: number; radius: number }[];
  bouncedOffWall: boolean;
  plantedMines: { x: number; y: number }[];
  points: ProjectileTracePoint[];
  timedImpacts: TimedImpactEvent[];
  timedCues?: TimedSpecialCue[];
  totalSteps: number;
}

function computeSplashDamage(
  cx: number,
  cy: number,
  radius: number,
  maxDmg: number,
  terrain: number[],
  tankX: Record<string, number>,
  shooterId: string,
  multiplier: number
): { byPlayer: Record<string, number>; shooterTotal: number; selfDmg: number } {
  const byPlayer: Record<string, number> = {};
  let shooterTotal = 0;
  let selfDmg = 0;

  for (const [pid, tx] of Object.entries(tankX)) {
    const ty = getTerrainY(terrain, tx) - 10;
    const dist = Math.hypot(tx - cx, ty - cy);
    const effectiveR = radius + TANK_HIT_RADIUS * 0.65;
    if (dist <= effectiveR && maxDmg > 0) {
      const falloff = Math.max(0.22, 1 - dist / effectiveR);
      const dmg = Math.max(1, Math.round(maxDmg * falloff * multiplier));
      byPlayer[pid] = dmg;
      if (pid === shooterId) {
        selfDmg += dmg;
        shooterTotal -= dmg;
      } else {
        shooterTotal += dmg;
      }
    }
  }

  return { byPlayer, shooterTotal, selfDmg };
}

interface ActiveShell {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravityScale: number;
  windScale: number;
  color: string;
  bouncesLeft: number;
  digStepsLeft: number;
  wormStepsLeft?: number;
  rollStepsLeft: number;
  maxDmg: number;
  radius: number;
  mode: "crater" | "dirt" | "mud";
  heightDelta?: number;
  knockbackScale?: number;
  onImpactKind?:
    | "normal"
    | "napalm_parent"
    | "mud_geyser_parent"
    | "air_strike_beacon"
    | "meteor_beacon"
    | "ion_beacon"
    | "quake_parent"
    | "worm"
    | "hopper"
    | "pineapple_parent"
    | "roller"
    | "jackhammer"
    | "spider_mine";
  hopsLeft?: number;
  drillsLeft?: number;
  quakesLeft?: number;
  homing?: boolean;
  splitAtApex?: boolean;
  acidSplit?: boolean;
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
  wallMode?: PocketWallMode;
  gravityMultiplier?: number;
  multiplier?: number;
  recordTrace?: boolean;
  ultraMud?: boolean;
}): ShotSimulationResult {
  const terrain = [...params.terrain];
  const ultraMud = Boolean(params.ultraMud);
  const tankXs: Record<string, number> = { ...params.tankX };
  const weapon = POCKET_WEAPONS[params.weaponId];
  const wallMode = params.wallMode ?? "open";
  const gravityMult = params.gravityMultiplier ?? 1;
  const multiplier = params.multiplier ?? 1;
  const rad = (params.angle * Math.PI) / 180;
  const oppId = Object.keys(tankXs).find((id) => id !== params.shooterId);
  const oppX = oppId ? tankXs[oppId] : undefined;

  const baseSpeed =
    params.weaponId === "sniper"
      ? params.power * 6.8
      : params.weaponId === "laser_beam"
        ? 980
        : params.power * 6.0;
  const windFactor =
    params.weaponId === "sniper" ||
    params.weaponId === "laser_beam" ||
    params.weaponId === "plasma_orb"
      ? 0
      : 1.1;
  const gravityFactor =
    (params.weaponId === "sniper"
      ? 0.62
      : params.weaponId === "laser_beam"
        ? 0
        : params.weaponId === "plasma_orb"
          ? 0.82
          : params.weaponId === "big_bertha" || params.weaponId === "mega_nuke"
            ? 1.15
            : 1) * gravityMult;

  const shells: ActiveShell[] = [];
  let nextShellId = 1;

  const isMudWeapon =
    params.weaponId === "mud_splash" ||
    params.weaponId === "mud_geyser" ||
    params.weaponId === "mud_tsunami";
  const effectiveDamage =
    ultraMud && params.weaponId === "mud_splash"
      ? 34
      : ultraMud && params.weaponId === "mud_geyser"
        ? 26
        : ultraMud && params.weaponId === "mud_tsunami"
          ? 44
          : weapon.damage;
  const effectiveRadius =
    ultraMud && params.weaponId === "mud_splash"
      ? 68
      : ultraMud && params.weaponId === "mud_geyser"
        ? 48
        : ultraMud && params.weaponId === "mud_tsunami"
          ? 96
          : weapon.radius;

  const spawnAtAngle = (degOffset: number, overrides: Partial<ActiveShell> = {}) => {
    const a = ((params.angle + degOffset) * Math.PI) / 180;
    shells.push({
      id: nextShellId++,
      x: params.startX + Math.cos(rad) * 18,
      y: params.startY - Math.sin(rad) * 18,
      vx: Math.cos(a) * baseSpeed,
      vy: -Math.sin(a) * baseSpeed,
      gravityScale: gravityFactor,
      windScale: windFactor,
      color: weapon.color,
      bouncesLeft: params.weaponId === "bouncer" ? 3 : 0,
      digStepsLeft: 0,
      rollStepsLeft: 0,
      maxDmg: effectiveDamage,
      radius: effectiveRadius,
      mode: isMudWeapon
        ? "mud"
        : params.weaponId === "dirt_mover" || params.weaponId === "dirt_ball"
          ? "dirt"
          : "crater",
      heightDelta:
        ultraMud && params.weaponId === "mud_tsunami"
          ? 102
          : ultraMud && params.weaponId === "mud_splash"
            ? 82
            : ultraMud && params.weaponId === "mud_geyser"
              ? 68
              : ultraMud && params.weaponId === "dirt_ball"
                ? 88
                : ultraMud && params.weaponId === "dirt_mover"
                  ? 66
                  : params.weaponId === "dirt_ball" || params.weaponId === "mud_tsunami"
                    ? 68
                    : params.weaponId === "mud_splash" || params.weaponId === "mud_geyser"
                      ? 44
                      : 50,
      knockbackScale: params.weaponId === "thermobaric" ? 1.65 : params.weaponId === "mega_nuke" ? 1.35 : 1,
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
  } else if (params.weaponId === "mud_geyser") {
    spawnAtAngle(0, { onImpactKind: "mud_geyser_parent" });
  } else if (params.weaponId === "cluster_bomb") {
    spawnAtAngle(0, { splitAtApex: true });
  } else if (params.weaponId === "acid_rain") {
    spawnAtAngle(0, { acidSplit: true });
  } else if (params.weaponId === "air_strike") {
    spawnAtAngle(0, { onImpactKind: "air_strike_beacon" });
  } else if (params.weaponId === "meteor_shower") {
    spawnAtAngle(0, { onImpactKind: "meteor_beacon" });
  } else if (params.weaponId === "ion_cannon") {
    spawnAtAngle(0, { onImpactKind: "ion_beacon" });
  } else if (params.weaponId === "seismic_quake") {
    spawnAtAngle(0, { onImpactKind: "quake_parent", quakesLeft: 3 });
  } else if (params.weaponId === "sand_worm") {
    spawnAtAngle(0, { onImpactKind: "worm" });
  } else if (params.weaponId === "hopper") {
    spawnAtAngle(0, { onImpactKind: "hopper", hopsLeft: 3 });
  } else if (params.weaponId === "pineapple") {
    spawnAtAngle(0, { onImpactKind: "pineapple_parent" });
  } else if (params.weaponId === "roller") {
    spawnAtAngle(0, { onImpactKind: "roller" });
  } else if (params.weaponId === "jackhammer") {
    spawnAtAngle(0, { onImpactKind: "jackhammer", drillsLeft: 4 });
  } else if (params.weaponId === "spider_mine") {
    spawnAtAngle(0, { onImpactKind: "spider_mine" });
  } else if (params.weaponId === "heat_seeker") {
    spawnAtAngle(0, { homing: true });
  } else {
    spawnAtAngle(0);
  }

  const impacts: PocketShotImpact[] = [];
  const timedImpacts: TimedImpactEvent[] = [];
  const timedCues: TimedSpecialCue[] = [];
  const points: ProjectileTracePoint[] = [];
  const pushCue = (stepNum: number, cx: number, cy: number, cue: ProjectileSpecialCueKind, color?: string) => {
    if (params.recordTrace) {
      timedCues.push({ step: stepNum, x: cx, y: cy, cue, color });
    }
  };
  const pushShell = (list: ActiveShell[], draft: Omit<ActiveShell, "id">) => {
    list.push({ ...draft, id: nextShellId++ });
  };
  const damageTotals: Record<string, number> = { [params.shooterId]: 0 };
  const plantedMines: { x: number; y: number }[] = [];
  const plantedMud: { x: number; radius: number }[] = [];
  let selfDamageTotal = 0;
  let buryBonus = 0;
  const buriedTargets: string[] = [];
  const unburiedTargets: string[] = [];
  const muddiedTargets: string[] = [];
  let bouncedOffWall = false;

  const triggerBlast = (
    step: number,
    bx: number,
    by: number,
    radius: number,
    dmg: number,
    mode: "crater" | "dirt" | "mud",
    color: string,
    heightDelta?: number,
    knockbackScale = 1
  ) => {
    const beforeYs: Record<string, number> = {};
    for (const [pid, tx] of Object.entries(tankXs)) {
      beforeYs[pid] = getTerrainY(terrain, tx);
    }

    const { byPlayer, shooterTotal, selfDmg } = computeSplashDamage(
      bx,
      by,
      radius,
      dmg,
      terrain,
      tankXs,
      params.shooterId,
      multiplier
    );
    damageTotals[params.shooterId] =
      (damageTotals[params.shooterId] ?? 0) + shooterTotal;
    selfDamageTotal += selfDmg;

    applyTerrainMod(terrain, bx, radius, mode, heightDelta, ultraMud);

    // Blast shockwave knockback moves tanks horizontally away from craters & unburies them
    if (mode === "crater" && radius >= 18) {
      const shockRange = radius * 1.45;
      for (const pid of Object.keys(tankXs)) {
        const tx = tankXs[pid] ?? 120;
        const ty = getTerrainY(terrain, tx) - 10;
        const dist = Math.hypot(tx - bx, ty - by);
        if (dist <= shockRange) {
          const pushRatio = Math.max(0.18, 1 - dist / shockRange);
          const dir =
            Math.abs(tx - bx) < 3
              ? tx < POCKET_TERRAIN_WIDTH / 2
                ? 1
                : -1
              : tx >= bx
                ? 1
                : -1;
          const pushPx = Math.round(pushRatio * radius * 0.56 * knockbackScale);
          if (pushPx > 0) {
            const candidate = Math.max(
              26,
              Math.min(POCKET_TERRAIN_WIDTH - 26, tx + dir * pushPx)
            );
            const tooCloseToOther = Object.entries(tankXs).some(
              ([otherId, ox]) => otherId !== pid && Math.abs(candidate - ox) < 34
            );
            if (!tooCloseToOther) {
              tankXs[pid] = candidate;
            }
          }
          if (!unburiedTargets.includes(pid)) {
            unburiedTargets.push(pid);
          }
        }
      }
    }

    if (mode === "mud") {
      plantedMud.push({ x: Math.round(bx), radius });
      const mudCoverRange = ultraMud ? radius + 28 : radius + 18;
      const mudBonusAmt = ultraMud ? 25 : 15;
      for (const [pid, tx] of Object.entries(tankXs)) {
        if (pid === params.shooterId) continue;
        const lifted = (beforeYs[pid] ?? 300) - getTerrainY(terrain, tx);
        if (Math.abs(tx - bx) <= mudCoverRange || lifted >= 8) {
          if (!muddiedTargets.includes(pid)) muddiedTargets.push(pid);
          if (!buriedTargets.includes(pid)) {
            buriedTargets.push(pid);
            buryBonus += mudBonusAmt;
            damageTotals[params.shooterId] =
              (damageTotals[params.shooterId] ?? 0) + mudBonusAmt;
          }
        }
      }
    }

    if (mode === "dirt") {
      for (const [pid, tx] of Object.entries(tankXs)) {
        if (pid === params.shooterId) continue;
        const lifted = (beforeYs[pid] ?? 300) - getTerrainY(terrain, tx);
        if ((Math.abs(tx - bx) <= radius + 14 || lifted >= 12) && !buriedTargets.includes(pid)) {
          buriedTargets.push(pid);
          buryBonus += 15;
          damageTotals[params.shooterId] =
            (damageTotals[params.shooterId] ?? 0) + 15;
        }
      }
    }

    const impact: PocketShotImpact = {
      x: Math.round(bx),
      y: Math.round(by),
      radius,
      mode,
      ...(mode === "dirt" || mode === "mud" ? { heightDelta } : {}),
      color,
      damageByPlayer: byPlayer
    };
    impacts.push(impact);
    if (params.recordTrace) {
      timedImpacts.push({ step, impact });
    }
  };

  let step = 0;
  const MAX_STEPS = 540; // Infinite loop guard (9 seconds simulated time)

  if (params.recordTrace) {
    for (const s of shells) {
      points.push({ step: 0, shellId: s.id, x: s.x, y: s.y, color: s.color });
    }
  }

  while (shells.length > 0 && step < MAX_STEPS) {
    step += 1;
    const nextWave: ActiveShell[] = [];

    for (const s of shells) {
      if (s.wormStepsLeft && s.wormStepsLeft > 0) {
        s.wormStepsLeft -= 1;
        const targetDir =
          oppX !== undefined
            ? oppX >= s.x
              ? 1
              : -1
            : Math.sign(s.vx) || 1;
        s.x = Math.max(16, Math.min(POCKET_TERRAIN_WIDTH - 16, s.x + targetDir * 5.2));
        const surfaceY = getTerrainY(terrain, s.x);
        s.y = surfaceY + 14;
        applyTerrainMod(terrain, s.x, 7, "crater");
        if (params.recordTrace && step % 2 === 0) {
          points.push({ step, shellId: s.id, x: s.x, y: s.y, color: s.color });
        }
        const hitOppWorm = oppX !== undefined && Math.abs(s.x - oppX) <= 14;
        if (hitOppWorm || s.wormStepsLeft === 0) {
          triggerBlast(step, s.x, surfaceY, s.radius, s.maxDmg, "crater", s.color, undefined, 1.25);
        } else {
          nextWave.push(s);
        }
        continue;
      }

      if (s.digStepsLeft > 0) {
        s.digStepsLeft -= 1;
        s.y += 2.8;
        applyTerrainMod(terrain, s.x, 10, "crater");
        if (params.recordTrace && step % 2 === 0) {
          points.push({ step, shellId: s.id, x: s.x, y: s.y, color: s.color });
        }
        if (s.digStepsLeft === 0 || s.y >= POCKET_TERRAIN_HEIGHT - 16) {
          triggerBlast(step, s.x, s.y, s.radius, s.maxDmg, "crater", s.color);
        } else {
          nextWave.push(s);
        }
        continue;
      }

      if (s.rollStepsLeft > 0) {
        s.rollStepsLeft -= 1;
        const curX = clampX(s.x);
        const yL = getTerrainY(terrain, curX - 3);
        const yR = getTerrainY(terrain, curX + 3);
        const slopeDir = yR > yL ? 1 : yL > yR ? -1 : Math.sign(s.vx) || 1;
        s.x += slopeDir * 3.5;
        s.y = getTerrainY(terrain, s.x) - 3;
        if (params.recordTrace && step % 2 === 0) {
          points.push({ step, shellId: s.id, x: s.x, y: s.y, color: s.color });
        }
        const hitTankRoll = oppX !== undefined && Math.abs(s.x - oppX) <= 14;
        if (hitTankRoll || s.rollStepsLeft === 0 || s.x <= 8 || s.x >= POCKET_TERRAIN_WIDTH - 8) {
          triggerBlast(step, s.x, s.y, s.radius, s.maxDmg, "crater", s.color);
        } else {
          nextWave.push(s);
        }
        continue;
      }

      // Homing guidance past arc apex (vy > 0)
      if (s.homing && s.vy > 0 && oppX !== undefined) {
        const oppY = getTerrainY(terrain, oppX) - 10;
        const dx = oppX - s.x;
        const dy = oppY - s.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        s.vx += (dx / len) * 260 * DT;
        s.vy += (dy / len) * 140 * DT;
      }

      s.vx += params.wind * s.windScale * DT;
      s.vy += GRAVITY * s.gravityScale * DT;
      s.x += s.vx * DT;
      s.y += s.vy * DT;

      if (s.acidSplit && s.vy > 18) {
        s.acidSplit = false;
        pushCue(step, s.x, s.y, "split", "#84CC16");
        triggerBlast(step, s.x, s.y, 12, 0, "crater", "#84CC16");
        for (const avx of [-135, -90, -45, 0, 45, 90, 135]) {
          pushShell(nextWave, {
            x: s.x,
            y: s.y,
            vx: s.vx * 0.78 + avx,
            vy: s.vy + 28,
            gravityScale: gravityFactor,
            windScale: 0.45,
            color: "#84CC16",
            bouncesLeft: 0,
            digStepsLeft: 0,
            rollStepsLeft: 0,
            maxDmg: weapon.damage,
            radius: weapon.radius,
            mode: "crater",
            onImpactKind: "normal"
          });
        }
        continue;
      }

      if (s.splitAtApex && s.vy > 18) {
        s.splitAtApex = false;
        pushCue(step, s.x, s.y, "split", "#FB7185");
        triggerBlast(step, s.x, s.y, 12, 0, "crater", "#FB7185");
        for (const svxOff of [-115, -68, -22, 22, 68, 115]) {
          pushShell(nextWave, {
            x: s.x,
            y: s.y,
            vx: s.vx * 0.85 + svxOff,
            vy: s.vy + 24,
            gravityScale: gravityFactor,
            windScale: 0.4,
            color: "#FB7185",
            bouncesLeft: 0,
            digStepsLeft: 0,
            rollStepsLeft: 0,
            maxDmg: weapon.damage,
            radius: weapon.radius,
            mode: "crater",
            onImpactKind: "normal"
          });
        }
        continue;
      }

      if (params.recordTrace && step % 2 === 0) {
        points.push({ step, shellId: s.id, x: s.x, y: s.y, color: s.color });
      }

      // Side Wall rules
      if (s.x < 0 || s.x >= POCKET_TERRAIN_WIDTH) {
        if (wallMode === "wrap") {
          s.x = s.x < 0 ? POCKET_TERRAIN_WIDTH - 2 : 1;
          nextWave.push(s);
          continue;
        }
        if (wallMode === "bouncy" || s.bouncesLeft > 0) {
          bouncedOffWall = true;
          pushCue(step, Math.max(4, Math.min(POCKET_TERRAIN_WIDTH - 4, s.x)), s.y, "bounce", s.color);
          if (s.bouncesLeft > 0) s.bouncesLeft -= 1;
          s.vx = -s.vx * 0.85;
          s.x = Math.max(2, Math.min(POCKET_TERRAIN_WIDTH - 3, s.x));
          nextWave.push(s);
          continue;
        }
        continue;
      }

      if (s.y > POCKET_TERRAIN_HEIGHT + 20) continue;

      const groundY = getTerrainY(terrain, s.x);
      const directHitTank = Object.values(tankXs).some((tx) => {
        const ty = getTerrainY(terrain, tx) - 10;
        return Math.hypot(tx - s.x, ty - s.y) <= 13;
      });

      if (s.y >= groundY || directHitTank) {
        const hitY = Math.min(s.y, groundY);

        if (s.onImpactKind === "worm") {
          s.onImpactKind = "normal";
          s.wormStepsLeft = 32;
          s.y = hitY + 12;
          pushCue(step, s.x, hitY, "burrow", s.color);
          nextWave.push(s);
          continue;
        }

        if (s.onImpactKind === "meteor_beacon") {
          pushCue(step, s.x, hitY, "ion_strike", "#F97316");
          for (const offset of [-56, -28, 0, 28, 56]) {
            const dropX = Math.max(18, Math.min(POCKET_TERRAIN_WIDTH - 18, s.x + offset));
            pushShell(nextWave, {
              x: dropX,
              y: 4,
              vx: 25,
              vy: 230,
              gravityScale: 0.95,
              windScale: 0.1,
              color: "#F97316",
              bouncesLeft: 0,
              digStepsLeft: 0,
              rollStepsLeft: 0,
              maxDmg: weapon.damage,
              radius: weapon.radius,
              mode: "crater",
              onImpactKind: "normal"
            });
          }
          continue;
        }

        if (s.onImpactKind === "ion_beacon") {
          pushCue(step, s.x, hitY, "ion_strike", "#38BDF8");
          triggerBlast(step, s.x, hitY, weapon.radius, weapon.damage, "crater", "#38BDF8", undefined, 1.3);
          continue;
        }

        if (s.onImpactKind === "quake_parent") {
          triggerBlast(step, s.x, hitY, weapon.radius, weapon.damage, "crater", weapon.color, undefined, 1.3);
          const qLeft = (s.quakesLeft ?? 3) - 1;
          if (qLeft > 0) {
            const qDir = Math.sign(s.vx) || 1;
            const qx = Math.max(20, Math.min(POCKET_TERRAIN_WIDTH - 20, s.x + qDir * 44));
            pushShell(nextWave, {
              ...s,
              x: qx,
              y: getTerrainY(terrain, qx) - 4,
              vx: qDir * 120,
              vy: -95,
              quakesLeft: qLeft,
              onImpactKind: "quake_parent"
            });
          }
          continue;
        }

        if (
          params.weaponId === "digger" &&
          s.onImpactKind === "normal" &&
          !directHitTank &&
          s.digStepsLeft === 0 &&
          hitY < POCKET_TERRAIN_HEIGHT - 55
        ) {
          pushCue(step, s.x, hitY, "burrow", s.color);
          s.digStepsLeft = 14;
          nextWave.push(s);
          continue;
        }

        if (s.onImpactKind === "roller" && !directHitTank) {
          pushCue(step, s.x, hitY, "bounce", s.color);
          s.onImpactKind = "normal";
          s.rollStepsLeft = 42;
          s.y = hitY - 3;
          nextWave.push(s);
          continue;
        }

        if (s.onImpactKind === "spider_mine") {
          pushCue(step, s.x, hitY, "mine_plant", s.color);
          for (const offset of [-34, 0, 34]) {
            const mx = Math.max(20, Math.min(POCKET_TERRAIN_WIDTH - 20, Math.round(s.x + offset)));
            plantedMines.push({ x: mx, y: getTerrainY(terrain, mx) });
          }
          triggerBlast(step, s.x, hitY, 12, 8, "crater", s.color);
          continue;
        }

        if (s.onImpactKind === "jackhammer" && (s.drillsLeft ?? 0) > 0) {
          pushCue(step, s.x, hitY, "drill", s.color);
          triggerBlast(step, s.x, hitY, s.radius, s.maxDmg, "crater", s.color);
          s.drillsLeft = (s.drillsLeft ?? 1) - 1;
          s.y = hitY - 4;
          s.vx = 0;
          s.vy = -140;
          nextWave.push(s);
          continue;
        }

        if (s.bouncesLeft > 0) {
          bouncedOffWall = true;
          pushCue(step, s.x, groundY, "bounce", s.color);
          s.bouncesLeft -= 1;
          s.y = groundY - 3;
          s.vy = -Math.max(120, Math.abs(s.vy) * 0.72);
          s.vx *= 0.85;
          nextWave.push(s);
          continue;
        }

        if (s.onImpactKind === "air_strike_beacon") {
          pushCue(step, s.x, hitY, "split", weapon.color);
          for (const offset of [-32, 0, 32]) {
            const dropX = Math.max(18, Math.min(POCKET_TERRAIN_WIDTH - 18, s.x + offset));
            pushShell(nextWave, {
              x: dropX,
              y: 4,
              vx: 0,
              vy: 210,
              gravityScale: 0.9,
              windScale: 0,
              color: weapon.color,
              bouncesLeft: 0,
              digStepsLeft: 0,
              rollStepsLeft: 0,
              maxDmg: weapon.damage,
              radius: weapon.radius,
              mode: "crater",
              onImpactKind: "normal"
            });
          }
          continue;
        }

        if (s.onImpactKind === "pineapple_parent") {
          pushCue(step, s.x, hitY, "split", s.color);
          triggerBlast(step, s.x, hitY, 15, 10, "crater", s.color);
          for (const svx of [-85, -28, 28, 85]) {
            pushShell(nextWave, {
              x: s.x,
              y: hitY - 8,
              vx: svx,
              vy: -185,
              gravityScale: 1,
              windScale: 0.3,
              color: weapon.color,
              bouncesLeft: 0,
              digStepsLeft: 0,
              rollStepsLeft: 0,
              maxDmg: weapon.damage,
              radius: weapon.radius,
              mode: "crater",
              onImpactKind: "normal"
            });
          }
          continue;
        }

        if (s.onImpactKind === "napalm_parent") {
          pushCue(step, s.x, hitY, "split", "#F97316");
          triggerBlast(step, s.x, hitY, 18, 12, "crater", "#F97316");
          for (const nvx of [-90, -50, -15, 15, 50, 90]) {
            pushShell(nextWave, {
              x: s.x,
              y: hitY - 4,
              vx: nvx,
              vy: -95 - Math.abs(nvx) * 0.25,
              gravityScale: 1.15,
              windScale: 0.2,
              color: "#EF4444",
              bouncesLeft: 0,
              digStepsLeft: 0,
              rollStepsLeft: 0,
              maxDmg: weapon.damage,
              radius: weapon.radius,
              mode: "crater",
              onImpactKind: "normal"
            });
          }
          continue;
        }

        if (s.onImpactKind === "mud_geyser_parent") {
          pushCue(step, s.x, hitY, "split", "#92400E");
          triggerBlast(
            step,
            s.x,
            hitY,
            ultraMud ? 42 : 26,
            ultraMud ? 22 : 12,
            "mud",
            "#78350F",
            ultraMud ? 56 : 28
          );
          const globVxs = ultraMud ? [-105, -35, 35, 105] : [-75, 0, 75];
          for (const mvx of globVxs) {
            pushShell(nextWave, {
              x: s.x,
              y: hitY - 6,
              vx: mvx,
              vy: -145,
              gravityScale: 1.05,
              windScale: 0.15,
              color: "#92400E",
              bouncesLeft: 0,
              digStepsLeft: 0,
              rollStepsLeft: 0,
              maxDmg: effectiveDamage,
              radius: effectiveRadius,
              mode: "mud",
              heightDelta: ultraMud ? 66 : 34,
              onImpactKind: "normal"
            });
          }
          continue;
        }

        if (s.onImpactKind === "hopper" && (s.hopsLeft ?? 0) > 0) {
          pushCue(step, s.x, hitY, "hopper", s.color);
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
          s.heightDelta,
          s.knockbackScale ?? 1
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
    tankXAfter: tankXs,
    impacts,
    damageTotals,
    selfDamageTotal,
    buryBonus,
    buriedTargets,
    unburiedTargets,
    muddiedTargets,
    plantedMud,
    bouncedOffWall,
    plantedMines,
    points,
    timedImpacts,
    ...(params.recordTrace ? { timedCues } : {}),
    totalSteps: step
  };
}
