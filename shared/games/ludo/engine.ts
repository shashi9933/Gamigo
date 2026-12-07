import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt } from "../../random";
import type {
  LudoAction,
  LudoCaptureTrace,
  LudoConfig,
  LudoMoveTrace,
  LudoPublicPlayer,
  LudoPublicState,
  LudoToken
} from "./types";

export interface LudoPlayerState {
  playerId: string;
  slotIndex: number;
  armIndex: number;
  tokens: number[]; // progress values (-1 = yard, 0..homeFinishProgress)
  roundWins: number;
}

export interface LudoMasterState {
  phase: "playing" | "round_over" | "match_over";
  config: LudoConfig;
  roundNumber: number;
  armCount: 4 | 5;
  outerLength: number;
  homeEntryProgress: number;
  homeFinishProgress: number;
  safeOuterIndices: number[];
  playerOrder: string[];
  currentTurnIndex: number;
  turnStep: "awaiting_roll" | "awaiting_move";
  diceValue: number | null;
  rollSeq: number;
  moveSeq: number;
  consecutiveSixes: number;
  legalTokenIndices: number[];
  players: Record<string, LudoPlayerState>;
  lastMove: LudoMoveTrace | null;
  roundWinnerId: string | null;
  matchWinnerId: string | null;
  lastEvent: string | null;
}

export const defaultLudoConfig: LudoConfig = {
  tokensPerPlayer: 4,
  spawnRolls: "six_only",
  safeZones: true,
  captureBonusRoll: true,
  homeBonusRoll: true,
  threeSixesPenalty: true,
  exactRollFinish: true,
  blockPairs: true,
  winCondition: "all_home",
  matchFormat: "single"
};

export function toOuterIndex(
  armIndex: number,
  progress: number,
  outerLength: number
): number | null {
  if (progress < 0 || progress > outerLength - 2) return null;
  return (armIndex * 13 + progress) % outerLength;
}

function getArmAssignments(playerCount: number): { armCount: 4 | 5; arms: number[] } {
  if (playerCount === 5) {
    return { armCount: 5, arms: [0, 1, 2, 3, 4] };
  }
  if (playerCount === 2) {
    return { armCount: 4, arms: [0, 2] };
  }
  if (playerCount === 3) {
    return { armCount: 4, arms: [0, 1, 2] };
  }
  return { armCount: 4, arms: [0, 1, 2, 3] };
}

function computeSafeIndices(armCount: 4 | 5, outerLength: number, enabled: boolean): number[] {
  if (!enabled) return [];
  const indices: number[] = [];
  for (let a = 0; a < armCount; a++) {
    indices.push((a * 13) % outerLength);
    indices.push((a * 13 + 8) % outerLength);
  }
  return indices;
}

export function getLegalTokens(
  state: LudoMasterState,
  playerId: string,
  dice: number
): number[] {
  const p = state.players[playerId];
  if (!p) return [];
  const canSpawn =
    dice === 6 || (state.config.spawnRolls === "one_or_six" && dice === 1);

  const legal: number[] = [];
  p.tokens.forEach((prog, idx) => {
    if (prog === -1) {
      if (canSpawn) legal.push(idx);
      return;
    }
    if (prog >= state.homeFinishProgress) return;
    const nextProg = prog + dice;
    if (state.config.exactRollFinish && nextProg > state.homeFinishProgress) {
      return;
    }
    legal.push(idx);
  });
  return legal;
}

function initRound(
  playerOrder: string[],
  config: LudoConfig,
  roundNumber: number,
  prevWins: Record<string, number>
): LudoMasterState {
  const { armCount, arms } = getArmAssignments(playerOrder.length);
  const outerLength = armCount * 13;
  const homeEntryProgress = outerLength - 2;
  const homeFinishProgress = outerLength + 4;
  const safeOuterIndices = computeSafeIndices(armCount, outerLength, config.safeZones);

  const players: Record<string, LudoPlayerState> = {};
  playerOrder.forEach((pid, idx) => {
    players[pid] = {
      playerId: pid,
      slotIndex: idx,
      armIndex: arms[idx]!,
      tokens: new Array(config.tokensPerPlayer).fill(-1),
      roundWins: prevWins[pid] ?? 0
    };
  });

  return {
    phase: "playing",
    config: { ...config },
    roundNumber,
    armCount,
    outerLength,
    homeEntryProgress,
    homeFinishProgress,
    safeOuterIndices,
    playerOrder,
    currentTurnIndex: 0,
    turnStep: "awaiting_roll",
    diceValue: null,
    rollSeq: 0,
    moveSeq: 0,
    consecutiveSixes: 0,
    legalTokenIndices: [],
    players,
    lastMove: null,
    roundWinnerId: null,
    matchWinnerId: null,
    lastEvent: `Ludo Round ${roundNumber} started!`
  };
}

function advanceTurn(
  state: LudoMasterState,
  event: string,
  lastDiceValue: number | null = null
): LudoMasterState {
  return {
    ...state,
    currentTurnIndex: (state.currentTurnIndex + 1) % state.playerOrder.length,
    turnStep: "awaiting_roll",
    diceValue: lastDiceValue,
    consecutiveSixes: 0,
    legalTokenIndices: [],
    lastEvent: event
  };
}

export const ludoModule: GameModule<
  LudoMasterState,
  LudoAction,
  LudoConfig,
  LudoPublicState
> = {
  id: "ludo",
  minPlayers: 2,
  maxPlayers: 5,
  defaultConfig: defaultLudoConfig,

  init(players: Player[], config: LudoConfig): LudoMasterState {
    const active = players.filter((p) => !p.isSpectator).slice(0, 5);
    const playerOrder = active.map((p) => p.id);
    return initRound(playerOrder, config, 1, {});
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) return "Spectators cannot play.";

    if (action.type === "next_round") {
      return state.phase === "round_over" ? null : "Round is not over.";
    }

    if (state.phase !== "playing") return "Match is already over.";

    const currentPid = state.playerOrder[state.currentTurnIndex];
    if (currentPid !== playerId) return "Not your turn.";

    if (action.type === "roll_dice") {
      return state.turnStep === "awaiting_roll" ? null : "Select a goti to move first.";
    }

    if (action.type === "move_token") {
      if (state.turnStep !== "awaiting_move" || state.diceValue === null) {
        return "Roll the dice first.";
      }
      if (!state.legalTokenIndices.includes(action.tokenIndex)) {
        return "That goti cannot make a legal move.";
      }
      return null;
    }

    return "Unknown Ludo action.";
  },

  applyAction(state, playerId, action): LudoMasterState {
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
        return advanceTurn(
          { ...state, rollSeq: nextRollSeq },
          "Rolled three 6s in a row — turn forfeited!",
          dice
        );
      }

      const legal = getLegalTokens(state, playerId, dice);
      if (legal.length === 0) {
        return advanceTurn(
          { ...state, rollSeq: nextRollSeq },
          `Rolled ${dice} — no legal moves.`,
          dice
        );
      }

      return {
        ...state,
        turnStep: "awaiting_move",
        diceValue: dice,
        rollSeq: nextRollSeq,
        consecutiveSixes: nextSixes,
        legalTokenIndices: legal,
        lastEvent: `Rolled ${dice}! Pick a goti to move.`
      };
    }

    if (action.type === "move_token") {
      const dice = state.diceValue!;
      const p = state.players[playerId]!;
      const oldProg = p.tokens[action.tokenIndex]!;
      const nextProg =
        oldProg === -1
          ? 0
          : Math.min(state.homeFinishProgress, oldProg + dice);

      const pathProgresses: number[] = [];
      if (oldProg === -1) {
        pathProgresses.push(0);
      } else {
        for (let step = oldProg + 1; step <= nextProg; step++) {
          pathProgresses.push(step);
        }
      }

      const nextTokens = [...p.tokens];
      nextTokens[action.tokenIndex] = nextProg;

      const nextPlayers: Record<string, LudoPlayerState> = {
        ...state.players,
        [playerId]: { ...p, tokens: nextTokens }
      };

      let captured = false;
      const captures: LudoCaptureTrace[] = [];
      const landedOuter = toOuterIndex(p.armIndex, nextProg, state.outerLength);
      const isSafeSquare =
        landedOuter !== null && state.safeOuterIndices.includes(landedOuter);

      if (landedOuter !== null && !isSafeSquare) {
        for (const oppId of state.playerOrder) {
          if (oppId === playerId) continue;
          const opp = nextPlayers[oppId]!;
          const matchingIndices: number[] = [];
          opp.tokens.forEach((tp, tIdx) => {
            if (toOuterIndex(opp.armIndex, tp, state.outerLength) === landedOuter) {
              matchingIndices.push(tIdx);
            }
          });
          if (matchingIndices.length === 0) continue;
          if (state.config.blockPairs && matchingIndices.length >= 2) {
            continue; // Safe block pair!
          }
          const updatedOppTokens = [...opp.tokens];
          for (const idx of matchingIndices) {
            captures.push({
              playerId: oppId,
              tokenIndex: idx,
              fromProgress: opp.tokens[idx]!
            });
            updatedOppTokens[idx] = -1;
            captured = true;
          }
          nextPlayers[oppId] = { ...opp, tokens: updatedOppTokens };
        }
      }

      const nextMoveSeq = state.moveSeq + 1;
      const moveTrace: LudoMoveTrace = {
        seq: nextMoveSeq,
        playerId,
        tokenIndex: action.tokenIndex,
        fromProgress: oldProg,
        toProgress: nextProg,
        pathProgresses,
        captures
      };

      const reachedHome =
        oldProg < state.homeFinishProgress && nextProg === state.homeFinishProgress;
      const finishedCount = nextTokens.filter(
        (t) => t === state.homeFinishProgress
      ).length;

      const hasWonRound =
        state.config.winCondition === "first_one_home"
          ? finishedCount >= 1
          : finishedCount >= state.config.tokensPerPlayer;

      if (hasWonRound) {
        const nextRoundWins = p.roundWins + 1;
        nextPlayers[playerId] = { ...nextPlayers[playerId]!, roundWins: nextRoundWins };
        const neededWins = state.config.matchFormat === "best_of_3" ? 2 : 1;
        const isMatchOver = nextRoundWins >= neededWins;
        return {
          ...state,
          phase: isMatchOver ? "match_over" : "round_over",
          players: nextPlayers,
          moveSeq: nextMoveSeq,
          lastMove: moveTrace,
          turnStep: "awaiting_roll",
          diceValue: null,
          legalTokenIndices: [],
          roundWinnerId: playerId,
          matchWinnerId: isMatchOver ? playerId : null,
          lastEvent: isMatchOver
            ? "All gotis home — Ludo Champion!"
            : "Won the round!"
        };
      }

      const getsBonusRoll =
        dice === 6 ||
        (captured && state.config.captureBonusRoll) ||
        (reachedHome && state.config.homeBonusRoll);

      if (getsBonusRoll) {
        const reason = captured
          ? "Captured opponent goti! Bonus roll!"
          : reachedHome
            ? "Goti reached Home! Bonus roll!"
            : "Rolled a 6! Roll again!";
        return {
          ...state,
          players: nextPlayers,
          moveSeq: nextMoveSeq,
          lastMove: moveTrace,
          turnStep: "awaiting_roll",
          diceValue: null,
          legalTokenIndices: [],
          lastEvent: reason
        };
      }

      return advanceTurn(
        {
          ...state,
          players: nextPlayers,
          moveSeq: nextMoveSeq,
          lastMove: moveTrace
        },
        oldProg === -1 ? "Goti entered the board!" : `Moved ${dice} steps.`
      );
    }

    return state;
  },

  onTimeout(state): LudoMasterState {
    if (state.phase === "round_over") {
      return ludoModule.applyAction(state, state.playerOrder[0]!, { type: "next_round" });
    }
    if (state.phase !== "playing") return state;
    const pid = state.playerOrder[state.currentTurnIndex]!;
    if (state.turnStep === "awaiting_roll") {
      const rolled = ludoModule.applyAction(state, pid, { type: "roll_dice" });
      if (rolled.phase === "playing" && rolled.turnStep === "awaiting_move") {
        const tok = rolled.legalTokenIndices[0];
        if (tok !== undefined) {
          return ludoModule.applyAction(rolled, pid, {
            type: "move_token",
            tokenIndex: tok
          });
        }
      }
      return rolled;
    }
    const tok = state.legalTokenIndices[0];
    if (tok !== undefined) {
      return ludoModule.applyAction(state, pid, { type: "move_token", tokenIndex: tok });
    }
    return advanceTurn(state, "Turn timed out.");
  },

  sanitizeForPlayer(state): LudoPublicState {
    const publicPlayers: Record<string, LudoPublicPlayer> = {};
    for (const pid of state.playerOrder) {
      const p = state.players[pid]!;
      const tokens: LudoToken[] = p.tokens.map((prog, index) => ({
        index,
        progress: prog,
        outerIndex: toOuterIndex(p.armIndex, prog, state.outerLength)
      }));
      publicPlayers[pid] = {
        playerId: p.playerId,
        slotIndex: p.slotIndex,
        armIndex: p.armIndex,
        tokens,
        finishedCount: p.tokens.filter((t) => t === state.homeFinishProgress).length,
        roundWins: p.roundWins
      };
    }

    return {
      phase: state.phase,
      config: state.config,
      roundNumber: state.roundNumber,
      armCount: state.armCount,
      outerLength: state.outerLength,
      homeFinishProgress: state.homeFinishProgress,
      safeOuterIndices: state.safeOuterIndices,
      playerOrder: state.playerOrder,
      currentTurnIndex: state.currentTurnIndex,
      turnStep: state.turnStep,
      diceValue: state.diceValue,
      rollSeq: state.rollSeq,
      consecutiveSixes: state.consecutiveSixes,
      legalTokenIndices: state.legalTokenIndices,
      players: publicPlayers,
      lastMove: state.lastMove,
      roundWinnerId: state.roundWinnerId,
      matchWinnerId: state.matchWinnerId,
      lastEvent: state.lastEvent
    };
  },

  getBotDelayMs(state): number {
    if (state.turnStep === "awaiting_move") {
      return 1750;
    }
    if (
      state.lastEvent?.includes("no legal moves") ||
      state.lastEvent?.includes("forfeited")
    ) {
      return 2000;
    }
    if (state.lastMove && state.turnStep === "awaiting_roll") {
      const stepTime = state.lastMove.pathProgresses.length * 165;
      const captureTime = state.lastMove.captures.length > 0 ? 450 : 0;
      return Math.min(3800, 1750 + stepTime + captureTime);
    }
    return 1750;
  },

  getActiveTurnPlayerIds(state): string[] {
    if (state.phase !== "playing") return [];
    const pid = state.playerOrder[state.currentTurnIndex];
    return pid ? [pid] : [];
  },

  getBotAction(state, botId): LudoAction | null {
    if (state.phase !== "playing") return null;
    if (state.playerOrder[state.currentTurnIndex] !== botId) return null;

    if (state.turnStep === "awaiting_roll") {
      return { type: "roll_dice" };
    }

    const p = state.players[botId]!;
    const dice = state.diceValue ?? 1;
    let bestToken = state.legalTokenIndices[0]!;
    let bestScore = -999;

    for (const idx of state.legalTokenIndices) {
      const prog = p.tokens[idx]!;
      let score = 0;
      const nextProg = prog === -1 ? 0 : Math.min(state.homeFinishProgress, prog + dice);

      if (nextProg === state.homeFinishProgress) score += 200;
      if (prog === -1) score += 90;

      const outer = toOuterIndex(p.armIndex, nextProg, state.outerLength);
      if (outer !== null) {
        if (state.safeOuterIndices.includes(outer)) score += 60;
        else {
          for (const oppId of state.playerOrder) {
            if (oppId === botId) continue;
            const oppCount = state.players[oppId]!.tokens.filter(
              (tp) => toOuterIndex(state.players[oppId]!.armIndex, tp, state.outerLength) === outer
            ).length;
            if (oppCount === 1 || (!state.config.blockPairs && oppCount >= 1)) {
              score += 150;
            }
          }
        }
      }
      score += nextProg;

      if (score > bestScore) {
        bestScore = score;
        bestToken = idx;
      }
    }

    return { type: "move_token", tokenIndex: bestToken };
  },

  isMatchOver(state): boolean {
    return state.phase === "match_over";
  },

  getMatchWinners(state): string[] {
    return state.matchWinnerId ? [state.matchWinnerId] : [];
  }
};
