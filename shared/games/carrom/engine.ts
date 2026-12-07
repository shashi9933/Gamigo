import type { GameModule, Player } from "../../engine";
import type {
  CarromAction,
  CarromCoin,
  CarromConfig,
  CarromPublicState,
  CarromShotFrame
} from "./types";

export const defaultCarromConfig: CarromConfig = {
  targetPoints: 5
};

const POCKETS: [number, number][] = [
  [7.5, 7.5],
  [92.5, 7.5],
  [7.5, 92.5],
  [92.5, 92.5]
];
const COIN_RADIUS = 2.6;
const STRIKER_RADIUS = 3.3;
const POCKET_RADIUS = 4.9;
const BOARD_MIN = 5.5;
const BOARD_MAX = 94.5;

function createRack(): CarromCoin[] {
  const coins: CarromCoin[] = [{ id: "queen", kind: "queen", x: 50, y: 50, pocketed: false }];
  // Inner ring (6 alternating white/black)
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3;
    const kind = i % 2 === 0 ? "white" : "black";
    coins.push({
      id: `${kind}_in_${i}`,
      kind,
      x: 50 + Math.cos(ang) * 5.6,
      y: 50 + Math.sin(ang) * 5.6,
      pocketed: false
    });
  }
  // Outer ring (12 alternating)
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    const kind = i % 2 === 0 ? "white" : "black";
    coins.push({
      id: `${kind}_out_${i}`,
      kind,
      x: 50 + Math.cos(ang) * 11.1,
      y: 50 + Math.sin(ang) * 11.1,
      pocketed: false
    });
  }
  return coins;
}

function findNonOverlappingSpot(
  coins: CarromCoin[],
  prefX: number,
  prefY: number,
  minDist = COIN_RADIUS * 2.15
): { x: number; y: number } {
  const active = coins.filter((c) => !c.pocketed);
  const fits = (x: number, y: number) =>
    x >= BOARD_MIN + COIN_RADIUS &&
    x <= BOARD_MAX - COIN_RADIUS &&
    y >= BOARD_MIN + COIN_RADIUS &&
    y <= BOARD_MAX - COIN_RADIUS &&
    active.every((c) => Math.hypot(c.x - x, c.y - y) >= minDist);

  if (fits(prefX, prefY)) return { x: prefX, y: prefY };
  for (let ring = 1; ring <= 14; ring++) {
    const r = ring * (COIN_RADIUS * 1.15);
    const steps = Math.max(8, ring * 8);
    for (let k = 0; k < steps; k++) {
      const ang = (k * Math.PI * 2) / steps;
      const cx = prefX + Math.cos(ang) * r;
      const cy = prefY + Math.sin(ang) * r;
      if (fits(cx, cy)) {
        return { x: Math.round(cx * 100) / 100, y: Math.round(cy * 100) / 100 };
      }
    }
  }
  return { x: prefX, y: prefY };
}

function simulateCarromShot(
  initialCoins: CarromCoin[],
  strikerX: number,
  strikerY: number,
  angleDeg: number,
  power: number
) {
  const rad = (angleDeg * Math.PI) / 180;
  const clampedPower = Math.min(1, Math.max(0.15, power));
  // Energetic speed so long cross-board & wall bank reflection shots carry crisply
  const speed = 1.65 + clampedPower * 4.35;

  interface Body {
    id: string;
    r: number;
    mass: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    pocketed: boolean;
  }

  const striker: Body = {
    id: "striker",
    r: STRIKER_RADIUS,
    mass: 1.9,
    x: strikerX,
    y: strikerY,
    vx: Math.cos(rad) * speed,
    vy: Math.sin(rad) * speed,
    pocketed: false
  };

  const coinBodies: Body[] = initialCoins.map((c) => ({
    id: c.id,
    r: COIN_RADIUS,
    mass: 1,
    x: c.x,
    y: c.y,
    vx: 0,
    vy: 0,
    pocketed: c.pocketed
  }));

  const all: Body[] = [striker, ...coinBodies];
  const pocketedNow: string[] = [];
  let strikerPocketed = false;
  const frames: CarromShotFrame[] = [];

  const separateAndResolve = (applyImpulse: boolean) => {
    const passes = applyImpulse ? 3 : 4;
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < all.length; i++) {
        const a = all[i]!;
        if (a.pocketed) continue;
        for (let j = i + 1; j < all.length; j++) {
          const b = all[j]!;
          if (b.pocketed) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          const minDist = a.r + b.r;
          if (dist < minDist) {
            const nx = dist > 0.0001 ? dx / dist : 1;
            const ny = dist > 0.0001 ? dy / dist : 0;
            if (dist <= 0.0001) dist = 0.0001;
            const overlap = minDist - dist;
            const totalM = a.mass + b.mass;
            a.x -= nx * overlap * (b.mass / totalM);
            a.y -= ny * overlap * (b.mass / totalM);
            b.x += nx * overlap * (a.mass / totalM);
            b.y += ny * overlap * (a.mass / totalM);

            if (applyImpulse && pass === 0) {
              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                const restitution = 0.93;
                const impulse = (-(1 + restitution) * velAlongNormal) / (1 / a.mass + 1 / b.mass);
                a.vx -= (impulse / a.mass) * nx;
                a.vy -= (impulse / a.mass) * ny;
                b.vx += (impulse / b.mass) * nx;
                b.vy += (impulse / b.mass) * ny;
              }
            }
          }
        }
        // Keep separated bodies inside rails too
        if (a.x - a.r < BOARD_MIN) a.x = BOARD_MIN + a.r;
        else if (a.x + a.r > BOARD_MAX) a.x = BOARD_MAX - a.r;
        if (a.y - a.r < BOARD_MIN) a.y = BOARD_MIN + a.r;
        else if (a.y + a.r > BOARD_MAX) a.y = BOARD_MAX - a.r;
      }
    }
  };

  // Ensure zero initial overlap (e.g., striker placed near a coin resting on baseline)
  separateAndResolve(false);

  const SUB_STEPS = 4;
  const DT = 1 / SUB_STEPS;
  const POWDER_FRICTION_PER_SUBSTEP = Math.pow(0.985, DT);
  const WALL_RESTITUTION = 0.92;
  const MAX_FRAMES = 180;

  for (let step = 0; step < MAX_FRAMES; step++) {
    for (let sub = 0; sub < SUB_STEPS; sub++) {
      for (const b of all) {
        if (b.pocketed) continue;
        b.x += b.vx * DT;
        b.y += b.vy * DT;
        b.vx *= POWDER_FRICTION_PER_SUBSTEP;
        b.vy *= POWDER_FRICTION_PER_SUBSTEP;
        if (Math.hypot(b.vx, b.vy) < 0.018) {
          b.vx = 0;
          b.vy = 0;
        }

        // Elastic cushion bounce for smooth wall reflection / bank shots
        if (b.x - b.r < BOARD_MIN) {
          b.x = BOARD_MIN + b.r;
          b.vx = Math.abs(b.vx) * WALL_RESTITUTION;
        } else if (b.x + b.r > BOARD_MAX) {
          b.x = BOARD_MAX - b.r;
          b.vx = -Math.abs(b.vx) * WALL_RESTITUTION;
        }
        if (b.y - b.r < BOARD_MIN) {
          b.y = BOARD_MIN + b.r;
          b.vy = Math.abs(b.vy) * WALL_RESTITUTION;
        } else if (b.y + b.r > BOARD_MAX) {
          b.y = BOARD_MAX - b.r;
          b.vy = -Math.abs(b.vy) * WALL_RESTITUTION;
        }

        // Corner pockets
        for (const [px, py] of POCKETS) {
          if (Math.hypot(b.x - px, b.y - py) <= POCKET_RADIUS) {
            b.pocketed = true;
            b.vx = 0;
            b.vy = 0;
            if (b.id === "striker") strikerPocketed = true;
            else pocketedNow.push(b.id);
            break;
          }
        }
      }

      separateAndResolve(true);
    }

    frames.push({
      t: step,
      striker: {
        x: Math.round(striker.x * 100) / 100,
        y: Math.round(striker.y * 100) / 100,
        visible: !striker.pocketed
      },
      coins: coinBodies.map((c) => ({
        id: c.id,
        x: Math.round(c.x * 100) / 100,
        y: Math.round(c.y * 100) / 100,
        pocketed: c.pocketed
      }))
    });

    if (all.every((b) => b.pocketed || (b.vx === 0 && b.vy === 0))) {
      break;
    }
  }

  // Final overlap cleanup pass on resting coin positions
  separateAndResolve(false);

  const nextCoins: CarromCoin[] = initialCoins.map((orig) => {
    const body = coinBodies.find((b) => b.id === orig.id)!;
    return {
      ...orig,
      x: Math.round(body.x * 100) / 100,
      y: Math.round(body.y * 100) / 100,
      pocketed: body.pocketed
    };
  });

  return { nextCoins, pocketedNow, strikerPocketed, frames };
}

export const carromModule: GameModule<
  CarromPublicState,
  CarromAction,
  CarromConfig,
  CarromPublicState
> = {
  id: "carrom",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultCarromConfig,

  init(players: Player[], config: CarromConfig): CarromPublicState {
    const p0 = players[0]!.id;
    const p1 = players[1]!.id;
    return {
      phase: "playing",
      config,
      playerOrder: [p0, p1],
      currentTurnId: p0,
      coins: createRack(),
      queenState: "on_board",
      scores: { [p0]: 0, [p1]: 0 },
      winnerIds: [],
      lastShot: null,
      lastEvent: "P1 (White) breaks first! Position striker & drag to aim."
    };
  },

  validateAction(state, playerId, action): string | null {
    if (action.type !== "shoot") return "Unknown Carrom action.";
    if (state.phase !== "playing") return "Match over.";
    if (playerId !== state.currentTurnId) return "Wait for your shot.";
    if (
      typeof action.strikerX !== "number" ||
      Number.isNaN(action.strikerX) ||
      action.strikerX < 15 ||
      action.strikerX > 85
    ) {
      return "Place striker on the baseline.";
    }
    return null;
  },

  applyAction(state, playerId, action): CarromPublicState {
    const slot = playerId === state.playerOrder[0] ? 0 : 1;
    const oppId = slot === 0 ? state.playerOrder[1] : state.playerOrder[0];
    const myKind = slot === 0 ? "white" : "black";
    const strikerY = slot === 0 ? 84 : 16;

    const sim = simulateCarromShot(
      state.coins,
      action.strikerX,
      strikerY,
      action.angleDeg,
      action.power
    );

    const coins = sim.nextCoins.map((c) => ({ ...c }));
    const pocketedMy = sim.pocketedNow.filter(
      (id) => coins.find((c) => c.id === id)?.kind === myKind
    );
    const pocketedQueen = sim.pocketedNow.includes("queen");
    let queenState = state.queenState;

    // Return queen if pending cover failed or foul occurred
    if (sim.strikerPocketed) {
      if (
        (slot === 0 && queenState === "pending_cover_p0") ||
        (slot === 1 && queenState === "pending_cover_p1") ||
        pocketedQueen
      ) {
        const q = coins.find((c) => c.id === "queen")!;
        const spot = findNonOverlappingSpot(coins, 50, 50);
        q.pocketed = false;
        q.x = spot.x;
        q.y = spot.y;
        queenState = "on_board";
      }
    } else {
      if (pocketedQueen) {
        if (pocketedMy.length > 0) {
          queenState = slot === 0 ? "claimed_p0" : "claimed_p1";
        } else {
          queenState = slot === 0 ? "pending_cover_p0" : "pending_cover_p1";
        }
      } else if (
        (slot === 0 && queenState === "pending_cover_p0") ||
        (slot === 1 && queenState === "pending_cover_p1")
      ) {
        if (pocketedMy.length > 0) {
          queenState = slot === 0 ? "claimed_p0" : "claimed_p1";
        } else {
          const q = coins.find((c) => c.id === "queen")!;
          const spot = findNonOverlappingSpot(coins, 50, 50);
          q.pocketed = false;
          q.x = spot.x;
          q.y = spot.y;
          queenState = "on_board";
        }
      }
    }

    const whiteLeft = coins.filter((c) => c.kind === "white" && !c.pocketed).length;
    const blackLeft = coins.filter((c) => c.kind === "black" && !c.pocketed).length;
    const p0Pocketed = 9 - whiteLeft + (queenState === "claimed_p0" ? 3 : 0);
    const p1Pocketed = 9 - blackLeft + (queenState === "claimed_p1" ? 3 : 0);
    const scores = { [state.playerOrder[0]]: p0Pocketed, [state.playerOrder[1]]: p1Pocketed };

    const seq = (state.lastShot?.seq ?? 0) + 1;
    const lastShot = {
      seq,
      shooterId: playerId,
      strikerX: action.strikerX,
      angleDeg: action.angleDeg,
      power: action.power,
      frames: sim.frames,
      pocketedIds: sim.pocketedNow,
      foul: sim.strikerPocketed
    };

    if (whiteLeft === 0 || blackLeft === 0) {
      const winner = whiteLeft === 0 ? state.playerOrder[0] : state.playerOrder[1];
      return {
        ...state,
        phase: "match_over",
        coins,
        queenState,
        scores,
        winnerIds: [winner],
        lastShot,
        lastEvent: `Cleared all coins — Carrom Victory!`
      };
    }

    const keepTurn = !sim.strikerPocketed && (pocketedMy.length > 0 || pocketedQueen);
    return {
      ...state,
      coins,
      queenState,
      scores,
      currentTurnId: keepTurn ? playerId : oppId,
      lastShot,
      lastEvent: sim.strikerPocketed
        ? "Striker foul! Turn passes."
        : pocketedQueen
          ? "Red Queen pocketed!"
          : keepTurn
            ? `Pocketed ${pocketedMy.length} coin! Shoot again!`
            : "Clean shot — opponent's turn."
    };
  },

  onTimeout(state): CarromPublicState {
    if (state.phase !== "playing") return state;
    const shot = this.getBotAction?.(state, state.currentTurnId);
    return shot ? this.applyAction(state, state.currentTurnId, shot) : state;
  },

  sanitizeForPlayer(state): CarromPublicState {
    return state;
  },

  getBotAction(state, botId): CarromAction | null {
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const slot = botId === state.playerOrder[0] ? 0 : 1;
    const myKind = slot === 0 ? "white" : "black";
    const strikerY = slot === 0 ? 84 : 16;
    const target = state.coins.find((c) => !c.pocketed && c.kind === myKind) ?? state.coins[0]!;
    const strikerX = Math.max(20, Math.min(80, target.x + (Math.random() - 0.5) * 8));
    const angleDeg = (Math.atan2(target.y - strikerY, target.x - strikerX) * 180) / Math.PI;
    return { type: "shoot", strikerX, angleDeg, power: 0.82 };
  },

  getBotDelayMs(state: CarromPublicState): number {
    const frameCount = state.lastShot?.frames.length ?? 45;
    return Math.min(4200, Math.max(1200, frameCount * 17 + 360));
  },

  getActiveTurnPlayerIds(state): string[] {
    return state.phase === "playing" ? [state.currentTurnId] : [];
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.winnerIds;
  }
};
