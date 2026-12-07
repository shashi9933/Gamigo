import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import {
  ALL_POCKET_WEAPON_IDS,
  applyTerrainMod,
  generateProceduralTerrain,
  getTerrainY,
  POCKET_WEAPONS,
  simulateWeaponShot
} from "./physics";
import {
  MAX_MOVES_PER_MATCH,
  POCKET_TERRAIN_WIDTH,
  type PocketDraftMode,
  type PocketMine,
  type PocketMudZone,
  type PocketShotReplay,
  type PocketTanksAction,
  type PocketTanksConfig,
  type PocketTanksMasterState,
  type PocketTanksPublicState,
  type PocketTerrainBiome,
  type PocketTerrainPreset,
  type PocketWeaponId
} from "./types";

export const defaultPocketTanksConfig: PocketTanksConfig = {
  mode: "classic",
  rounds: 5,
  draftEnabled: true,
  draftMode: "alternating",
  terrainPreset: "hills",
  terrainTheme: "classic_hills",
  wallMode: "open",
  windMode: "dynamic",
  suddenDeath2x: true
};

export function deriveTerrainBiome(
  preset?: PocketTerrainPreset,
  explicitTheme?: PocketTerrainBiome
): PocketTerrainBiome {
  if (explicitTheme) return explicitTheme;
  if (preset === "desert_dunes") return "desert_dunes";
  if (preset === "crater_moon") return "lunar_craters";
  if (preset === "ice_world") return "ice_world";
  if (preset === "lava_land") return "lava_land";
  return "classic_hills";
}

const HEAVY_METAL_POOL: PocketWeaponId[] = [
  "big_bertha",
  "mega_nuke",
  "thermobaric",
  "ion_cannon",
  "meteor_shower",
  "seismic_quake",
  "sand_worm",
  "napalm",
  "air_strike",
  "jackhammer",
  "cluster_bomb",
  "plasma_orb",
  "mud_tsunami",
  "mud_splash",
  "roller",
  "spider_mine",
  "bouncer",
  "dirt_ball",
  "digger",
  "pineapple",
  "carpet_bomb",
  "lava_bomb",
  "bunker_buster",
  "solar_flare",
  "emp_blast",
  "lightning_rod",
  "black_hole",
  "chain_mine"
];

const SNIPER_DUEL_POOL: PocketWeaponId[] = [
  "sniper",
  "laser_beam",
  "railgun",
  "heat_seeker",
  "bouncer",
  "ricochet_star",
  "phantom_shell",
  "sonic_boom",
  "mirv_pod",
  "air_strike",
  "three_shot",
  "single_shot",
  "digger"
];

function gravityForMode(
  mode: PocketTanksConfig["mode"],
  preset?: PocketTerrainPreset,
  theme?: PocketTerrainBiome
): number {
  if (mode === "moon_low_g" || preset === "crater_moon" || theme === "lunar_craters") {
    return 0.54;
  }
  return 1;
}

function nextWind(mode: "dynamic" | "off" | "blind"): number {
  if (mode === "off") return 0;
  return cryptoRandomInt(41) - 20; // -20..+20
}

function snakeTurnIndex(draftStep: number): 0 | 1 {
  const pair = Math.floor(draftStep / 2);
  const pos = draftStep % 2;
  return pair % 2 === 0 ? (pos === 0 ? 0 : 1) : (pos === 0 ? 1 : 0);
}

function draftTurnIndex(draftStep: number, draftMode: PocketDraftMode): 0 | 1 {
  if (draftMode === "alternating") {
    return (draftStep % 2 === 0 ? 0 : 1);
  }
  return snakeTurnIndex(draftStep);
}

function isInMudZone(x: number, mudZones: PocketMudZone[] = []): boolean {
  return mudZones.some((z) => Math.abs(x - z.x) <= z.radius + 8);
}

function normalizeRounds(raw: number | undefined): 3 | 5 | 6 | 7 | 8 | 9 | 10 {
  if (raw === 3) return 3;
  const clamped = Math.max(5, Math.min(10, Math.round(raw ?? 5)));
  return clamped as 5 | 6 | 7 | 8 | 9 | 10;
}
function addFeat(list: string[], badge: string): string[] {
  return list.includes(badge) ? list : [...list, badge];
}

function advanceAfterShot(
  state: PocketTanksMasterState,
  gameLabel = "Tank Blitz"
): PocketTanksMasterState {
  const [p1, p2] = state.playerOrder;
  const s1 = state.shotsTaken[p1] ?? 0;
  const s2 = state.shotsTaken[p2] ?? 0;

  if (s1 >= state.totalVolleys && s2 >= state.totalVolleys) {
    const score1 = state.scores[p1] ?? 0;
    const score2 = state.scores[p2] ?? 0;
    const winnerIds =
      score1 > score2 ? [p1] : score2 > score1 ? [p2] : [p1, p2];
    return {
      ...state,
      phase: "match_over",
      winnerIds,
      lastEvent:
        winnerIds.length === 2
          ? `${gameLabel} tied at ${score1} – ${score2}!`
          : `${gameLabel} finished! Final Score ${score1} – ${score2}.`
    };
  }

  const nextIdx: 0 | 1 = state.currentTurnIndex === 0 ? 1 : 0;
  const nextVolley = Math.min(state.totalVolleys, Math.min(s1, s2) + 1);
  return {
    ...state,
    currentTurnIndex: nextIdx,
    volleyNumber: nextVolley,
    wind: nextWind(state.config.windMode)
  };
}

export function applyPocketTanksAction(
  state: PocketTanksMasterState,
  playerId: string,
  action: PocketTanksAction,
  options: { ultraMud?: boolean; gameLabel?: string } = {}
): PocketTanksMasterState {
  if (action.type === "pick_weapon") {
    const removeIdx = state.draftPool.indexOf(action.weaponId);
    const nextPool =
      removeIdx >= 0
        ? [
            ...state.draftPool.slice(0, removeIdx),
            ...state.draftPool.slice(removeIdx + 1)
          ]
        : state.draftPool;
    const nextArsenal = [...(state.arsenals[playerId] ?? []), action.weaponId];
    const arsenals = { ...state.arsenals, [playerId]: nextArsenal };
    const doneDraft = nextPool.length === 0;
    const nextStep = state.draftStep + 1;
    const weaponName = POCKET_WEAPONS[action.weaponId].name;

    return {
      ...state,
      draftPool: nextPool,
      draftStep: nextStep,
      arsenals,
      phase: doneDraft ? "aim" : "draft",
      currentTurnIndex: doneDraft
        ? 0
        : draftTurnIndex(nextStep, state.config.draftMode ?? "alternating"),
      lastEvent: doneDraft
        ? `Arsenal locked! Volley 1/${state.totalVolleys}: Fire at will!`
        : `Drafted ${weaponName}.`
    };
  }

  if (action.type === "AIM") {
    return {
      ...state,
      lastAngle: { ...state.lastAngle, [playerId]: Math.round(action.angle) },
      lastPower: { ...state.lastPower, [playerId]: Math.round(action.power) }
    };
  }

  if (action.type === "MOVE") {
    const currentX = state.tankX[playerId] ?? 120;
    const oppId = state.playerOrder.find((id) => id !== playerId)!;
    const oppX = state.tankX[oppId] ?? 680;
    const stuckInMud =
      Boolean(state.muddiedPlayers?.[playerId]) ||
      isInMudZone(currentX, state.mudZones);
    const stepPx = stuckInMud ? 26 : 56;
    let candidate = Math.max(
      26,
      Math.min(POCKET_TERRAIN_WIDTH - 26, currentX + action.direction * stepPx)
    );
    if (Math.abs(candidate - oppX) < 34) {
      candidate = currentX;
    }

    let nextTerrain = state.terrain;
    const nextScores = { ...state.scores };
    const remainingMines: PocketMine[] = [];
    let mineNote = "";
    let triggeredMineBlast = state.lastMineBlast ?? null;

    for (const m of state.mines) {
      if (Math.abs(m.x - candidate) <= 24 && m.ownerId !== playerId) {
        nextTerrain = [...nextTerrain];
        applyTerrainMod(nextTerrain, m.x, 22, "crater");
        nextScores[m.ownerId] = (nextScores[m.ownerId] ?? 0) + 25;
        triggeredMineBlast = {
          seq: (state.lastMineBlast?.seq ?? 0) + 1,
          x: m.x,
          y: getTerrainY(nextTerrain, m.x),
          radius: 22,
          damage: 25,
          ownerId: m.ownerId,
          victimId: playerId
        };
        mineNote = " Triggers Spider Mine (+25 to trapper)!";
      } else {
        remainingMines.push(m);
      }
    }

    const stillMuddy = isInMudZone(candidate, state.mudZones);
    return {
      ...state,
      terrain: nextTerrain,
      mines: remainingMines,
      lastMineBlast: triggeredMineBlast,
      scores: nextScores,
      tankX: { ...state.tankX, [playerId]: candidate },
      buriedPlayers: { ...state.buriedPlayers, [playerId]: false },
      muddiedPlayers: { ...(state.muddiedPlayers ?? {}), [playerId]: stillMuddy },
      movesRemaining: {
        ...state.movesRemaining,
        [playerId]: Math.max(0, (state.movesRemaining[playerId] ?? 0) - 1)
      },
      lastEvent: `Tank moved ${stuckInMud ? "slowly through mud " : ""}(${candidate < currentX ? "Left" : "Right"}).${mineNote}`
    };
  }

  if (action.type === "FIRE") {
    const arsenal = state.arsenals[playerId] ?? [];
    const removeIdx = arsenal.indexOf(action.weaponId);
    const nextArsenal =
      removeIdx >= 0
        ? [...arsenal.slice(0, removeIdx), ...arsenal.slice(removeIdx + 1)]
        : arsenal;

    const angle = Math.round(action.angle);
    const startX = state.tankX[playerId] ?? 120;
    const isBuried = Boolean(state.buriedPlayers[playerId]);
    const isMuddied =
      Boolean(state.muddiedPlayers?.[playerId]) ||
      isInMudZone(startX, state.mudZones);
    const rawPower = Math.round(action.power);
    const effectivePower =
      isBuried || isMuddied ? Math.max(15, Math.round(rawPower * 0.8)) : rawPower;
    const startY = getTerrainY(state.terrain, startX) - 12;
    const isFinalVolley2x =
      state.config.suddenDeath2x && state.volleyNumber >= state.totalVolleys;
    const multiplier = isFinalVolley2x ? 2 : 1;

    const gravityMult = gravityForMode(
      state.config?.mode,
      state.config?.terrainPreset,
      state.config?.terrainTheme
    );
    const terrainSnapshot = [...state.terrain];
    const sim = simulateWeaponShot({
      terrain: state.terrain,
      tankX: state.tankX,
      shooterId: playerId,
      weaponId: action.weaponId,
      angle,
      power: effectivePower,
      wind: state.wind,
      startX,
      startY,
      wallMode: state.config.wallMode,
      gravityMultiplier: gravityMult,
      multiplier,
      recordTrace: false,
      ultraMud: Boolean(options.ultraMud)
    });

    const shotDmg = sim.damageTotals[playerId] ?? 0;
    const oppId = state.playerOrder.find((id) => id !== playerId)!;
    const distBetween = Math.abs((state.tankX[oppId] ?? 680) - startX);
    const nextScores = {
      ...state.scores,
      [playerId]: (state.scores[playerId] ?? 0) + shotDmg
    };
    const nextHits = {
      ...state.hitsLanded,
      [playerId]: (state.hitsLanded[playerId] ?? 0) + (shotDmg > 0 ? 1 : 0)
    };

    const nextBuried = { ...state.buriedPlayers, [playerId]: false };
    for (const uId of sim.unburiedTargets) {
      nextBuried[uId] = false;
    }
    for (const bId of sim.buriedTargets) {
      nextBuried[bId] = true;
    }
    const nextMuddied = { ...(state.muddiedPlayers ?? {}), [playerId]: false };
    for (const uId of sim.unburiedTargets) {
      nextMuddied[uId] = isInMudZone(sim.tankXAfter[uId] ?? state.tankX[uId] ?? 120, state.mudZones);
    }
    for (const mId of sim.muddiedTargets) {
      nextMuddied[mId] = true;
    }

    const newMudZones: PocketMudZone[] = sim.plantedMud.map((pt, i) => ({
      id: `mud_${state.shotSeq + 1}_${i}`,
      ownerId: playerId,
      x: pt.x,
      radius: pt.radius
    }));
    const allMudZones = [...(state.mudZones ?? []), ...newMudZones].slice(-12);

    const newMines: PocketMine[] = sim.plantedMines.map((pt, i) => ({
      id: `m_${state.shotSeq + 1}_${i}`,
      ownerId: playerId,
      x: pt.x,
      y: pt.y
    }));
    const survivingMines = (sim.mineClearZones?.length ?? 0) > 0
      ? state.mines.filter(
          (m) =>
            m.ownerId === playerId ||
            !(sim.mineClearZones ?? []).some((z) => Math.abs(m.x - z.x) <= z.radius)
        )
      : state.mines;
    const allMines = [...survivingMines, ...newMines];

    let myFeats = [...(state.featsByPlayer[playerId] ?? [])];
    if (shotDmg > 0 && distBetween > 475 && !sim.bouncedOffWall) {
      myFeats = addFeat(myFeats, "🎯 Sniper Elite");
    }
    if (sim.buryBonus > 0) {
      myFeats = addFeat(myFeats, "⛏️ Grave Digger");
    }
    if (shotDmg > 0 && sim.bouncedOffWall) {
      myFeats = addFeat(myFeats, "🔁 Bank Shot");
    }
    if (isFinalVolley2x && shotDmg > 0) {
      myFeats = addFeat(myFeats, "⚡ 2× Sudden Death");
    }

    const nextSeq = state.shotSeq + 1;
    const weaponName = POCKET_WEAPONS[action.weaponId].name;
    const replay: PocketShotReplay = {
      seq: nextSeq,
      shooterId: playerId,
      weaponId: action.weaponId,
      angle,
      power: effectivePower,
      wind: state.wind,
      wallMode: state.config.wallMode,
      gravityMultiplier: gravityMult,
      multiplier,
      startX,
      startY,
      tankXsBefore: { ...state.tankX },
      tankXsAfter: { ...sim.tankXAfter },
      terrainBefore: terrainSnapshot,
      flightSteps: sim.totalSteps,
      lastHitTotalDamage: shotDmg,
      buryBonus: sim.buryBonus,
      selfDamage: sim.selfDamageTotal,
      bouncedOffWall: sim.bouncedOffWall,
      impacts: sim.impacts
    };

    const isNewBest =
      !state.bestShotReplay || shotDmg > state.bestShotReplay.lastHitTotalDamage;
    const nextBest: PocketShotReplay | null = isNewBest
      ? replay
      : state.bestShotReplay;

    const nextState: PocketTanksMasterState = {
      ...state,
      terrain: sim.terrainAfter,
      tankX: sim.tankXAfter,
      arsenals: { ...state.arsenals, [playerId]: nextArsenal },
      scores: nextScores,
      hitsLanded: nextHits,
      buriedPlayers: nextBuried,
      muddiedPlayers: nextMuddied,
      mudZones: allMudZones,
      mines: allMines,
      shotsTaken: {
        ...state.shotsTaken,
        [playerId]: (state.shotsTaken[playerId] ?? 0) + 1
      },
      lastAngle: { ...state.lastAngle, [playerId]: angle },
      lastPower: { ...state.lastPower, [playerId]: rawPower },
      shotSeq: nextSeq,
      lastShotReplay: replay,
      bestShotReplay: nextBest,
      featsByPlayer: { ...state.featsByPlayer, [playerId]: myFeats },
      lastEvent:
        sim.muddiedTargets.length > 0
          ? `${weaponName} mud-engulfed rival (+${sim.buryBonus} Mud Bonus)!`
          : sim.buryBonus > 0
            ? `${weaponName} buried rival (+${sim.buryBonus} Tactical Bonus)!`
            : shotDmg > 0
              ? `${weaponName}${multiplier === 2 ? " (2×!)" : ""} hit for +${shotDmg} pts!`
              : shotDmg < 0
                ? `${weaponName} self-hit (${shotDmg} pts)!`
                : `${weaponName} missed (${angle}° / ${rawPower}%)`
    };

    return advanceAfterShot(nextState, options.gameLabel);
  }

  return state;
}

export const pocketTanksModule: GameModule<
  PocketTanksMasterState,
  PocketTanksAction,
  PocketTanksConfig,
  PocketTanksPublicState
> = {
  id: "pocket-tanks",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultPocketTanksConfig,

  init(players: Player[], config: PocketTanksConfig): PocketTanksMasterState {
    const seated = players.filter((p) => !p.isSpectator).slice(0, 2);
    const p1 = seated[0]!.id;
    const p2 = seated[1]!.id;
    const playerOrder: [string, string] = [p1, p2];
    const mode = config?.mode ?? "classic";
    const rounds = normalizeRounds(config?.rounds);
    const requestedDraftMode: PocketDraftMode =
      config?.draftMode ?? (config?.draftEnabled === false ? "snake" : "alternating");
    const isAllWeapons = requestedDraftMode === "all_weapons";
    const draftEnabled =
      mode === "chaos_all_in" || isAllWeapons
        ? false
        : config?.draftEnabled !== false;
    const requestedTerrain =
      config?.terrainPreset ?? (mode === "moon_low_g" ? "crater_moon" : "hills");
    const requestedTheme = deriveTerrainBiome(requestedTerrain, config?.terrainTheme);
    const normalizedConfig: Required<PocketTanksConfig> = {
      mode,
      rounds,
      draftEnabled,
      draftMode: requestedDraftMode,
      terrainPreset: requestedTerrain,
      terrainTheme: requestedTheme,
      wallMode: config?.wallMode ?? "open",
      windMode: config?.windMode ?? (mode === "sniper_duel" ? "off" : "dynamic"),
      suddenDeath2x: config?.suddenDeath2x !== false
    };

    const totalVolleys = normalizedConfig.rounds;
    const candidatePool =
      mode === "heavy_metal"
        ? HEAVY_METAL_POOL
        : mode === "sniper_duel"
          ? SNIPER_DUEL_POOL
          : ALL_POCKET_WEAPON_IDS;
    const shuffledWeapons = cryptoShuffle([...candidatePool]);
    const poolSize = totalVolleys * 2;
    const selectedPool = Array.from(
      { length: poolSize },
      (_, idx) => shuffledWeapons[idx % shuffledWeapons.length]!
    );

    const terrain = generateProceduralTerrain(normalizedConfig.terrainPreset);
    // Closer tactical battle spacing (~470-570px gap) with room to retreat & maneuver
    const x1 = 235 + cryptoRandomInt(55);
    const x2 = 755 + cryptoRandomInt(55);

    const arsenals: Record<string, PocketWeaponId[]> = isAllWeapons
      ? {
          [p1]: [...ALL_POCKET_WEAPON_IDS],
          [p2]: [...ALL_POCKET_WEAPON_IDS]
        }
      : {
          [p1]: normalizedConfig.draftEnabled ? [] : selectedPool.slice(0, totalVolleys),
          [p2]: normalizedConfig.draftEnabled ? [] : selectedPool.slice(totalVolleys, poolSize)
        };

    return {
      phase: normalizedConfig.draftEnabled ? "draft" : "aim",
      config: normalizedConfig,
      playerOrder,
      currentTurnIndex: 0,
      draftStep: 0,
      volleyNumber: 1,
      totalVolleys,
      shotsTaken: { [p1]: 0, [p2]: 0 },
      hitsLanded: { [p1]: 0, [p2]: 0 },
      movesRemaining: {
        [p1]: MAX_MOVES_PER_MATCH,
        [p2]: MAX_MOVES_PER_MATCH
      },
      buriedPlayers: { [p1]: false, [p2]: false },
      muddiedPlayers: { [p1]: false, [p2]: false },
      mudZones: [],
      mines: [],
      terrain,
      tankX: { [p1]: x1, [p2]: x2 },
      wind: nextWind(normalizedConfig.windMode),
      draftPool: normalizedConfig.draftEnabled ? selectedPool : [],
      arsenals,
      scores: { [p1]: 0, [p2]: 0 },
      lastAngle: { [p1]: 45, [p2]: 135 },
      lastPower: { [p1]: 64, [p2]: 64 },
      shotSeq: 0,
      lastShotReplay: null,
      bestShotReplay: null,
      lastMineBlast: null,
      featsByPlayer: { [p1]: [], [p2]: [] },
      winnerIds: [],
      lastEvent: normalizedConfig.draftEnabled
        ? `${
            normalizedConfig.draftMode === "alternating"
              ? "1v1 Alternating Draft"
              : "Snake Draft"
          }: Pick ${totalVolleys} weapons each!`
        : isAllWeapons
          ? `All ${ALL_POCKET_WEAPON_IDS.length} Weapons Unlocked! Pick any weapon for ${totalVolleys} volleys!`
          : `Volley 1/${totalVolleys}: Aim your cannon & fire!`
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase === "match_over") return "Match is over.";
    const activeId = state.playerOrder[state.currentTurnIndex];
    if (activeId !== playerId) return "Wait for your turn.";

    if (action.type === "pick_weapon") {
      if (state.phase !== "draft") return "Weapon draft has closed.";
      if (!state.draftPool.includes(action.weaponId)) {
        return "Weapon not available in draft pool.";
      }
      return null;
    }

    if (state.phase !== "aim") return "Finish drafting weapons first.";

    if (action.type === "AIM") {
      if (
        typeof action.angle !== "number" ||
        action.angle < 0 ||
        action.angle > 180 ||
        typeof action.power !== "number" ||
        action.power < 10 ||
        action.power > 100
      ) {
        return "Invalid aim parameters.";
      }
      return null;
    }

    if (action.type === "MOVE") {
      if ((state.movesRemaining[playerId] ?? 0) <= 0) {
        return "No fuel charges left this match.";
      }
      if (action.direction !== -1 && action.direction !== 1) {
        return "Invalid move direction.";
      }
      const curX = state.tankX[playerId] ?? 120;
      const stepPx =
        Boolean(state.muddiedPlayers?.[playerId]) || isInMudZone(curX, state.mudZones)
          ? 26
          : 56;
      const nextX = Math.max(26, Math.min(POCKET_TERRAIN_WIDTH - 26, curX + action.direction * stepPx));
      const oppId = state.playerOrder.find((id) => id !== playerId);
      const oppX = oppId ? state.tankX[oppId] : undefined;
      if (oppX !== undefined && Math.abs(nextX - oppX) < 34) {
        return "Too close to rival tank to move that way!";
      }
      const slopeRise = Math.abs(getTerrainY(state.terrain, nextX) - getTerrainY(state.terrain, curX));
      if (slopeRise > 110) {
        return "Terrain cliff is too steep to climb!";
      }
      return null;
    }

    if (action.type === "FIRE") {
      const arsenal = state.arsenals[playerId] ?? [];
      if (!arsenal.includes(action.weaponId)) {
        return "Selected weapon not in your arsenal.";
      }
      if (
        typeof action.angle !== "number" ||
        !Number.isFinite(action.angle) ||
        action.angle < 0 ||
        action.angle > 180
      ) {
        return "Angle must be between 0° and 180°.";
      }
      if (
        typeof action.power !== "number" ||
        !Number.isFinite(action.power) ||
        action.power < 10 ||
        action.power > 100
      ) {
        return "Power must be between 10 and 100.";
      }
      return null;
    }

    return "Invalid action.";
  },

  applyAction(state, playerId, action): PocketTanksMasterState {
    return applyPocketTanksAction(state, playerId, action);
  },

  onTimeout(state): PocketTanksMasterState {
    if (state.phase === "match_over") return state;
    const activeId = state.playerOrder[state.currentTurnIndex]!;
    if (state.phase === "draft") {
      const first = state.draftPool[0];
      return first ? this.applyAction(state, activeId, { type: "pick_weapon", weaponId: first }) : state;
    }
    const weaponId = state.arsenals[activeId]?.[0];
    if (!weaponId) return state;
    const oppId = state.playerOrder.find((id) => id !== activeId)!;
    const facingRight = (state.tankX[oppId] ?? 650) >= (state.tankX[activeId] ?? 120);
    return this.applyAction(state, activeId, {
      type: "FIRE",
      weaponId,
      angle: facingRight ? 48 : 132,
      power: 62
    });
  },

  sanitizeForPlayer(state, viewerId): PocketTanksPublicState {
    const activeId =
      state.phase === "match_over"
        ? null
        : state.playerOrder[state.currentTurnIndex] ?? null;

    const tankY: Record<string, number> = {};
    const arsenalCounts: Record<string, number> = {};
    for (const pid of state.playerOrder) {
      tankY[pid] = getTerrainY(state.terrain, state.tankX[pid] ?? 120);
      arsenalCounts[pid] = (state.arsenals[pid] ?? []).length;
    }

    const windDirection: -1 | 0 | 1 =
      state.wind > 0 ? 1 : state.wind < 0 ? -1 : 0;

    return {
      game: "pocket-tanks",
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      currentTurnId: activeId,
      volleyNumber: state.volleyNumber,
      totalVolleys: state.totalVolleys,
      movesRemaining: state.movesRemaining,
      buriedPlayers: state.buriedPlayers,
      muddiedPlayers: state.muddiedPlayers ?? {},
      mudZones: state.mudZones ?? [],
      mines: state.mines,
      terrain: state.terrain,
      tankX: state.tankX,
      tankY,
      wind: state.config.windMode === "blind" ? null : state.wind,
      windDirection,
      draftPool: state.draftPool,
      myArsenal: state.arsenals[viewerId] ?? [],
      arsenalCounts,
      scores: state.scores,
      hitsLanded: state.hitsLanded,
      shotsTaken: state.shotsTaken,
      liveAngles: state.lastAngle,
      livePowers: state.lastPower,
      myLastAngle: state.lastAngle[viewerId] ?? 45,
      myLastPower: state.lastPower[viewerId] ?? 64,
      lastShotReplay: state.lastShotReplay,
      bestShotReplay: state.phase === "match_over" ? state.bestShotReplay : null,
      lastMineBlast: state.lastMineBlast ?? null,
      featsByPlayer: state.featsByPlayer,
      winnerIds: state.winnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): PocketTanksAction | null {
    if (state.phase === "match_over") return null;
    if (state.playerOrder[state.currentTurnIndex] !== botId) return null;

    if (state.phase === "draft") {
      if (state.draftPool.length === 0) return null;
      const sorted = [...state.draftPool].sort(
        (a, b) => POCKET_WEAPONS[b].damage - POCKET_WEAPONS[a].damage
      );
      return { type: "pick_weapon", weaponId: sorted[0]! };
    }

    const arsenal = state.arsenals[botId] ?? [];
    if (arsenal.length === 0) return null;
    const weaponId = arsenal[0]!;
    const startX = state.tankX[botId] ?? 650;
    const startY = getTerrainY(state.terrain, startX) - 12;
    const oppId = state.playerOrder.find((id) => id !== botId)!;
    const targetX = state.tankX[oppId] ?? 150;
    const facingRight = targetX >= startX;

    // 18 capped lightweight trajectories (< 2ms total)
    let bestAngle = facingRight ? 48 : 132;
    let bestPower = 65;
    let bestScore = -9999;

    const candidateAngles = facingRight
      ? [32, 42, 52, 62, 70, 76]
      : [148, 138, 128, 118, 110, 104];
    const candidatePowers = [36, 52, 68, 84];

    const botGravity = gravityForMode(
      state.config?.mode,
      state.config?.terrainPreset,
      state.config?.terrainTheme
    );
    for (const ang of candidateAngles) {
      for (const pwr of candidatePowers) {
        const res = simulateWeaponShot({
          terrain: state.terrain,
          tankX: state.tankX,
          shooterId: botId,
          weaponId,
          angle: ang,
          power: pwr,
          wind: state.wind,
          startX,
          startY,
          wallMode: state.config.wallMode,
          gravityMultiplier: botGravity
        });
        const bestImpX =
          res.impacts.length > 0
            ? res.impacts.reduce((best, imp) =>
                Math.abs(imp.x - targetX) < Math.abs(best - targetX) ? imp.x : best,
                res.impacts[0]!.x
              )
            : startX;
        const distPenalty = Math.abs(bestImpX - targetX);
        const dmgBonus = (res.damageTotals[botId] ?? 0) * 10;
        const score = dmgBonus - distPenalty;
        if (score > bestScore) {
          bestScore = score;
          bestAngle = ang;
          bestPower = pwr;
        }
      }
    }

    return {
      type: "FIRE",
      weaponId,
      angle: Math.max(5, Math.min(175, bestAngle + cryptoRandomInt(7) - 3)),
      power: Math.max(20, Math.min(100, bestPower + cryptoRandomInt(9) - 4))
    };
  },

  getBotDelayMs: (state) => {
    if (state.phase === "draft") return 1100;
    if (state.lastShotReplay) {
      const flightMs = Math.round(((state.lastShotReplay.flightSteps ?? 80) / (60 * 1.28)) * 1000);
      return Math.min(4800, Math.max(2200, flightMs + 1250));
    }
    return 1400;
  },
  getActiveTurnPlayerIds: (state) => {
    if (state.phase === "match_over") return [];
    const id = state.playerOrder[state.currentTurnIndex];
    return id ? [id] : [];
  },
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
