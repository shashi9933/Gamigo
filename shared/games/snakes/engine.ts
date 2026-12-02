import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt } from "../../random";
import type {
  BoardJump,
  PowerTile,
  SnakesAction,
  SnakesBoardSize,
  SnakesConfig,
  SnakesMoveTrace,
  SnakesPublicPlayer,
  SnakesPublicState
} from "./types";

export interface SnakesPlayerState {
  playerId: string;
  slotIndex: number;
  position: number;
  hasShield: boolean;
  roundWins: number;
  snakesHit: number;
  laddersClimbed: number;
}

export interface SnakesMasterState {
  phase: "playing" | "round_over" | "match_over";
  config: SnakesConfig;
  roundNumber: number;
  playerOrder: string[];
  currentTurnIndex: number;
  diceValue: number | null;
  rollSeq: number;
  moveSeq: number;
  consecutiveSixes: number;
  jumps: BoardJump[];
  powerTiles: PowerTile[];
  players: Record<string, SnakesPlayerState>;
  lastMove: SnakesMoveTrace | null;
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  lastEvent: string | null;
}

export const defaultSnakesConfig: SnakesConfig = {
  boardSize: 100,
  exactFinish: "bounce_back",
  startRule: "any",
  sixBonusRoll: true,
  threeSixesPenalty: true,
  ladderBonusRoll: true,
  powerTiles: true,
  collisionRule: "none",
  randomizeBoard: false,
  matchFormat: "single"
};

const PRESET_JUMPS: Record<SnakesBoardSize, BoardJump[]> = {
  64: [
    { from: 4, to: 25, kind: "ladder" },
    { from: 13, to: 34, kind: "ladder" },
    { from: 22, to: 42, kind: "ladder" },
    { from: 38, to: 59, kind: "ladder" },
    { from: 28, to: 9, kind: "snake" },
    { from: 46, to: 18, kind: "snake" },
    { from: 54, to: 31, kind: "snake" },
    { from: 62, to: 20, kind: "snake" }
  ],
  100: [
    { from: 4, to: 25, kind: "ladder" },
    { from: 13, to: 46, kind: "ladder" },
    { from: 33, to: 49, kind: "ladder" },
    { from: 42, to: 63, kind: "ladder" },
    { from: 50, to: 69, kind: "ladder" },
    { from: 62, to: 81, kind: "ladder" },
    { from: 74, to: 92, kind: "ladder" },
    { from: 27, to: 5, kind: "snake" },
    { from: 40, to: 3, kind: "snake" },
    { from: 43, to: 18, kind: "snake" },
    { from: 54, to: 31, kind: "snake" },
    { from: 66, to: 45, kind: "snake" },
    { from: 76, to: 58, kind: "snake" },
    { from: 89, to: 53, kind: "snake" },
    { from: 99, to: 41, kind: "snake" }
  ],
  121: [
    { from: 5, to: 31, kind: "ladder" },
    { from: 16, to: 49, kind: "ladder" },
    { from: 29, to: 64, kind: "ladder" },
    { from: 44, to: 80, kind: "ladder" },
    { from: 61, to: 96, kind: "ladder" },
    { from: 83, to: 113, kind: "ladder" },
    { from: 35, to: 8, kind: "snake" },
    { from: 56, to: 21, kind: "snake" },
    { from: 72, to: 39, kind: "snake" },
    { from: 91, to: 52, kind: "snake" },
    { from: 108, to: 67, kind: "snake" },
    { from: 118, to: 48, kind: "snake" }
  ]
};

function generateRandomJumps(boardSize: SnakesBoardSize): BoardJump[] {
  const countPerKind = boardSize === 64 ? 5 : boardSize === 100 ? 7 : 8;
  const used = new Set<number>([1, boardSize]);
  const jumps: BoardJump[] = [];

  for (let i = 0; i < countPerKind; i++) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const from = cryptoRandomInt(boardSize - 18) + 3;
      const delta = cryptoRandomInt(Math.floor(boardSize * 0.3)) + 10;
      const to = Math.min(boardSize - 2, from + delta);
      if (to > from + 6 && !used.has(from) && !used.has(to)) {
        used.add(from);
        used.add(to);
        jumps.push({ from, to, kind: "ladder" });
        break;
      }
    }
  }

  for (let i = 0; i < countPerKind; i++) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const from = cryptoRandomInt(boardSize - 14) + 12;
      const delta = cryptoRandomInt(Math.floor(boardSize * 0.35)) + 9;
      const to = Math.max(2, from - delta);
      if (from > to + 6 && !used.has(from) && !used.has(to)) {
        used.add(from);
        used.add(to);
        jumps.push({ from, to, kind: "snake" });
        break;
      }
    }
  }

  return jumps;
}

function generatePowerTiles(
  boardSize: SnakesBoardSize,
  jumps: BoardJump[],
  enabled: boolean
): PowerTile[] {
  if (!enabled) return [];
  const blocked = new Set<number>([1, boardSize]);
  for (const j of jumps) {
    blocked.add(j.from);
    blocked.add(j.to);
  }
  const tiles: PowerTile[] = [];
  const kinds: Array<"boost" | "shield"> = [
    "boost",
    "shield",
    "boost",
    "shield",
    "boost",
    "shield"
  ];
  for (const kind of kinds) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const sq = cryptoRandomInt(boardSize - 8) + 4;
      if (!blocked.has(sq)) {
        blocked.add(sq);
        tiles.push({ square: sq, kind });
        break;
      }
    }
  }
  return tiles;
}

function initRound(
  playerOrder: string[],
  config: SnakesConfig,
  roundNumber: number,
  prevWins: Record<string, number>
): SnakesMasterState {
  const jumps = config.randomizeBoard
    ? generateRandomJumps(config.boardSize)
    : PRESET_JUMPS[config.boardSize];
  const powerTiles = generatePowerTiles(config.boardSize, jumps, config.powerTiles);

  const players: Record<string, SnakesPlayerState> = {};
  playerOrder.forEach((pid, idx) => {
    players[pid] = {
      playerId: pid,
      slotIndex: idx,
      position: 0,
      hasShield: false,
      roundWins: prevWins[pid] ?? 0,
      snakesHit: 0,
      laddersClimbed: 0
    };
  });

  return {
    phase: "playing",
    config: { ...config },
    roundNumber,
    playerOrder,
    currentTurnIndex: 0,
    diceValue: null,
    rollSeq: 0,
    moveSeq: 0,
    consecutiveSixes: 0,
    jumps,
    powerTiles,
    players,
    lastMove: null,
    roundWinnerId: null,
    matchWinnerId: null,
    lastEvent: `Snakes & Ladders Round ${roundNumber} started!`
  };
}

export const snakesModule: GameModule<
  SnakesMasterState,
  SnakesAction,
  SnakesConfig,
  SnakesPublicState
> = {
  id: "snakes",
  minPlayers: 2,
  maxPlayers: 5,
  defaultConfig: defaultSnakesConfig,

  init(players: Player[], config: SnakesConfig): SnakesMasterState {
    const active = players.filter((p) => !p.isSpectator).slice(0, 5);
    const playerOrder = active.map((p) => p.id);
    return initRound(playerOrder, config, 1, {});
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) return "Spectators cannot play.";
    if (action.type === "next_round") {
      return state.phase === "round_over" ? null : "Round is not over.";
    }
    if (state.phase !== "playing") return "Match is over.";
    if (state.playerOrder[state.currentTurnIndex] !== playerId) {
      return "Not your turn.";
    }
    if (action.type === "roll_dice") return null;
    return "Unknown action.";
  },

  applyAction(state, playerId, action): SnakesMasterState {
    if (action.type === "next_round") {
      const wins: Record<string, number> = {};
      for (const pid of state.playerOrder) {
        wins[pid] = state.players[pid]!.roundWins;
      }
      return initRound(state.playerOrder, state.config, state.roundNumber + 1, wins);
    }

    if (action.type === "roll_dice") {
      const dice = cryptoRandomInt(6) + 1;
      const nextSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;
      const nextRollSeq = state.rollSeq + 1;

      if (state.config.threeSixesPenalty && nextSixes >= 3) {
        return {
          ...state,
          diceValue: dice,
          rollSeq: nextRollSeq,
          consecutiveSixes: 0,
          currentTurnIndex: (state.currentTurnIndex + 1) % state.playerOrder.length,
          lastEvent: "Rolled three 6s — turn forfeited!"
        };
      }

      const p = state.players[playerId]!;
      const boardSize = state.config.boardSize;
      const fromPos = p.position;
      let nextPos = p.position;
      let hasShield = p.hasShield;
      let snakesHit = p.snakesHit;
      let laddersClimbed = p.laddersClimbed;
      let climbedLadder = false;
      let eventMsg = `Rolled ${dice}.`;
      const steps: number[] = [];

      // Start rule check when at position 0
      if (p.position === 0) {
        const canEnter =
          state.config.startRule === "any" ||
          (state.config.startRule === "six_to_start" && dice === 6) ||
          (state.config.startRule === "one_or_six" && (dice === 1 || dice === 6));

        if (!canEnter) {
          return {
            ...state,
            diceValue: dice,
            rollSeq: nextRollSeq,
            consecutiveSixes: nextSixes,
            currentTurnIndex: (state.currentTurnIndex + 1) % state.playerOrder.length,
            lastEvent: `Rolled ${dice} — need ${
              state.config.startRule === "six_to_start" ? "6" : "1 or 6"
            } to start!`
          };
        }
        nextPos = state.config.startRule === "any" ? dice : 1;
        for (let sq = 1; sq <= nextPos; sq++) {
          steps.push(sq);
        }
        eventMsg =
          state.config.startRule === "any"
            ? `Rolled ${dice} → moved to ${nextPos}!`
            : `Rolled ${dice} — entered square 1!`;
      } else {
        const rawTarget = p.position + dice;
        if (rawTarget > boardSize) {
          if (state.config.exactFinish === "exact") {
            nextPos = p.position;
            eventMsg = `Rolled ${dice} — need exact ${boardSize - p.position} to win.`;
          } else if (state.config.exactFinish === "bounce_back") {
            nextPos = boardSize - (rawTarget - boardSize);
            for (let sq = p.position + 1; sq <= boardSize; sq++) {
              steps.push(sq);
            }
            for (let sq = boardSize - 1; sq >= nextPos; sq--) {
              steps.push(sq);
            }
            eventMsg = `Rolled ${dice} — bounced back to ${nextPos}!`;
          } else {
            nextPos = boardSize;
            for (let sq = p.position + 1; sq <= boardSize; sq++) {
              steps.push(sq);
            }
          }
        } else {
          nextPos = rawTarget;
          for (let sq = p.position + 1; sq <= nextPos; sq++) {
            steps.push(sq);
          }
          eventMsg = `Rolled ${dice} → square ${nextPos}.`;
        }
      }

      let boostTrace: SnakesMoveTrace["boost"] | undefined;
      // Check Power Tiles
      const power = state.powerTiles.find((pt) => pt.square === nextPos);
      if (power) {
        if (power.kind === "shield") {
          hasShield = true;
          eventMsg = `Rolled ${dice} → Shield acquired at ${nextPos}!`;
        } else if (power.kind === "boost") {
          const boostFrom = nextPos;
          nextPos = Math.min(boardSize, nextPos + 3);
          if (nextPos > boostFrom) {
            boostTrace = { from: boostFrom, to: nextPos };
          }
          eventMsg = `Rolled ${dice} → Boost +3 to ${nextPos}!`;
        }
      }

      let jumpTrace: SnakesMoveTrace["jump"] | undefined;
      // Check Snakes & Ladders jump
      const jump = state.jumps.find((j) => j.from === nextPos);
      if (jump) {
        if (jump.kind === "ladder") {
          jumpTrace = { kind: "ladder", from: nextPos, to: jump.to };
          nextPos = jump.to;
          laddersClimbed++;
          climbedLadder = true;
          eventMsg = `Rolled ${dice} → Climbed ladder ${jump.from} → ${jump.to}!`;
        } else {
          if (hasShield) {
            hasShield = false;
            eventMsg = `Rolled ${dice} → Shield blocked snake at ${jump.from}!`;
          } else {
            jumpTrace = { kind: "snake", from: nextPos, to: jump.to };
            nextPos = jump.to;
            snakesHit++;
            eventMsg = `Rolled ${dice} → Snake bite ${jump.from} → ${jump.to}!`;
          }
        }
      }

      const nextPlayers: Record<string, SnakesPlayerState> = {
        ...state.players,
        [playerId]: {
          ...p,
          position: nextPos,
          hasShield,
          snakesHit,
          laddersClimbed
        }
      };

      const bumpedPlayers: SnakesMoveTrace["bumpedPlayers"] = [];
      // Optional bump-back collision rule
      if (
        state.config.collisionRule === "bump_back" &&
        nextPos > 1 &&
        nextPos < boardSize
      ) {
        for (const oppId of state.playerOrder) {
          if (oppId === playerId) continue;
          const opp = nextPlayers[oppId]!;
          if (opp.position === nextPos) {
            const bumpedTo = Math.max(1, opp.position - 5);
            bumpedPlayers.push({ playerId: oppId, from: opp.position, to: bumpedTo });
            nextPlayers[oppId] = {
              ...opp,
              position: bumpedTo
            };
            eventMsg += ` Bumped opponent back!`;
          }
        }
      }

      const nextMoveSeq = steps.length > 0 ? state.moveSeq + 1 : state.moveSeq;
      const moveTrace: SnakesMoveTrace | null =
        steps.length > 0
          ? {
              seq: nextMoveSeq,
              playerId,
              dice,
              from: fromPos,
              to: nextPos,
              steps,
              ...(boostTrace ? { boost: boostTrace } : {}),
              ...(jumpTrace ? { jump: jumpTrace } : {}),
              bumpedPlayers
            }
          : state.lastMove;

      // Win check
      if (nextPos >= boardSize) {
        const nextRoundWins = p.roundWins + 1;
        nextPlayers[playerId] = { ...nextPlayers[playerId]!, roundWins: nextRoundWins };
        const needed = state.config.matchFormat === "best_of_3" ? 2 : 1;
        const isMatchOver = nextRoundWins >= needed;
        return {
          ...state,
          phase: isMatchOver ? "match_over" : "round_over",
          diceValue: dice,
          rollSeq: nextRollSeq,
          moveSeq: nextMoveSeq,
          consecutiveSixes: 0,
          players: nextPlayers,
          lastMove: moveTrace,
          roundWinnerId: playerId,
          matchWinnerId: isMatchOver ? playerId : null,
          lastEvent: isMatchOver
            ? `Reached ${boardSize} — Champion!`
            : `Reached ${boardSize} — Round Winner!`
        };
      }

      const bonusRoll =
        (dice === 6 && state.config.sixBonusRoll) ||
        (climbedLadder && state.config.ladderBonusRoll);

      return {
        ...state,
        diceValue: dice,
        rollSeq: nextRollSeq,
        moveSeq: nextMoveSeq,
        consecutiveSixes: nextSixes,
        players: nextPlayers,
        lastMove: moveTrace,
        currentTurnIndex: bonusRoll
          ? state.currentTurnIndex
          : (state.currentTurnIndex + 1) % state.playerOrder.length,
        lastEvent: bonusRoll ? `${eventMsg} Bonus roll!` : eventMsg
      };
    }

    return state;
  },

  onTimeout(state): SnakesMasterState {
    if (state.phase === "round_over") {
      return snakesModule.applyAction(state, state.playerOrder[0]!, { type: "next_round" });
    }
    if (state.phase !== "playing") return state;
    const pid = state.playerOrder[state.currentTurnIndex]!;
    return snakesModule.applyAction(state, pid, { type: "roll_dice" });
  },

  sanitizeForPlayer(state): SnakesPublicState {
    const publicPlayers: Record<string, SnakesPublicPlayer> = {};
    for (const pid of state.playerOrder) {
      publicPlayers[pid] = { ...state.players[pid]! };
    }
    return {
      phase: state.phase,
      config: state.config,
      roundNumber: state.roundNumber,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      diceValue: state.diceValue,
      rollSeq: state.rollSeq,
      consecutiveSixes: state.consecutiveSixes,
      jumps: state.jumps,
      powerTiles: state.powerTiles,
      players: publicPlayers,
      lastMove: state.lastMove,
      roundWinnerId: state.roundWinnerId,
      matchWinnerId: state.matchWinnerId,
      lastEvent: state.lastEvent
    };
  },

  getBotDelayMs(state): number {
    if (
      state.lastEvent?.includes("need exact") ||
      state.lastEvent?.includes("forfeited") ||
      state.lastEvent?.includes("to start!")
    ) {
      return 2350;
    }
    if (!state.lastMove) return 1600;
    const stepTime = state.lastMove.steps.length * 215;
    const boostTime = state.lastMove.boost ? 750 : 0;
    const jumpTime = state.lastMove.jump ? 1250 : 0;
    const bumpTime = state.lastMove.bumpedPlayers.length > 0 ? 500 : 0;
    return Math.min(5600, 2100 + stepTime + boostTime + jumpTime + bumpTime);
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase !== "playing") return [];
    const pid = state.playerOrder[state.currentTurnIndex];
    return pid ? [pid] : [];
  },

  getBotAction(state, botId): SnakesAction | null {
    if (state.phase !== "playing") return null;
    if (state.playerOrder[state.currentTurnIndex] !== botId) return null;
    return { type: "roll_dice" };
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerId ? [state.matchWinnerId] : [];
  }
};
