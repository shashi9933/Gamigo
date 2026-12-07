import type { GameModule, Player } from "../../engine";
import type { MancalaAction, MancalaConfig, MancalaPublicState } from "./types";

export const defaultMancalaConfig: MancalaConfig = {
  stonesPerPit: 4
};

function buildPits(stones: number): number[] {
  return [
    stones, stones, stones, stones, stones, stones, 0,
    stones, stones, stones, stones, stones, stones, 0
  ];
}

export const mancalaModule: GameModule<
  MancalaPublicState,
  MancalaAction,
  MancalaConfig,
  MancalaPublicState
> = {
  id: "mancala",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: defaultMancalaConfig,

  init(players: Player[], config: MancalaConfig): MancalaPublicState {
    return {
      phase: "playing",
      config,
      playerOrder: [players[0]!.id, players[1]!.id],
      currentTurnId: players[0]!.id,
      pits: buildPits(config.stonesPerPit),
      winnerIds: [],
      lastPit: null,
      lastEvent: "Pick any non-empty pit on your side to sow stones!"
    };
  },

  validateAction(state, playerId, action): string | null {
    if (action.type !== "sow") return "Unknown Mancala action.";
    if (state.phase !== "playing") return "Match finished.";
    if (playerId !== state.currentTurnId) return "Wait for your turn.";
    const slot = playerId === state.playerOrder[0] ? 0 : 1;
    const min = slot === 0 ? 0 : 7;
    const max = slot === 0 ? 5 : 12;
    if (!Number.isInteger(action.pitIndex) || action.pitIndex < min || action.pitIndex > max) {
      return "Choose a pit on your own side.";
    }
    if ((state.pits[action.pitIndex] ?? 0) <= 0) return "That pit is empty.";
    return null;
  },

  applyAction(state, playerId, action): MancalaPublicState {
    const slot = playerId === state.playerOrder[0] ? 0 : 1;
    const ownStore = slot === 0 ? 6 : 13;
    const oppStore = slot === 0 ? 13 : 6;
    const oppId = slot === 0 ? state.playerOrder[1] : state.playerOrder[0];

    const pits = [...state.pits];
    let stones = pits[action.pitIndex]!;
    pits[action.pitIndex] = 0;
    let idx = action.pitIndex;

    while (stones > 0) {
      idx = (idx + 1) % 14;
      if (idx === oppStore) continue;
      pits[idx]! += 1;
      stones -= 1;
    }

    let event = `Sowed from pit ${(action.pitIndex % 7) + 1}`;
    const landedOnOwnSide = slot === 0 ? idx >= 0 && idx <= 5 : idx >= 7 && idx <= 12;

    // Capture rule: last stone lands in empty pit on own side across from non-empty opponent pit
    if (landedOnOwnSide && pits[idx] === 1) {
      const opposite = 12 - idx;
      if ((pits[opposite] ?? 0) > 0) {
        const captured = pits[opposite]! + 1;
        pits[opposite] = 0;
        pits[idx] = 0;
        pits[ownStore]! += captured;
        event = `Captured ${captured} stones into your Store!`;
      }
    }

    const p0Empty = pits.slice(0, 6).every((n) => n === 0);
    const p1Empty = pits.slice(7, 13).every((n) => n === 0);
    if (p0Empty || p1Empty) {
      for (let i = 0; i <= 5; i++) {
        pits[6]! += pits[i]!;
        pits[i] = 0;
      }
      for (let i = 7; i <= 12; i++) {
        pits[13]! += pits[i]!;
        pits[i] = 0;
      }
      const winnerIds =
        pits[6]! > pits[13]!
          ? [state.playerOrder[0]]
          : pits[13]! > pits[6]!
            ? [state.playerOrder[1]]
            : [...state.playerOrder];
      return {
        ...state,
        phase: "match_over",
        pits,
        winnerIds,
        lastPit: action.pitIndex,
        lastEvent: `Final Stores: ${pits[6]} – ${pits[13]}!`
      };
    }

    const bonusTurn = idx === ownStore;
    return {
      ...state,
      pits,
      currentTurnId: bonusTurn ? playerId : oppId,
      lastPit: action.pitIndex,
      lastEvent: bonusTurn ? "Landed in Store — Free Bonus Turn!" : event
    };
  },

  onTimeout(state): MancalaPublicState {
    if (state.phase !== "playing") return state;
    const m = this.getBotAction?.(state, state.currentTurnId);
    return m ? this.applyAction(state, state.currentTurnId, m) : state;
  },

  sanitizeForPlayer(state): MancalaPublicState {
    return state;
  },

  getBotAction(state, botId): MancalaAction | null {
    if (state.phase !== "playing" || state.currentTurnId !== botId) return null;
    const slot = botId === state.playerOrder[0] ? 0 : 1;
    const min = slot === 0 ? 0 : 7;
    const max = slot === 0 ? 5 : 12;
    const store = slot === 0 ? 6 : 13;
    const nonEmpty: number[] = [];
    for (let i = min; i <= max; i++) {
      if (state.pits[i]! > 0) nonEmpty.push(i);
    }
    if (nonEmpty.length === 0) return null;
    // Prefer exact landing in own store for bonus turn
    const bonus = nonEmpty.find((i) => i + state.pits[i]! === store);
    return { type: "sow", pitIndex: bonus ?? nonEmpty[nonEmpty.length - 1]! };
  },

  getBotDelayMs(): number {
    return 1750;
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
