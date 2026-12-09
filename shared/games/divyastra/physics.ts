import { cryptoRandomInt } from "../../random";
import { DIVYA_ASTRAS } from "./astras";
import {
  DIVYA_TERRAIN_HEIGHT,
  DIVYA_TERRAIN_WIDTH,
  type DivyaAstraId,
  type DivyaChariotState,
  type DivyaComboEvent,
  type DivyaImpactEvent,
  type DivyaProjectilePoint,
  type DivyaRealmId,
  type DivyaTerrainSurface
} from "./types";

export const DIVYA_GRAVITY = 310;
export const DIVYA_DT = 1 / 60;
export const CHARIOT_HIT_RADIUS = 24;

function randRange(min: number, max: number): number {
  return min + cryptoRandomInt(max - min + 1);
}

export function generateDivyaTerrain(realm: DivyaRealmId = "devaloka_sky"): number[] {
  const terrain = new Array<number>(DIVYA_TERRAIN_WIDTH);
  const phaseA = randRange(0, 314) / 100;
  const phaseB = randRange(0, 628) / 100;
  const baseMid = DIVYA_TERRAIN_HEIGHT * 0.79;

  for (let x = 0; x < DIVYA_TERRAIN_WIDTH; x++) {
    const nx = x / DIVYA_TERRAIN_WIDTH;
    const edgePlateau = Math.sin(nx * Math.PI);
    let y = baseMid;

    if (realm === "kurukshetra_twilight") {
      y +=
        Math.sin(nx * Math.PI * 2.4 + phaseA) * 26 +
        Math.cos(nx * Math.PI * 6.5 + phaseB) * 10;
    } else if (realm === "patala_magma") {
      y +=
        Math.sin(nx * Math.PI * 3.1 + phaseA) * 30 -
        Math.pow(Math.abs(nx - 0.5) * 2, 1.4) * 22;
    } else if (realm === "kshira_cosmos") {
      y +=
        Math.cos(nx * Math.PI * 2.1 + phaseA) * 32 +
        Math.sin(nx * Math.PI * 5.2 + phaseB) * 14;
    } else {
      // devaloka_sky: twin cliff perches lowered for expansive sky arena
      const twin = Math.cos((nx - 0.5) * Math.PI * 2.2) * 30;
      y += twin * edgePlateau + Math.sin(nx * 14 + phaseB) * 10;
    }

    terrain[x] = Math.round(Math.max(255, Math.min(DIVYA_TERRAIN_HEIGHT - 28, y)));
  }

  return terrain;
}

export function getDivyaTerrainY(terrain: number[], x: number): number {
  const xi = Math.max(0, Math.min(DIVYA_TERRAIN_WIDTH - 1, Math.round(x)));
  return terrain[xi] ?? DIVYA_TERRAIN_HEIGHT - 80;
}

function carveOrRaiseTerrain(
  terrain: number[],
  surface: DivyaTerrainSurface[],
  timers: number[],
  cx: number,
  radius: number,
  mode: "carve" | "raise_mountain",
  paintSurface: DivyaTerrainSurface,
  paintDuration: number
): void {
  const xStart = Math.max(0, Math.floor(cx - radius));
  const xEnd = Math.min(DIVYA_TERRAIN_WIDTH - 1, Math.ceil(cx + radius));
  for (let x = xStart; x <= xEnd; x++) {
    const dx = Math.abs(x - cx) / Math.max(1, radius);
    if (dx > 1) continue;
    const falloff = Math.cos((dx * Math.PI) / 2);
    if (mode === "raise_mountain") {
      const lift = radius * 1.45 * Math.pow(falloff, 0.85);
      terrain[x] = Math.max(115, Math.round((terrain[x] ?? 300) - lift));
    } else {
      const depth = radius * 0.72 * falloff;
      terrain[x] = Math.min(DIVYA_TERRAIN_HEIGHT - 30, Math.round((terrain[x] ?? 300) + depth));
    }
    if (paintSurface !== "normal" && dx <= 0.92) {
      surface[x] = paintSurface;
      timers[x] = paintDuration;
    }
  }
}

export interface DivyaSimOutput {
  trajectories: DivyaProjectilePoint[][];
  impacts: DivyaImpactEvent[];
  flightSteps: number;
  windAfterShot: number;
  comboEvent?: DivyaComboEvent;
  statusBanner?: string;
}

export function simulateDivyaShot(params: {
  astra: DivyaAstraId;
  shooterId: string;
  startX: number;
  startY: number;
  angle: number;
  power: number;
  wind: number;
  terrain: number[];
  terrainSurface: DivyaTerrainSurface[];
  terrainTimers: number[];
  chariots: Record<string, DivyaChariotState>;
}): DivyaSimOutput {
  const {
    astra,
    shooterId,
    startX,
    startY,
    angle,
    power,
    wind,
    terrain,
    terrainSurface,
    terrainTimers,
    chariots
  } = params;

  const def = DIVYA_ASTRAS[astra];
  if (astra === "brahmadanda") {
    return {
      trajectories: [[{ x: startX, y: startY, t: 0 }]],
      impacts: [
        {
          x: startX,
          y: startY,
          radius: 42,
          damageByPlayer: {},
          terrainSurface: "normal"
        }
      ],
      flightSteps: 28,
      windAfterShot: wind,
      statusBanner: "Brahmadanda Staff Planted — Cosmic Barrier Active (1 Turn)"
    };
  }

  const rad = (angle * Math.PI) / 180;
  const speed = (225 + power * 4.55) * def.speedMultiplier;
  const effectiveWind = astra === "brahmastra" || astra === "vayavyastra" ? wind * 0.25 : wind;

  const isMultiBolt = astra === "indrastra";
  const isTunnel = astra === "bhaumastra";

  const traces: DivyaProjectilePoint[][] = [];
  const impactPoints: { x: number; y: number; subDamageScale: number; forceSplash?: boolean }[] = [];
  let maxSteps = 0;

  if (isMultiBolt) {
    // Primary bolt follows arc to apex, then drops 3 lightning spears
    const mainTrace: DivyaProjectilePoint[] = [];
    let x = startX;
    let y = startY;
    let vx = Math.cos(rad) * speed;
    let vy = -Math.sin(rad) * speed;
    let splitDone = false;
    let apexX = startX;
    let apexY = startY;

    for (let step = 0; step < 360; step++) {
      mainTrace.push({ x, y, vx, vy, t: step });
      vx += effectiveWind * 1.15 * DIVYA_DT;
      vy += DIVYA_GRAVITY * DIVYA_DT;
      x += vx * DIVYA_DT;
      y += vy * DIVYA_DT;

      if (!splitDone && vy > 0 && step > 12) {
        splitDone = true;
        apexX = x;
        apexY = y;
        break;
      }
      if (x < -40 || x > DIVYA_TERRAIN_WIDTH + 40) break;
      const ty = getDivyaTerrainY(terrain, x);
      if (y >= ty) {
        apexX = x;
        apexY = y;
        break;
      }
    }
    traces.push(mainTrace);
    maxSteps = Math.max(maxSteps, mainTrace.length);

    for (const spreadVx of [-75, 0, 75]) {
      const boltTrace: DivyaProjectilePoint[] = [];
      let bx = apexX;
      let by = apexY;
      let bvx = vx * 0.68 + spreadVx;
      let bvy = Math.max(85, vy + 95);
      for (let s = 0; s < 220; s++) {
        boltTrace.push({ x: bx, y: by, vx: bvx, vy: bvy, t: mainTrace.length + s });
        bvy += DIVYA_GRAVITY * 1.25 * DIVYA_DT;
        bx += bvx * DIVYA_DT;
        by += bvy * DIVYA_DT;
        if (bx < 0 || bx >= DIVYA_TERRAIN_WIDTH) break;
        const ty = getDivyaTerrainY(terrain, bx);
        let hitBody = false;
        for (const c of Object.values(chariots)) {
          if (c.playerId === shooterId && mainTrace.length + s < 16) continue;
          if (Math.hypot(bx - c.x, by - (c.y - 16)) <= CHARIOT_HIT_RADIUS) {
            hitBody = true;
            break;
          }
        }
        if (hitBody || by >= ty) {
          impactPoints.push({ x: bx, y: Math.min(by, ty), subDamageScale: 0.45 });
          break;
        }
      }
      traces.push(boltTrace);
      maxSteps = Math.max(maxSteps, mainTrace.length + boltTrace.length);
    }
  } else {
    const trace: DivyaProjectilePoint[] = [];
    let x = startX;
    let y = startY;
    let vx = Math.cos(rad) * speed;
    let vy = -Math.sin(rad) * speed;
    let undergroundSteps = 0;

    for (let step = 0; step < 420; step++) {
      const ty = getDivyaTerrainY(terrain, x);
      const isUnderground = isTunnel && step > 10 && y > ty;
      trace.push({ x, y, vx, vy, t: step, underground: isUnderground });

      if (isUnderground) {
        undergroundSteps++;
        // Dig smoothly beneath mountains and curve up when close to rival or after 55 steps
        const rival = Object.values(chariots).find((c) => c.playerId !== shooterId);
        const closeToRival = rival ? Math.abs(x - rival.x) < 28 : false;
        vx *= 0.996;
        vy = closeToRival || undergroundSteps > 48 ? Math.min(-135, vy - 280 * DIVYA_DT) : Math.max(-25, Math.min(35, vy * 0.85));
        x += vx * DIVYA_DT;
        y += vy * DIVYA_DT;
        if ((closeToRival || undergroundSteps > 52) && y <= ty + 8) {
          impactPoints.push({ x, y: ty, subDamageScale: 1 });
          break;
        }
      } else {
        vx += effectiveWind * 1.15 * DIVYA_DT;
        vy += DIVYA_GRAVITY * DIVYA_DT;
        x += vx * DIVYA_DT;
        y += vy * DIVYA_DT;

        let directHit = false;
        for (const c of Object.values(chariots)) {
          if (c.playerId === shooterId && step < 16) continue;
          if (Math.hypot(x - c.x, y - (c.y - 16)) <= CHARIOT_HIT_RADIUS) {
            directHit = true;
            break;
          }
        }
        if (directHit) {
          impactPoints.push({ x, y, subDamageScale: 1 });
          break;
        }
        if (x < -10 || x >= DIVYA_TERRAIN_WIDTH + 10) {
          break;
        }
        if (y >= ty && (!isTunnel || step <= 10 || undergroundSteps > 0)) {
          impactPoints.push({ x, y: ty, subDamageScale: 1 });
          break;
        }
      }
      if (x < -20 || x >= DIVYA_TERRAIN_WIDTH + 20 || y > DIVYA_TERRAIN_HEIGHT + 60) {
        break;
      }
    }
    traces.push(trace);
    maxSteps = trace.length;
  }

  const impacts: DivyaImpactEvent[] = [];
  let comboEvent: DivyaComboEvent | undefined;
  let statusBanner: string | undefined;
  let nextWind = wind;

  if (astra === "vayavyastra") {
    const dir = startX < DIVYA_TERRAIN_WIDTH / 2 ? 1 : -1;
    nextWind = Math.max(-20, Math.min(20, dir * 16));
    statusBanner = `Vayavyastra Gale Shifts Wind (${nextWind > 0 ? `+${nextWind}` : nextWind})`;
  }

  for (const pt of impactPoints) {
    const cx = Math.max(0, Math.min(DIVYA_TERRAIN_WIDTH - 1, Math.round(pt.x)));
    const scanR = Math.max(8, Math.round(def.radius * 0.55));
    let hasFire = false;
    let hasFlood = false;
    let hasRock = false;
    for (
      let sx = Math.max(0, cx - scanR);
      sx <= Math.min(DIVYA_TERRAIN_WIDTH - 1, cx + scanR);
      sx += 2
    ) {
      const sVal = terrainSurface[sx];
      if (sVal === "fire") hasFire = true;
      else if (sVal === "flood") hasFlood = true;
      else if (sVal === "rock") hasRock = true;
    }

    let localCombo: DivyaComboEvent | undefined;
    let damageBoost = 1;
    let paintedSurface: DivyaTerrainSurface = "scorched";
    let paintTurns = 2;

    if (astra === "agneyastra") {
      paintedSurface = "fire";
      paintTurns = 3;
      if (hasFlood) {
        localCombo = "steam_storm";
        statusBanner = "Steam Storm Triggered — Flames Met Flooded Ground!";
      }
    } else if (astra === "varunastra") {
      paintedSurface = "flood";
      paintTurns = 3;
      if (hasFire) {
        localCombo = "steam_storm";
        paintedSurface = "flood";
        statusBanner = "Steam Storm! Varunastra Doused Burning Flames!";
      }
    } else if (astra === "indrastra") {
      paintedSurface = hasFlood ? "flood" : "scorched";
      paintTurns = 2;
      if (hasFlood) {
        damageBoost = 1.5;
        localCombo = "conductive_surge";
        statusBanner = "Conductive Surge! 1.5× Lightning Across Flooded Ground!";
      }
    } else if (astra === "vayavyastra") {
      if (hasFire) {
        damageBoost = 1.35;
        localCombo = "inferno_vortex";
        paintedSurface = "fire";
        paintTurns = 3;
        statusBanner = "Inferno Vortex! Wind Fanned Flames Across the Ridge!";
      } else {
        paintedSurface = "normal";
        paintTurns = 0;
      }
    } else if (astra === "parvatastra") {
      paintedSurface = "rock";
      paintTurns = 6;
    } else if (astra === "bhaumastra") {
      if (hasRock) {
        damageBoost = 1.3;
        localCombo = "seismic_shatter";
        statusBanner = "Seismic Shatter! Bhaumastra Obliterated Mountain Cover!";
      }
      paintedSurface = "scorched";
    } else if (astra === "brahmastra") {
      paintedSurface = "scorched";
      paintTurns = 4;
    }

    if (localCombo && !comboEvent) comboEvent = localCombo;

    carveOrRaiseTerrain(
      terrain,
      terrainSurface,
      terrainTimers,
      cx,
      def.radius,
      astra === "parvatastra" ? "raise_mountain" : "carve",
      paintedSurface,
      paintTurns
    );

    const damageByPlayer: Record<string, number> = {};
    for (const c of Object.values(chariots)) {
      const cSurface = terrainSurface[Math.max(0, Math.min(DIVYA_TERRAIN_WIDTH - 1, Math.round(c.x)))];
      const conductiveBonus = astra === "indrastra" && cSurface === "flood" ? 1.5 : 1;
      const dist = Math.hypot(c.x - pt.x, c.y - 12 - pt.y);
      const effectiveRadius = def.radius + CHARIOT_HIT_RADIUS;
      if (dist <= effectiveRadius) {
        if (c.brahmadandaTurns > 0 && c.playerId !== shooterId && astra !== "basic_arrow") {
          damageByPlayer[c.playerId] = 0;
          comboEvent = "cosmic_countered";
          statusBanner = `Brahmadanda Absorbed ${def.name}!`;
          impacts.push({
            x: pt.x,
            y: pt.y,
            radius: def.radius,
            damageByPlayer,
            blockedByBrahmadanda: true,
            comboTriggered: "cosmic_countered",
            raisedMountain: astra === "parvatastra",
            terrainSurface: paintedSurface
          });
          continue;
        }
        const proximity = Math.max(0.28, 1 - dist / (effectiveRadius + 8));
        const stanceMult = c.stance === "brace" ? 0.8 : 1;
        const dmg = Math.max(
          2,
          Math.round(def.damage * pt.subDamageScale * proximity * Math.max(damageBoost, conductiveBonus) * stanceMult)
        );
        damageByPlayer[c.playerId] = dmg;

        // Apply knockback on Wind & Water
        if (c.playerId !== shooterId && (astra === "vayavyastra" || astra === "varunastra")) {
          const pushDir = c.x >= pt.x ? 1 : -1;
          c.x = Math.max(58, Math.min(DIVYA_TERRAIN_WIDTH - 58, c.x + pushDir * (astra === "vayavyastra" ? 42 : 24)));
        }
        if (c.playerId !== shooterId && astra === "agneyastra" && localCombo !== "steam_storm") {
          c.burnTurns = 2;
        }
        if (c.playerId !== shooterId && astra === "varunastra" && c.burnTurns > 0) {
          c.burnTurns = 0;
        }
      }
    }

    if (
      impacts.length === 0 ||
      impacts[impacts.length - 1]!.x !== pt.x ||
      !impacts[impacts.length - 1]!.blockedByBrahmadanda
    ) {
      impacts.push({
        x: pt.x,
        y: pt.y,
        radius: def.radius,
        damageByPlayer,
        comboTriggered: localCombo,
        raisedMountain: astra === "parvatastra",
        terrainSurface: paintedSurface
      });
    }
  }

  return {
    trajectories: traces,
    impacts,
    flightSteps: Math.max(24, maxSteps),
    windAfterShot: nextWind,
    comboEvent,
    statusBanner
  };
}

export function pickBotDivyaShot(state: {
  bot: DivyaChariotState;
  rival: DivyaChariotState;
  wind: number;
  terrain: number[];
  terrainSurface: DivyaTerrainSurface[];
}): { astra: DivyaAstraId; angle: number; power: number } {
  const { bot, rival, wind, terrain, terrainSurface } = state;

  // Defensive counterplay if rival sits at Supreme Tapasya
  if (rival.tapasya >= 80 && bot.tapasya >= 50 && bot.brahmadandaTurns === 0) {
    return { astra: "brahmadanda", angle: bot.angle, power: bot.power };
  }

  const rivalSurface = terrainSurface[Math.max(0, Math.min(DIVYA_TERRAIN_WIDTH - 1, Math.round(rival.x)))];
  let chosenAstra: DivyaAstraId = "basic_arrow";
  if (bot.tapasya >= 80) {
    chosenAstra = "brahmastra";
  } else if (bot.tapasya >= 25 && rivalSurface === "flood") {
    chosenAstra = "indrastra";
  } else if (bot.tapasya >= 20) {
    const midX = Math.round((bot.x + rival.x) / 2);
    const highRidge = getDivyaTerrainY(terrain, midX) < Math.min(bot.y, rival.y) - 65;
    if (highRidge) chosenAstra = "bhaumastra";
    else if (bot.tapasya >= 25 && cryptoRandomInt(100) < 35) chosenAstra = "indrastra";
    else chosenAstra = cryptoRandomInt(100) < 40 ? "agneyastra" : cryptoRandomInt(100) < 55 ? "varunastra" : "vayavyastra";
  } else if (bot.tapasya >= 15) {
    chosenAstra = cryptoRandomInt(100) < 45 ? "agneyastra" : cryptoRandomInt(100) < 60 ? "varunastra" : "vayavyastra";
  }

  const dx = rival.x - bot.x;
  const facingLeft = dx < 0;
  const baseElevation = facingLeft ? 132 : 48;
  let bestAngle = facingLeft ? 132 : 48;
  let bestPower = 62;
  let bestErr = Number.POSITIVE_INFINITY;

  const def = DIVYA_ASTRAS[chosenAstra];
  const grav = DIVYA_GRAVITY;
  const effWind = chosenAstra === "brahmastra" || chosenAstra === "vayavyastra" ? wind * 0.25 : wind;

  for (let pwr = 35; pwr <= 96; pwr += 7) {
    for (let degOffset = -14; degOffset <= 14; degOffset += 7) {
      const candAngle = Math.max(12, Math.min(168, baseElevation + degOffset));
      const rad = (candAngle * Math.PI) / 180;
      const spd = (225 + pwr * 4.55) * def.speedMultiplier;
      let x = bot.x;
      let y = bot.y - 24;
      let vx = Math.cos(rad) * spd;
      let vy = -Math.sin(rad) * spd;

      for (let s = 0; s < 260; s++) {
        vx += effWind * 1.15 * DIVYA_DT;
        vy += grav * DIVYA_DT;
        x += vx * DIVYA_DT;
        y += vy * DIVYA_DT;
        const d = Math.hypot(x - rival.x, y - (rival.y - 16));
        if (d < bestErr) {
          bestErr = d;
          bestAngle = candAngle;
          bestPower = pwr;
        }
        if (x < 0 || x >= DIVYA_TERRAIN_WIDTH || y >= getDivyaTerrainY(terrain, x)) break;
      }
    }
  }

  return {
    astra: chosenAstra,
    angle: Math.round(Math.max(10, Math.min(170, bestAngle + randRange(-2, 2)))),
    power: Math.round(Math.max(25, Math.min(98, bestPower + randRange(-3, 3))))
  };
}
