import type { GameModule, Player } from "../../engine";
import { cryptoRandomInt, cryptoShuffle } from "../../random";
import type {
  CodenamesAction,
  CodenamesCardRole,
  CodenamesConfig,
  CodenamesMasterState,
  CodenamesPublicState,
  CodenamesTeam
} from "./types";

export const defaultCodenamesConfig: CodenamesConfig = {
  mode: "classic"
};

const CODENAMES_WORD_BANK = [
  "APPLE", "BANK", "BEACH", "BEAR", "BELL", "BERRY", "BOARD", "BOMB", "BOOT", "BRIDGE",
  "BRUSH", "BUCK", "CAMP", "CASTLE", "CAT", "CAVE", "CHAIR", "CHECK", "CHEST", "CHURCH",
  "CIRCLE", "CLIFF", "CLOCK", "CLOUD", "CLUB", "COACH", "CODE", "COLD", "COMIC", "CROWN",
  "DANCE", "DATE", "DECK", "DIAMOND", "DICE", "DOCTOR", "DOG", "DRAGON", "DREAM", "DRESS",
  "DROP", "DUCK", "EAGLE", "EARTH", "ENGINE", "EYE", "FACE", "FAIR", "FALL", "FAN",
  "FIELD", "FILM", "FIRE", "FISH", "FLAG", "FLUTE", "FLY", "FOREST", "FORK", "FRAME",
  "GAME", "GHOST", "GIANT", "GLASS", "GLOVE", "GOLD", "GRASS", "GREEN", "GROUND", "HAMMER",
  "HAND", "HAWK", "HEAD", "HEART", "HORN", "HORSE", "HOTEL", "HOUSE", "ICE", "ISLAND",
  "IVORY", "JACK", "JAM", "JET", "JEWEL", "KEY", "KING", "KITE", "KNIFE", "KNIGHT",
  "LAB", "LASER", "LEAF", "LEMON", "LIFE", "LIGHT", "LINE", "LION", "LOCK", "LOG",
  "LONDON", "LUCK", "MARS", "MASK", "MATCH", "MERCURY", "MINE", "MINT", "MODEL", "MOON",
  "MOUSE", "MUG", "NAIL", "NEEDLE", "NET", "NIGHT", "NINJA", "NOTE", "NOVEL", "NURSE",
  "OCEAN", "OIL", "OLIVE", "OPERA", "ORANGE", "ORGAN", "PALM", "PAN", "PAPER", "PARK",
  "PART", "PASS", "PEACH", "PEARL", "PEN", "PIANO", "PIE", "PILOT", "PIN", "PIPE",
  "PIRATE", "PISTOL", "PIT", "PLANE", "PLANT", "PLATE", "PLAY", "PLOT", "POINT", "POISON",
  "POLE", "POLICE", "POOL", "PORT", "POST", "POUND", "PRESS", "PRINCE", "PUMPKIN", "PUPIL",
  "QUEEN", "RABBIT", "RACKET", "RAY", "RING", "RIVER", "ROBOT", "ROCK", "ROCKET", "ROME",
  "ROOT", "ROSE", "ROUND", "ROW", "RULER", "SAIL", "SCALE", "SCHOOL", "SCREEN", "SEAL",
  "SERVER", "SHADOW", "SHARK", "SHIP", "SHOE", "SHOP", "SHOT", "SINK", "SNOW", "SOLDIER",
  "SOUND", "SPACE", "SPELL", "SPIDER", "SPIKE", "SPOT", "SPRING", "SPY", "SQUARE", "STADIUM",
  "STAFF", "STAGE", "STAMP", "STAR", "STATE", "STICK", "STOCK", "STONE", "STORM", "STRAW",
  "STREAM", "STRIKE", "STRING", "SUB", "SUIT", "SUN", "SWING", "SWITCH", "TABLE", "TAIL",
  "TANK", "TAP", "TEACHER", "TEMPLE", "THIEF", "THUMB", "TICK", "TIE", "TIME", "TOKYO",
  "TOOTH", "TORCH", "TOWER", "TRACK", "TRAIN", "TRIANGLE", "TRIP", "TRUNK", "TUBE", "UNICORN",
  "VACUUM", "VAN", "VET", "WAKE", "WALL", "WATCH", "WATER", "WAVE", "WEB", "WELL",
  "WHALE", "WHEEL", "WHIP", "WIND", "WING", "WITCH", "WIZARD", "WOLF", "WOOD", "YARD"
];

function nextTeam(t: CodenamesTeam): CodenamesTeam {
  return t === "red" ? "blue" : "red";
}

function teamMembers(state: CodenamesMasterState, team: CodenamesTeam): string[] {
  return state.playerOrder.filter((id) => state.teams[id] === team);
}

export const codenamesModule: GameModule<
  CodenamesMasterState,
  CodenamesAction,
  CodenamesConfig,
  CodenamesPublicState
> = {
  id: "codenames",
  minPlayers: 2,
  maxPlayers: 10,
  defaultConfig: defaultCodenamesConfig,

  init(players: Player[], config: CodenamesConfig): CodenamesMasterState {
    const active = players.filter((p) => !p.isSpectator);
    const shuffledPlayers = cryptoShuffle(active.map((p) => p.id));
    const teams: Record<string, CodenamesTeam> = {};
    shuffledPlayers.forEach((pid, idx) => {
      teams[pid] = idx % 2 === 0 ? "red" : "blue";
    });

    const redMembers = shuffledPlayers.filter((id) => teams[id] === "red");
    const blueMembers = shuffledPlayers.filter((id) => teams[id] === "blue");
    const spymasters: Record<CodenamesTeam, string> = {
      red: redMembers[0]!,
      blue: blueMembers[0]!
    };

    const startingTeam: CodenamesTeam = cryptoRandomInt(2) === 0 ? "red" : "blue";
    const otherTeam = nextTeam(startingTeam);

    const excludeSet = new Set(
      ((config as { _exclude?: string[] })?._exclude ?? []).map((w) => w.toUpperCase())
    );
    const freshWords = CODENAMES_WORD_BANK.filter((w) => !excludeSet.has(w));
    const sourcePool = freshWords.length >= 25 ? freshWords : CODENAMES_WORD_BANK;
    const words = cryptoShuffle(sourcePool).slice(0, 25);

    const roleDeck: CodenamesCardRole[] = cryptoShuffle([
      ...Array<CodenamesCardRole>(9).fill(startingTeam),
      ...Array<CodenamesCardRole>(8).fill(otherTeam),
      ...Array<CodenamesCardRole>(7).fill("neutral"),
      "assassin"
    ]);

    const cards = words.map((word, index) => ({
      index,
      word,
      revealed: false,
      role: roleDeck[index]!
    }));

    return {
      phase: "clue",
      config: { mode: config?.mode ?? "classic" },
      playerOrder: shuffledPlayers,
      teams,
      spymasters,
      currentTeam: startingTeam,
      cards,
      activeClue: null,
      remaining: {
        [startingTeam]: 9,
        [otherTeam]: 8
      } as Record<CodenamesTeam, number>,
      winnerTeam: null,
      winnerIds: [],
      history: [],
      lastEvent: `${startingTeam === "red" ? "Red" : "Blue"} Spymaster goes first (9 agents)!`
    };
  },

  validateAction(state, playerId, action): string | null {
    if (state.phase === "match_over") return "Match over.";
    const pTeam = state.teams[playerId];
    if (!pTeam) return "Spectators cannot act.";
    if (pTeam !== state.currentTeam) return "Wait for the other team's turn.";

    const spymasterId = state.spymasters[state.currentTeam];
    const teamSize = teamMembers(state, state.currentTeam).length;

    if (action.type === "give_clue") {
      if (state.phase !== "clue") return "Not in clue phase.";
      if (playerId !== spymasterId) return "Only your Spymaster can give a clue.";
      const word = action.word.trim().toUpperCase();
      if (!word || word.length > 20 || /\s/.test(word)) {
        return "Clue must be a single word (no spaces).";
      }
      if (state.cards.some((c) => !c.revealed && c.word === word)) {
        return "Clue cannot match an unrevealed word on the board.";
      }
      if (!Number.isInteger(action.count) || action.count < 1 || action.count > 9) {
        return "Clue count must be 1–9.";
      }
      return null;
    }

    if (action.type === "guess_card") {
      if (state.phase !== "guess") return "Wait for your Spymaster's clue.";
      if (teamSize > 1 && playerId === spymasterId) {
        return "Spymasters cannot tap agent cards!";
      }
      const card = state.cards[action.index];
      if (!card || card.revealed) return "Choose an unrevealed word card.";
      return null;
    }

    if (action.type === "end_turn") {
      if (state.phase !== "guess") return "Not guessing right now.";
      if (teamSize > 1 && playerId === spymasterId) {
        return "Teammates decide when to end guessing.";
      }
      return null;
    }

    return "Unknown Codewords action.";
  },

  applyAction(state, _playerId, action): CodenamesMasterState {
    if (action.type === "give_clue") {
      const cleanWord = action.word.trim().toUpperCase();
      return {
        ...state,
        phase: "guess",
        activeClue: {
          word: cleanWord,
          count: action.count,
          remainingGuesses: action.count + 1
        },
        history: [
          ...state.history.slice(-14),
          `${state.currentTeam.toUpperCase()} Clue: ${cleanWord} (${action.count})`
        ],
        lastEvent: `${state.currentTeam === "red" ? "Red" : "Blue"} Clue: "${cleanWord}" (${action.count})`
      };
    }

    if (action.type === "end_turn") {
      const nxt = nextTeam(state.currentTeam);
      return {
        ...state,
        phase: "clue",
        currentTeam: nxt,
        activeClue: null,
        lastEvent: `Ended guesses — ${nxt === "red" ? "Red" : "Blue"} Spymaster's turn.`
      };
    }

    if (action.type === "guess_card") {
      const card = state.cards[action.index]!;
      const nextCards = state.cards.map((c) =>
        c.index === action.index ? { ...c, revealed: true } : c
      );
      const nextRemaining = { ...state.remaining };
      if (card.role === "red" || card.role === "blue") {
        nextRemaining[card.role] = Math.max(0, (nextRemaining[card.role] ?? 0) - 1);
      }

      if (card.role === "assassin") {
        const winTeam = nextTeam(state.currentTeam);
        const winnerIds = state.playerOrder.filter((id) => state.teams[id] === winTeam);
        return {
          ...state,
          phase: "match_over",
          cards: nextCards,
          remaining: nextRemaining,
          activeClue: null,
          winnerTeam: winTeam,
          winnerIds,
          lastEvent: `💀 ${card.word} was the ASSASSIN! Team ${winTeam.toUpperCase()} wins!`
        };
      }

      if (nextRemaining.red === 0 || nextRemaining.blue === 0) {
        const winTeam: CodenamesTeam = nextRemaining.red === 0 ? "red" : "blue";
        const winnerIds = state.playerOrder.filter((id) => state.teams[id] === winTeam);
        return {
          ...state,
          phase: "match_over",
          cards: nextCards,
          remaining: nextRemaining,
          activeClue: null,
          winnerTeam: winTeam,
          winnerIds,
          lastEvent: `🎉 All ${winTeam.toUpperCase()} agents found — Team ${winTeam.toUpperCase()} wins!`
        };
      }

      if (card.role !== state.currentTeam) {
        const nxt = nextTeam(state.currentTeam);
        return {
          ...state,
          phase: "clue",
          cards: nextCards,
          remaining: nextRemaining,
          currentTeam: nxt,
          activeClue: null,
          lastEvent: `${card.word} was ${card.role.toUpperCase()}! Turn passes to ${nxt.toUpperCase()}.`
        };
      }

      // Correct team agent uncovered
      const left = Math.max(0, (state.activeClue?.remainingGuesses ?? 1) - 1);
      if (left === 0) {
        const nxt = nextTeam(state.currentTeam);
        return {
          ...state,
          phase: "clue",
          cards: nextCards,
          remaining: nextRemaining,
          currentTeam: nxt,
          activeClue: null,
          lastEvent: `Found ${card.word}! Guesses finished — ${nxt.toUpperCase()}'s turn.`
        };
      }

      return {
        ...state,
        cards: nextCards,
        remaining: nextRemaining,
        activeClue: state.activeClue
          ? { ...state.activeClue, remainingGuesses: left }
          : null,
        lastEvent: `✅ ${card.word} is a ${state.currentTeam.toUpperCase()} Agent! (${left} guesses left)`
      };
    }

    return state;
  },

  onTimeout(state): CodenamesMasterState {
    if (state.phase === "match_over") return state;
    const nxt = nextTeam(state.currentTeam);
    return {
      ...state,
      phase: "clue",
      currentTeam: nxt,
      activeClue: null,
      lastEvent: `Turn timed out — ${nxt.toUpperCase()} Spymaster's turn.`
    };
  },

  sanitizeForPlayer(state, viewerId): CodenamesPublicState {
    const isSpymaster =
      state.spymasters.red === viewerId || state.spymasters.blue === viewerId;
    const canSeeRoles = isSpymaster || state.phase === "match_over";

    return {
      phase: state.phase,
      config: state.config,
      playerOrder: state.playerOrder,
      teams: state.teams,
      spymasters: state.spymasters,
      currentTeam: state.currentTeam,
      isSpymaster,
      cards: state.cards.map((c) => ({
        index: c.index,
        word: c.word,
        revealed: c.revealed,
        role: c.revealed || canSeeRoles ? c.role : "hidden"
      })),
      activeClue: state.activeClue,
      remaining: state.remaining,
      winnerTeam: state.winnerTeam,
      winnerIds: state.winnerIds,
      history: state.history,
      lastEvent: state.lastEvent
    };
  },

  getBotAction(state, botId): CodenamesAction | null {
    if (state.phase === "match_over") return null;
    if (state.teams[botId] !== state.currentTeam) return null;
    const spymasterId = state.spymasters[state.currentTeam];
    const teamSize = teamMembers(state, state.currentTeam).length;

    if (state.phase === "clue" && botId === spymasterId) {
      const targetCards = state.cards.filter(
        (c) => !c.revealed && c.role === state.currentTeam
      );
      const count = Math.min(2, Math.max(1, targetCards.length));
      const hints = ["SIGNAL", "SHADOW", "CLASSIC", "PRIME", "SPARK", "QUEST"];
      const validHint =
        hints.find((h) => !state.cards.some((c) => !c.revealed && c.word === h)) ??
        "AGENT";
      return { type: "give_clue", word: validHint, count };
    }

    if (state.phase === "guess" && (teamSize === 1 || botId !== spymasterId)) {
      const safe = state.cards.filter((c) => !c.revealed && c.role === state.currentTeam);
      const nonAssassin = state.cards.filter((c) => !c.revealed && c.role !== "assassin");
      const pool = safe.length > 0 && cryptoRandomInt(10) < 7 ? safe : nonAssassin;
      if (pool.length === 0) return { type: "end_turn" };
      return {
        type: "guess_card",
        index: pool[cryptoRandomInt(pool.length)]!.index
      };
    }

    return null;
  },

  getBotDelayMs: () => 1800,
  isMatchOver: (state) => state.phase === "match_over",
  getMatchWinners: (state) => state.winnerIds
};
