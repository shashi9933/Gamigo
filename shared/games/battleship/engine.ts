import type { GameModule, Player } from "../../engine";
import type {
  BattleshipAction,
  BattleshipConfig,
  BattleshipMasterState,
  BattleshipPublicState,
  BattleshipShip
} from "./types";

export const defaultBattleshipConfig: BattleshipConfig = {
  gridSize: 8
};

const FLEET_TEMPLATES = [
  { id: "carrier", name: "Carrier", size: 5 },
  { id: "battleship", name: "Battleship", size: 4 },
  { id: "cruiser", name: "Cruiser", size: 3 },
  { id: "sub", name: "Submarine", size: 3 },
  { id: "destroyer", name: "Destroyer", size: 2 }
];

function emptyGrid(): (0 | 1 | 2)[][] {
  return Array.from({ length: 8 }, () => Array<0 | 1 | 2>(8).fill(0));
}

export function generateRandomFleet(): BattleshipShip[] {
  const occupied = new Set<string>();
  const fleet: BattleshipShip[] = [];

  for (const tpl of FLEET_TEMPLATES) {
    let placed = false;
    for (let attempt = 0; attempt < 200 && !placed; attempt++) {
      const horiz = Math.random() < 0.5;
      const r0 = Math.floor(Math.random() * (horiz ? 8 : 9 - tpl.size));
      const c0 = Math.floor(Math.random() * (horiz ? 9 - tpl.size : 8));
      const cells: [number, number][] = [];
      let clash = false;
      for (let i = 0; i < tpl.size; i++) {
        const r = horiz ? r0 : r0 + i;
        const c = horiz ? c0 + i : c0;
        const key = `${r}_${c}`;
        if (occupied.has(key)) {
          clash = true;
          break;
        }
        cells.push([r, c]);
      }
      if (!clash) {
        cells.forEach(([r, c]) => occupied.add(`${r}_${c}`));
        fleet.push({ id: tpl.id, name: tpl.name, size: tpl.size, cells, sunk: false });
        placed = true;
      }
    }
  }
  return fleet;
}

export const battleshipModule: GameModule<
  BattleshipMasterState,
  BattleshipAction,
  BattleshipConfig,
  BattleshipPublicState
> = {
  id: "battleship",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultBattleshipConfig,

  init(players: Player[], config: BattleshipConfig): BattleshipMasterState {
    const p0 = players[0]!.id;
    const p1 = players[1]!.id;
    return {
      phase: "setup",
      config,
      playerOrder: [p0, p1],
      currentTurnId: p0,
      fleets: {
        [p0]: generateRandomFleet(),
        [p1]: generateRandomFleet()
      },
      readyIds: [],
      shots: {
        [p0]: emptyGrid(),
        [p1]: emptyGrid()
      },
      winnerId: null,
      lastShot: null,
      lastEvent: "Shuffle your fleet positions and tap Lock Fleet!"
    };
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) return "Not seated.";
    if (action.type === "randomize_fleet" || action.type === "confirm_fleet") {
      if (state.phase !== "setup") return "Fleet already locked.";
      return null;
    }
    if (action.type === "fire") {
      if (state.phase !== "playing") return "Match not active.";
      if (playerId !== state.currentTurnId) return "Wait for enemy fire.";
      if (
        !Number.isInteger(action.row) ||
        !Number.isInteger(action.col) ||
        action.row < 0 ||
        action.row >= 8 ||
        action.col < 0 ||
        action.col >= 8
      ) {
        return "Invalid coordinate.";
      }
      if (state.shots[playerId]![action.row]![action.col] !== 0) {
        return "Already fired at that coordinate.";
      }
      return null;
    }
    return "Unknown Battleship action.";
  },

  applyAction(state, playerId, action): BattleshipMasterState {
    if (action.type === "randomize_fleet") {
      return {
        ...state,
        fleets: { ...state.fleets, [playerId]: generateRandomFleet() },
        readyIds: state.readyIds.filter((id) => id !== playerId),
        lastEvent: "Fleet randomized!"
      };
    }

    if (action.type === "confirm_fleet") {
      const readyIds = state.readyIds.includes(playerId)
        ? state.readyIds
        : [...state.readyIds, playerId];
      const bothReady = state.playerOrder.every((id) => readyIds.includes(id));
      return {
        ...state,
        readyIds,
        phase: bothReady ? "playing" : "setup",
        lastEvent: bothReady
          ? "Battle stations! Player 1 fires first!"
          : "Fleet locked — waiting on opponent..."
      };
    }

    const oppId =
      playerId === state.playerOrder[0] ? state.playerOrder[1] : state.playerOrder[0];
    const oppFleet = state.fleets[oppId]!.map((ship) => ({ ...ship }));
    const myShots = state.shots[playerId]!.map((r) => [...r]) as (0 | 1 | 2)[][];

    let hitShip: BattleshipShip | null = null;
    for (const ship of oppFleet) {
      if (ship.cells.some(([r, c]) => r === action.row && c === action.col)) {
        hitShip = ship;
        break;
      }
    }

    myShots[action.row]![action.col] = hitShip ? 2 : 1;

    let sunkName: string | null = null;
    if (hitShip) {
      const allHit = hitShip.cells.every(([r, c]) => myShots[r]![c] === 2);
      if (allHit) {
        hitShip.sunk = true;
        sunkName = hitShip.name;
      }
    }

    const nextFleets = { ...state.fleets, [oppId]: oppFleet };
    const nextShots = { ...state.shots, [playerId]: myShots };
    const allSunk = oppFleet.every((s) => s.sunk);

    if (allSunk) {
      return {
        ...state,
        phase: "match_over",
        fleets: nextFleets,
        shots: nextShots,
        winnerId: playerId,
        lastShot: {
          shooterId: playerId,
          row: action.row,
          col: action.col,
          hit: true,
          sunkName
        },
        lastEvent: `Direct hit sunk ${sunkName ?? "last ship"} — Fleet Victory!`
      };
    }

    // Classic rule: Hit keeps turn, Miss passes turn
    const nextTurn = hitShip ? playerId : oppId;

    return {
      ...state,
      fleets: nextFleets,
      shots: nextShots,
      currentTurnId: nextTurn,
      lastShot: {
        shooterId: playerId,
        row: action.row,
        col: action.col,
        hit: Boolean(hitShip),
        sunkName
      },
      lastEvent: sunkName
        ? `BOOM! Sunk enemy ${sunkName}! Fire again!`
        : hitShip
          ? "Direct Hit! Fire again!"
          : "Splash! Missed — opponent's salvo."
    };
  },

  onTimeout(state): BattleshipMasterState {
    if (state.phase === "setup") {
      return { ...state, phase: "playing", readyIds: [...state.playerOrder], lastEvent: "Auto-locked fleets — Fire!" };
    }
    if (state.phase === "playing") {
      const move = this.getBotAction?.(state, state.currentTurnId);
      if (move) return this.applyAction(state, state.currentTurnId, move);
    }
    return state;
  },

  sanitizeForPlayer(state, viewerId): BattleshipPublicState {
    const isSeated = state.playerOrder.includes(viewerId);
    const me = isSeated ? viewerId : state.playerOrder[0];
    const opp = me === state.playerOrder[0] ? state.playerOrder[1] : state.playerOrder[0];
    return {
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      currentTurnId: state.currentTurnId,
      readyIds: state.readyIds,
      myFleet: isSeated || state.phase === "match_over" ? state.fleets[me]! : [],
      opponentSunkShips:
        state.phase === "match_over"
          ? state.fleets[opp]!
          : state.fleets[opp]!.filter((s) => s.sunk),
      myShots: state.shots[me]!,
      opponentShots: state.shots[opp]!,
      winnerId: state.winnerId,
      lastShot: state.lastShot,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): BattleshipAction | null {
    if (state.phase === "setup" && !state.readyIds.includes(botId)) {
      return { type: "confirm_fleet" };
    }
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const grid = state.shots[botId]!;
    const open: [number, number][] = [];
    const targetNearHits: [number, number][] = [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (grid[r]![c] === 0) {
          open.push([r, c]);
          const adjHit = [
            [r - 1, c],
            [r + 1, c],
            [r, c - 1],
            [r, c + 1]
          ].some(([ar, ac]) => ar >= 0 && ar < 8 && ac >= 0 && ac < 8 && grid[ar!]![ac!] === 2);
          if (adjHit) targetNearHits.push([r, c]);
        }
      }
    }
    const pool = targetNearHits.length > 0 ? targetNearHits : open;
    if (pool.length === 0) return null;
    const [row, col] = pool[Math.floor(Math.random() * pool.length)]!;
    return { type: "fire", row, col };
  },

  getBotDelayMs(): number {
    return 1750;
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase === "setup") {
      return state.playerOrder.filter((id) => !state.readyIds.includes(id));
    }
    return state.phase === "playing" ? [state.currentTurnId] : [];
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.winnerId ? [state.winnerId] : [];
  }
};
