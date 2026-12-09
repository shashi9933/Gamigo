import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt } from "../../random";
import { DIVYA_ASTRAS } from "./astras";
import {
  generateDivyaTerrain,
  getDivyaTerrainY,
  pickBotDivyaShot,
  simulateDivyaShot
} from "./physics";
import {
  DIVYA_MAX_HP,
  DIVYA_MAX_ROUNDS,
  DIVYA_MAX_STEPS,
  DIVYA_MAX_TAPASYA,
  DIVYA_TERRAIN_WIDTH,
  type DivyaAstraId,
  type DivyaChariotState,
  type DivyastraAction,
  type DivyastraConfig,
  type DivyastraMasterState,
  type DivyastraPublicState,
  type DivyaTerrainSurface
} from "./types";

function randRange(min: number, max: number): number {
  return min + cryptoRandomInt(max - min + 1);
}

export const defaultDivyastraConfig: Required<DivyastraConfig> = {
  realm: "devaloka_sky",
  rounds: DIVYA_MAX_ROUNDS,
  startingTapasya: 30
};

function normalizeConfig(config: DivyastraConfig): Required<DivyastraConfig> {
  return {
    realm: config.realm ?? defaultDivyastraConfig.realm,
    rounds: Math.max(3, Math.min(8, config.rounds ?? defaultDivyastraConfig.rounds)),
    startingTapasya: Math.max(0, Math.min(60, config.startingTapasya ?? defaultDivyastraConfig.startingTapasya))
  };
}

function advanceTurn(master: DivyastraMasterState): DivyastraMasterState {
  // Tick terrain timers and clear steam if expired
  for (let x = 0; x < master.terrainTimers.length; x++) {
    if (master.terrainTimers[x]! > 0) {
      master.terrainTimers[x] = master.terrainTimers[x]! - 1;
      if (master.terrainTimers[x] === 0 && master.terrainSurface[x] !== "rock") {
        master.terrainSurface[x] = "normal";
      }
    }
  }
  if (master.steamTurns > 0) master.steamTurns -= 1;

  // Apply Agneyastra burn DoT to active next chariot if lingering
  const nextIdx = master.turnIndex === 0 ? 1 : 0;
  const completedRound = master.turnIndex === 1;
  const nextRound = completedRound ? master.currentRound + 1 : master.currentRound;
  const nextPlayerId = master.turnOrder[nextIdx]!;
  const nextChariot = master.chariots[nextPlayerId]!;

  if (nextChariot.brahmadandaTurns > 0) {
    nextChariot.brahmadandaTurns = 0;
  }
  if (nextChariot.burnTurns > 0) {
    nextChariot.burnTurns -= 1;
    nextChariot.hp = Math.max(0, nextChariot.hp - 6);
  }
  nextChariot.stance = "normal";
  nextChariot.y = getDivyaTerrainY(master.terrain, nextChariot.x);

  // Check defeat via burn or round limit
  const [p1Id, p2Id] = master.turnOrder;
  const c1 = master.chariots[p1Id]!;
  const c2 = master.chariots[p2Id]!;

  if (c1.hp <= 0 || c2.hp <= 0 || nextRound > master.config.rounds) {
    let winnerIds: string[] = [];
    if (c1.hp > c2.hp) winnerIds = [p1Id];
    else if (c2.hp > c1.hp) winnerIds = [p2Id];
    else if (master.scores[p1Id]! > master.scores[p2Id]!) winnerIds = [p1Id];
    else if (master.scores[p2Id]! > master.scores[p1Id]!) winnerIds = [p2Id];
    else winnerIds = [p1Id, p2Id];

    return {
      ...master,
      phase: "match_over",
      winnerIds,
      matchEndReason:
        c1.hp <= 0 || c2.hp <= 0
          ? "Celestial Chariot Shattered!"
          : `Completed ${master.config.rounds} Cosmic Rounds`
    };
  }

  return {
    ...master,
    turnIndex: nextIdx,
    currentRound: nextRound,
    stepsRemaining: DIVYA_MAX_STEPS
  };
}

export const divyastraModule: GameModule<
  DivyastraMasterState,
  DivyastraAction,
  DivyastraConfig,
  DivyastraPublicState
> = {
  id: "divyastra",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultDivyastraConfig,

  init(players: Player[], rawConfig: DivyastraConfig): DivyastraMasterState {
    const config = normalizeConfig(rawConfig);
    const seated = players.filter((p) => !p.isSpectator).slice(0, 2);
    const p1 = seated[0]!;
    const p2 = seated[1]!;
    const terrain = generateDivyaTerrain(config.realm);
    const terrainSurface = new Array<DivyaTerrainSurface>(DIVYA_TERRAIN_WIDTH).fill("normal");
    const terrainTimers = new Array<number>(DIVYA_TERRAIN_WIDTH).fill(0);

    const x1 = 185;
    const x2 = DIVYA_TERRAIN_WIDTH - 185;

    const chariots: Record<string, DivyaChariotState> = {
      [p1.id]: {
        playerId: p1.id,
        x: x1,
        y: getDivyaTerrainY(terrain, x1),
        hp: DIVYA_MAX_HP,
        maxHp: DIVYA_MAX_HP,
        tapasya: config.startingTapasya,
        angle: 45,
        power: 68,
        stance: "normal",
        brahmadandaTurns: 0,
        burnTurns: 0,
        isAI: p1.isBot
      },
      [p2.id]: {
        playerId: p2.id,
        x: x2,
        y: getDivyaTerrainY(terrain, x2),
        hp: DIVYA_MAX_HP,
        maxHp: DIVYA_MAX_HP,
        tapasya: config.startingTapasya,
        angle: 135,
        power: 68,
        stance: "normal",
        brahmadandaTurns: 0,
        burnTurns: 0,
        isAI: p2.isBot
      }
    };

    return {
      game: "divyastra",
      phase: "aiming",
      config,
      terrain,
      terrainSurface,
      terrainTimers,
      chariots,
      turnOrder: [p1.id, p2.id],
      turnIndex: 0,
      currentRound: 1,
      wind: randRange(-10, 10),
      steamTurns: 0,
      stepsRemaining: DIVYA_MAX_STEPS,
      selectedAstraByPlayer: {
        [p1.id]: "basic_arrow",
        [p2.id]: "basic_arrow"
      },
      lastShotReplay: null,
      shotSeq: 0,
      scores: { [p1.id]: 0, [p2.id]: 0 },
      hitsLanded: { [p1.id]: 0, [p2.id]: 0 },
      shotsTaken: { [p1.id]: 0, [p2.id]: 0 },
      featsByPlayer: { [p1.id]: [], [p2.id]: [] },
      winnerIds: []
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase !== "aiming") return "Match has already finished.";
    const activeId = state.turnOrder[state.turnIndex];
    if (playerId !== activeId) return "Wait for your turn to draw.";

    const myChariot = state.chariots[playerId];
    if (!myChariot) return "Chariot not found.";

    if (action.type === "move") {
      if (state.stepsRemaining <= 0) return "No Chariot steps remaining this turn.";
      return null;
    }
    if (action.type === "set_stance" || action.type === "aim") {
      return null;
    }
    if (action.type === "fire") {
      const def = DIVYA_ASTRAS[action.astra];
      if (!def) return "Unknown Astra.";
      if (myChariot.tapasya < def.tapasyaCost) {
        return `Need ${def.tapasyaCost} Tapasya for ${def.name}.`;
      }
      return null;
    }
    return "Invalid action.";
  },

  applyAction(state, playerId, action): DivyastraMasterState {
    const clonedTerrain = [...state.terrain];
    const clonedSurface = [...state.terrainSurface];
    const clonedTimers = [...state.terrainTimers];
    const chariots: Record<string, DivyaChariotState> = {
      [state.turnOrder[0]]: { ...state.chariots[state.turnOrder[0]]! },
      [state.turnOrder[1]]: { ...state.chariots[state.turnOrder[1]]! }
    };
    const me = chariots[playerId]!;

    if (action.type === "move") {
      const stepDelta = action.dir < 0 ? -24 : 24;
      me.x = Math.max(88, Math.min(DIVYA_TERRAIN_WIDTH - 88, me.x + stepDelta));
      me.y = getDivyaTerrainY(clonedTerrain, me.x);
      return {
        ...state,
        chariots,
        stepsRemaining: Math.max(0, state.stepsRemaining - 1)
      };
    }

    if (action.type === "set_stance") {
      me.stance = action.stance;
      return { ...state, chariots };
    }

    if (action.type === "aim") {
      me.angle = Math.max(8, Math.min(172, Math.round(action.angle)));
      me.power = Math.max(15, Math.min(100, Math.round(action.power)));
      const nextSelected = { ...state.selectedAstraByPlayer };
      if (action.astra && DIVYA_ASTRAS[action.astra]) {
        nextSelected[playerId] = action.astra;
      }
      return {
        ...state,
        chariots,
        selectedAstraByPlayer: nextSelected
      };
    }

    // action.type === "fire"
    const angle = Math.max(8, Math.min(172, Math.round(action.angle)));
    const power = Math.max(15, Math.min(100, Math.round(action.power)));
    const def = DIVYA_ASTRAS[action.astra];
    me.angle = angle;
    me.power = power;
    me.tapasya = Math.max(0, me.tapasya - def.tapasyaCost);

    const sim = simulateDivyaShot({
      astra: action.astra,
      shooterId: playerId,
      startX: me.x,
      startY: me.y - 24,
      angle,
      power,
      wind: state.wind,
      terrain: clonedTerrain,
      terrainSurface: clonedSurface,
      terrainTimers: clonedTimers,
      chariots
    });

    if (action.astra === "brahmadanda") {
      me.brahmadandaTurns = 1;
    }

    let totalDamageDealt = 0;
    let landedHit = false;
    const feats = [...(state.featsByPlayer[playerId] ?? [])];

    for (const imp of sim.impacts) {
      for (const [targetId, dmg] of Object.entries(imp.damageByPlayer)) {
        const target = chariots[targetId];
        if (!target) continue;
        target.hp = Math.max(0, target.hp - dmg);
        if (targetId !== playerId && dmg > 0) {
          totalDamageDealt += dmg;
          landedHit = true;
        }
      }
    }

    // Re-ground chariots onto updated heightmap
    for (const c of Object.values(chariots)) {
      c.y = getDivyaTerrainY(clonedTerrain, c.x);
    }

    const tapasyaEarned =
      def.tapasyaGain + (landedHit && action.astra === "basic_arrow" ? 14 : landedHit ? 8 : 0);
    me.tapasya = Math.min(DIVYA_MAX_TAPASYA, me.tapasya + tapasyaEarned);

    // Record feats
    if (sim.comboEvent === "steam_storm" && !feats.includes("Steam Alchemist")) {
      feats.push("Steam Alchemist");
    }
    if (sim.comboEvent === "conductive_surge" && !feats.includes("Vajra Conductor")) {
      feats.push("Vajra Conductor");
    }
    if (sim.comboEvent === "cosmic_countered" && !feats.includes("Supreme Ward")) {
      feats.push("Supreme Ward");
    }
    if (action.astra === "brahmastra" && landedHit && !feats.includes("Brahmastra Strike")) {
      feats.push("Brahmastra Strike");
    }

    const nextSeq = state.shotSeq + 1;
    const replay = {
      seq: nextSeq,
      shooterId: playerId,
      astra: action.astra,
      startX: me.x,
      startY: me.y - 24,
      angle,
      power,
      windAtShot: state.wind,
      trajectories: sim.trajectories,
      impacts: sim.impacts,
      flightSteps: sim.flightSteps,
      totalDamageDealt,
      comboEvent: sim.comboEvent,
      windAfterShot: sim.windAfterShot,
      statusBanner: sim.statusBanner
    };

    const nextWind =
      action.astra === "vayavyastra"
        ? sim.windAfterShot
        : Math.max(-18, Math.min(18, state.wind + randRange(-4, 4)));

    const nextState: DivyastraMasterState = {
      ...state,
      terrain: clonedTerrain,
      terrainSurface: clonedSurface,
      terrainTimers: clonedTimers,
      chariots,
      wind: nextWind,
      steamTurns:
        sim.comboEvent === "steam_storm"
          ? 2
          : action.astra === "vayavyastra"
            ? 0
            : state.steamTurns,
      selectedAstraByPlayer: {
        ...state.selectedAstraByPlayer,
        [playerId]: action.astra
      },
      lastShotReplay: replay,
      shotSeq: nextSeq,
      scores: {
        ...state.scores,
        [playerId]: (state.scores[playerId] ?? 0) + totalDamageDealt
      },
      hitsLanded: {
        ...state.hitsLanded,
        [playerId]: (state.hitsLanded[playerId] ?? 0) + (landedHit ? 1 : 0)
      },
      shotsTaken: {
        ...state.shotsTaken,
        [playerId]: (state.shotsTaken[playerId] ?? 0) + 1
      },
      featsByPlayer: {
        ...state.featsByPlayer,
        [playerId]: feats
      }
    };

    return advanceTurn(nextState);
  },

  onTimeout(state): DivyastraMasterState {
    if (state.phase !== "aiming") return state;
    const activeId = state.turnOrder[state.turnIndex]!;
    const active = state.chariots[activeId]!;
    return divyastraModule.applyAction(state, activeId, {
      type: "fire",
      angle: active.angle,
      power: active.power,
      astra: "basic_arrow"
    });
  },

  sanitizeForPlayer(state): DivyastraPublicState {
    const { game: _g, ...rest } = state;
    return rest;
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase !== "aiming") return [];
    return [state.turnOrder[state.turnIndex]!];
  },

  getBotAction(state, botId): DivyastraAction | null {
    if (state.phase !== "aiming") return null;
    if (state.turnOrder[state.turnIndex] !== botId) return null;
    const bot = state.chariots[botId];
    const rivalId = state.turnOrder.find((id) => id !== botId);
    const rival = rivalId ? state.chariots[rivalId] : undefined;
    if (!bot || !rival) return null;

    const shot = pickBotDivyaShot({
      bot,
      rival,
      wind: state.wind,
      terrain: state.terrain,
      terrainSurface: state.terrainSurface
    });
    return { type: "fire", ...shot };
  },

  getBotDelayMs(state): number {
    if (!state.lastShotReplay) return 1100;
    const flightMs = Math.round(((state.lastShotReplay.flightSteps ?? 70) / 60) * 1000);
    return Math.min(5200, Math.max(1800, flightMs + 1150));
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.winnerIds;
  }
};
