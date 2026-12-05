import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import {
  ALL_POCKET_WEAPON_IDS,
  generateProceduralTerrain,
  getTerrainY,
  POCKET_WEAPONS,
  simulateWeaponShot
} from "./physics";
import {
  MAX_MOVES_PER_MATCH,
  POCKET_TERRAIN_WIDTH,
  type PocketTanksAction,
  type PocketTanksConfig,
  type PocketTanksMasterState,
  type PocketTanksPublicState,
  type PocketWeaponId
} from "./types";

export const defaultPocketTanksConfig: PocketTanksConfig = {
  rounds: 5,
  draftEnabled: true
};

function nextWind(): number {
  return cryptoRandomInt(61) - 30; // -30..+30
}

function advanceAfterShot(state: PocketTanksMasterState): PocketTanksMasterState {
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
          ? `Match tied at ${score1} – ${score2}!`
          : `Tank Blitz finished! Score ${score1} – ${score2}.`
    };
  }

  const nextIdx: 0 | 1 = state.currentTurnIndex === 0 ? 1 : 0;
  const nextVolley = Math.min(state.totalVolleys, Math.min(s1, s2) + 1);
  return {
    ...state,
    currentTurnIndex: nextIdx,
    volleyNumber: nextVolley,
    wind: nextWind()
  };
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
    const totalVolleys = config?.rounds === 3 ? 3 : 5;
    const draftEnabled = config?.draftEnabled !== false;

    const shuffledWeapons = cryptoShuffle([...ALL_POCKET_WEAPON_IDS]);
    const poolSize = totalVolleys * 2;
    const selectedPool = shuffledWeapons.slice(0, poolSize);

    const terrain = generateProceduralTerrain();
    const x1 = 96 + cryptoRandomInt(64);
    const x2 = 640 + cryptoRandomInt(64);

    const arsenals: Record<string, PocketWeaponId[]> = {
      [p1]: draftEnabled ? [] : selectedPool.slice(0, totalVolleys),
      [p2]: draftEnabled ? [] : selectedPool.slice(totalVolleys, poolSize)
    };

    return {
      phase: draftEnabled ? "draft" : "aim",
      config: { rounds: totalVolleys, draftEnabled },
      playerOrder,
      currentTurnIndex: 0,
      volleyNumber: 1,
      totalVolleys,
      shotsTaken: { [p1]: 0, [p2]: 0 },
      movesRemaining: {
        [p1]: MAX_MOVES_PER_MATCH,
        [p2]: MAX_MOVES_PER_MATCH
      },
      terrain,
      tankX: { [p1]: x1, [p2]: x2 },
      wind: nextWind(),
      draftPool: draftEnabled ? selectedPool : [],
      arsenals,
      scores: { [p1]: 0, [p2]: 0 },
      lastAngle: { [p1]: 45, [p2]: 135 },
      lastPower: { [p1]: 64, [p2]: 64 },
      shotSeq: 0,
      lastShotReplay: null,
      winnerIds: [],
      lastEvent: draftEnabled
        ? `Draft ${totalVolleys} signature weapons each!`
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

    if (action.type === "MOVE") {
      if ((state.movesRemaining[playerId] ?? 0) <= 0) {
        return "No tank moves left this match.";
      }
      if (action.direction !== -1 && action.direction !== 1) {
        return "Invalid move direction.";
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
    if (action.type === "pick_weapon") {
      const nextPool = state.draftPool.filter((w) => w !== action.weaponId);
      const nextArsenal = [...(state.arsenals[playerId] ?? []), action.weaponId];
      const arsenals = { ...state.arsenals, [playerId]: nextArsenal };
      const doneDraft = nextPool.length === 0;
      const weaponName = POCKET_WEAPONS[action.weaponId].name;

      return {
        ...state,
        draftPool: nextPool,
        arsenals,
        phase: doneDraft ? "aim" : "draft",
        currentTurnIndex: doneDraft ? 0 : (state.currentTurnIndex === 0 ? 1 : 0),
        lastEvent: doneDraft
          ? `Arsenal locked! Volley 1/${state.totalVolleys}: Fire at will!`
          : `Drafted ${weaponName}.`
      };
    }

    if (action.type === "MOVE") {
      const currentX = state.tankX[playerId] ?? 120;
      const oppId = state.playerOrder.find((id) => id !== playerId)!;
      const oppX = state.tankX[oppId] ?? 680;
      let candidate = Math.max(
        26,
        Math.min(POCKET_TERRAIN_WIDTH - 26, currentX + action.direction * 30)
      );
      if (Math.abs(candidate - oppX) < 34) {
        candidate = currentX;
      }
      return {
        ...state,
        tankX: { ...state.tankX, [playerId]: candidate },
        movesRemaining: {
          ...state.movesRemaining,
          [playerId]: Math.max(0, (state.movesRemaining[playerId] ?? 0) - 1)
        },
        lastEvent: `Tank repositioned (${candidate < currentX ? "Left" : "Right"}).`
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
      const power = Math.round(action.power);
      const startX = state.tankX[playerId] ?? 120;
      const startY = getTerrainY(state.terrain, startX) - 12;

      const sim = simulateWeaponShot({
        terrain: state.terrain,
        tankX: state.tankX,
        shooterId: playerId,
        weaponId: action.weaponId,
        angle,
        power,
        wind: state.wind,
        startX,
        startY,
        recordTrace: false
      });

      const shotDmg = sim.damageTotals[playerId] ?? 0;
      const nextScores = {
        ...state.scores,
        [playerId]: (state.scores[playerId] ?? 0) + shotDmg
      };
      const nextSeq = state.shotSeq + 1;
      const weaponName = POCKET_WEAPONS[action.weaponId].name;

      const nextState: PocketTanksMasterState = {
        ...state,
        terrain: sim.terrainAfter,
        arsenals: { ...state.arsenals, [playerId]: nextArsenal },
        scores: nextScores,
        shotsTaken: {
          ...state.shotsTaken,
          [playerId]: (state.shotsTaken[playerId] ?? 0) + 1
        },
        lastAngle: { ...state.lastAngle, [playerId]: angle },
        lastPower: { ...state.lastPower, [playerId]: power },
        shotSeq: nextSeq,
        lastShotReplay: {
          seq: nextSeq,
          shooterId: playerId,
          weaponId: action.weaponId,
          angle,
          power,
          wind: state.wind,
          startX,
          startY,
          tankXsBefore: { ...state.tankX },
          lastHitTotalDamage: shotDmg,
          impacts: sim.impacts
        },
        lastEvent:
          shotDmg > 0
            ? `${weaponName} hit for +${shotDmg} pts!`
            : shotDmg < 0
              ? `${weaponName} self-hit (${shotDmg} pts)!`
              : `${weaponName} missed! (${angle}° / ${power}%)`
      };

      return advanceAfterShot(nextState);
    }

    return state;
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

    return {
      game: "pocket-tanks",
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      currentTurnId: activeId,
      volleyNumber: state.volleyNumber,
      totalVolleys: state.totalVolleys,
      movesRemaining: state.movesRemaining,
      terrain: state.terrain,
      tankX: state.tankX,
      tankY,
      wind: state.wind,
      draftPool: state.draftPool,
      myArsenal: state.arsenals[viewerId] ?? [],
      arsenalCounts,
      scores: state.scores,
      myLastAngle: state.lastAngle[viewerId] ?? 45,
      myLastPower: state.lastPower[viewerId] ?? 64,
      lastShotReplay: state.lastShotReplay,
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

    // Cap at 18 fast deterministic simulations (< 2ms total)
    let bestAngle = facingRight ? 48 : 132;
    let bestPower = 65;
    let bestScore = -9999;

    const candidateAngles = facingRight
      ? [32, 42, 52, 62, 70, 76]
      : [148, 138, 128, 118, 110, 104];
    const candidatePowers = [48, 66, 84];

    for (const ang of candidateAngles) {
      for (const pwr of candidatePowers) {
        const res = simulateWeaponShot({
          terrain: state.terrain,
          tankX: state.tankX,
          shooterId: botId,
          weaponId: "single_shot",
          angle: ang,
          power: pwr,
          wind: state.wind,
          startX,
          startY
        });
        const impX = res.impacts[0]?.x ?? startX;
        const distPenalty = Math.abs(impX - targetX);
        const dmgBonus = (res.damageTotals[botId] ?? 0) * 10;
        const score = dmgBonus - distPenalty;
        if (score > bestScore) {
          bestScore = score;
          bestAngle = ang;
          bestPower = pwr;
        }
      }
    }

    const finalAngle = Math.max(
      5,
      Math.min(175, bestAngle + cryptoRandomInt(7) - 3)
    );
    const finalPower = Math.max(
      20,
      Math.min(100, bestPower + cryptoRandomInt(9) - 4)
    );
    return {
      type: "FIRE",
      weaponId,
      angle: finalAngle,
      power: finalPower
    };
  },

  getBotDelayMs: () => 950,
  getActiveTurnPlayerIds: (state) => {
    if (state.phase === "match_over") return [];
    const id = state.playerOrder[state.currentTurnIndex];
    return id ? [id] : [];
  },
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
