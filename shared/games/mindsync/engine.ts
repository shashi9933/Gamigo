import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt } from "../../random";
import type {
  MindSyncAction,
  MindSyncConfig,
  MindSyncMasterState,
  MindSyncPublicState,
  MindSyncSpectrum
} from "./types";

export const defaultMindSyncConfig: MindSyncConfig = {
  rounds: 4
};

const SPECTRUMS: MindSyncSpectrum[] = [
  { left: "Ice Cold", right: "Scorching Hot" },
  { left: "Underrated", right: "Overrated" },
  { left: "Harmless", right: "Deadly" },
  { left: "Light Snack", right: "Heavy Feast" },
  { left: "Worst Gift", right: "Best Gift" },
  { left: "Cheap", right: "Priceless" },
  { left: "Boring Hobby", right: "Extreme Thrill" },
  { left: "Good Pet", right: "Terrible Pet" },
  { left: "Quiet Spot", right: "Loudest Place" },
  { left: "Forgettable Movie", right: "Instant Classic" },
  { left: "Morning Thing", right: "Midnight Thing" },
  { left: "Easy Skill", right: "Impossible Mastery" },
  { left: "Smells Awful", right: "Smells Heavenly" },
  { left: "Totally Fake", right: "100% Real" },
  { left: "Slow", right: "Supersonic" },
  { left: "Fragile", right: "Indestructible" },
  { left: "Guilty Pleasure", right: "Fine Art" },
  { left: "Awkward Small Talk", right: "Deep Question" },
  { left: "Terrible Superpower", right: "God-Tier Power" },
  { left: "Useless Invention", right: "World-Changing" },
  { left: "Bad Pizza Topping", right: "Elite Topping" },
  { left: "Old-Fashioned", right: "Futuristic" },
  { left: "Tiny", right: "Colossal" },
  { left: "Unlucky", right: "Pure Jackpot" }
];

function pickSpectrum(exclude: string[]): MindSyncSpectrum {
  const exSet = new Set(exclude.map((s) => s.toLowerCase()));
  const fresh = SPECTRUMS.filter((sp) => !exSet.has(`${sp.left}-${sp.right}`.toLowerCase()));
  const pool = fresh.length > 0 ? fresh : SPECTRUMS;
  return pool[cryptoRandomInt(pool.length)]!;
}

function revealRound(state: MindSyncMasterState): MindSyncMasterState {
  const nextScores = { ...state.scores };
  const roundDeltas: Record<string, number> = {};
  const psychicId = state.playerOrder[state.psychicIndex]!;
  let psychicBonus = 0;

  for (const pid of state.playerOrder) {
    if (pid === psychicId) continue;
    const g = state.guesses[pid];
    if (g === undefined) {
      roundDeltas[pid] = 0;
      continue;
    }
    const diff = Math.abs(g - state.targetAngle);
    const pts = diff <= 7 ? 4 : diff <= 16 ? 3 : diff <= 28 ? 2 : diff <= 42 ? 1 : 0;
    roundDeltas[pid] = pts;
    nextScores[pid] = (nextScores[pid] ?? 0) + pts;
    if (pts >= 3) psychicBonus += 2;
    else if (pts >= 2) psychicBonus += 1;
  }
  const clampedPsychic = Math.min(4, psychicBonus);
  roundDeltas[psychicId] = clampedPsychic;
  nextScores[psychicId] = (nextScores[psychicId] ?? 0) + clampedPsychic;

  return {
    ...state,
    phase: "reveal",
    roundDeltas,
    scores: nextScores,
    lastEvent: `Target was ${state.targetAngle}°! Scores tallied.`
  };
}

export const mindSyncModule: GameModule<
  MindSyncMasterState,
  MindSyncAction,
  MindSyncConfig,
  MindSyncPublicState
> = {
  id: "mindsync",
  minPlayers: 2,
  maxPlayers: 12,
  defaultConfig: defaultMindSyncConfig,

  init(players: Player[], config: MindSyncConfig): MindSyncMasterState {
    const playerOrder = players.filter((p) => !p.isSpectator).map((p) => p.id);
    const totalRounds = config?.rounds === 6 ? 6 : 4;
    const seedExclude = (config as { _exclude?: string[] })?._exclude ?? [];
    const spectrum = pickSpectrum(seedExclude);
    const targetAngle = 15 + cryptoRandomInt(151);

    const scores: Record<string, number> = {};
    for (const id of playerOrder) scores[id] = 0;

    return {
      phase: "clue",
      config: { rounds: totalRounds },
      playerOrder,
      roundNumber: 1,
      totalRounds,
      psychicIndex: 0,
      spectrum,
      usedSpectrums: [...seedExclude, `${spectrum.left}-${spectrum.right}`],
      targetAngle,
      clue: "",
      guesses: {},
      roundDeltas: {},
      scores,
      winnerIds: [],
      lastEvent: "Psychic is creating a clue for the hidden dial!"
    };
  },

  validateAction(state, playerId, action): string | null {
    if (!state.playerOrder.includes(playerId)) return "Spectators cannot act.";
    if (state.phase === "match_over") return "Match over.";
    const psychicId = state.playerOrder[state.psychicIndex]!;

    if (action.type === "submit_clue") {
      if (state.phase !== "clue") return "Not in clue phase.";
      if (playerId !== psychicId) return "Only the Psychic submits the clue.";
      if (!action.clue.trim()) return "Enter a clue.";
      return null;
    }

    if (action.type === "lock_dial") {
      if (state.phase !== "dial") return "Wait for the Psychic's clue.";
      if (playerId === psychicId) return "Psychic doesn't guess their own clue.";
      if (action.angle < 0 || action.angle > 180 || Number.isNaN(action.angle)) {
        return "Angle must be 0–180.";
      }
      return null;
    }

    if (action.type === "next_round") {
      return state.phase === "reveal" ? null : "Round reveal not ready.";
    }

    return "Unknown Mind Sync action.";
  },

  applyAction(state, playerId, action): MindSyncMasterState {
    if (action.type === "submit_clue") {
      const cleanClue = action.clue.trim().slice(0, 40);
      return {
        ...state,
        phase: "dial",
        clue: cleanClue,
        guesses: {},
        lastEvent: `Clue: "${cleanClue}" — Turn your dial!`
      };
    }

    if (action.type === "lock_dial") {
      const nextGuesses = { ...state.guesses, [playerId]: Math.round(action.angle) };
      const guessersNeeded = state.playerOrder.length - 1;
      const updated = { ...state, guesses: nextGuesses };
      if (Object.keys(nextGuesses).length >= guessersNeeded) {
        return revealRound(updated);
      }
      return {
        ...updated,
        lastEvent: `${Object.keys(nextGuesses).length}/${guessersNeeded} locked in their dial!`
      };
    }

    if (action.type === "next_round") {
      if (state.roundNumber >= state.totalRounds) {
        const maxPts = Math.max(...Object.values(state.scores));
        const winners = state.playerOrder.filter((id) => (state.scores[id] ?? 0) === maxPts);
        return {
          ...state,
          phase: "match_over",
          winnerIds: winners,
          lastEvent: `Mind Sync complete! Top score: ${maxPts} pts`
        };
      }
      const nextRound = state.roundNumber + 1;
      const nextPsychicIdx = (state.psychicIndex + 1) % state.playerOrder.length;
      const spectrum = pickSpectrum(state.usedSpectrums);
      return {
        ...state,
        phase: "clue",
        roundNumber: nextRound,
        psychicIndex: nextPsychicIdx,
        spectrum,
        usedSpectrums: [...state.usedSpectrums, `${spectrum.left}-${spectrum.right}`],
        targetAngle: 15 + cryptoRandomInt(151),
        clue: "",
        guesses: {},
        roundDeltas: {},
        lastEvent: `Round ${nextRound}/${state.totalRounds}: New Psychic & Spectrum!`
      };
    }

    return state;
  },

  onTimeout(state): MindSyncMasterState {
    if (state.phase === "clue") {
      return {
        ...state,
        phase: "dial",
        clue: "Right in the vibe",
        guesses: {},
        lastEvent: `Psychic auto-clued! Turn your dial!`
      };
    }
    if (state.phase === "dial") {
      return revealRound(state);
    }
    if (state.phase === "reveal") {
      return this.applyAction(state, state.playerOrder[0]!, { type: "next_round" });
    }
    return state;
  },

  sanitizeForPlayer(state, viewerId): MindSyncPublicState {
    const psychicId = state.playerOrder[state.psychicIndex]!;
    const canSeeTarget =
      viewerId === psychicId || state.phase === "reveal" || state.phase === "match_over";
    const canSeeGuesses = state.phase === "reveal" || state.phase === "match_over";
    const myGuess =
      state.guesses[viewerId] !== undefined ? { [viewerId]: state.guesses[viewerId]! } : {};

    return {
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      roundNumber: state.roundNumber,
      totalRounds: state.totalRounds,
      psychicId,
      spectrum: state.spectrum,
      targetAngle: canSeeTarget ? state.targetAngle : null,
      clue: state.clue,
      guesses: canSeeGuesses ? state.guesses : myGuess,
      lockedPlayerIds: Object.keys(state.guesses),
      roundDeltas: state.roundDeltas,
      scores: state.scores,
      winnerIds: state.winnerIds,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): MindSyncAction | null {
    const psychicId = state.playerOrder[state.psychicIndex]!;
    if (state.phase === "clue" && botId === psychicId) {
      const label =
        state.targetAngle < 55
          ? `Close to ${state.spectrum.left}`
          : state.targetAngle > 125
            ? `Very ${state.spectrum.right}`
            : "Somewhere in the middle";
      return { type: "submit_clue", clue: label };
    }
    if (state.phase === "dial" && botId !== psychicId && state.guesses[botId] === undefined) {
      const offset = cryptoRandomInt(35) - 17;
      return {
        type: "lock_dial",
        angle: Math.max(5, Math.min(175, state.targetAngle + offset))
      };
    }
    return null;
  },

  getBotDelayMs: () => 1750,
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
