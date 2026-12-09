import {
  computeDeductionBadges,
  type DeductionMvpBadge
} from "@shared/games/deductionHighlights";
import type { RoomSnapshot } from "@shared/protocol";
import type { RecordMatchInput } from "./careerStats";

/**
 * Extracts normalized match telemetry across all 8 Gamito engines once a room
 * finishes (`snapshot.phase === "finished"`). Returns null if the match isn't
 * over or if the viewer was only spectating.
 */
export function extractMatchTelemetry(snapshot: RoomSnapshot): RecordMatchInput | null {
  if (snapshot.phase !== "finished" || !snapshot.gameState) return null;

  const me = snapshot.players.find((p) => p.id === snapshot.viewerId);
  if (!me || me.isSpectator) return null;

  const seated = snapshot.players.filter((p) => !p.isSpectator);
  const opponents = seated.filter((p) => p.id !== me.id).map((p) => p.name);
  const totalGamesSignature = seated.reduce((acc, p) => acc + p.gamesPlayed, 0);
  const matchKey = `${snapshot.roomCode}_${snapshot.selectedGame}_${totalGamesSignature}`;

  const gs = snapshot.gameState;
  let won = false;
  let gameScore = 0;
  let highlight: string | undefined;
  let bestWord: string | undefined;
  let bestWordScore: number | undefined;
  let solveGuesses: number | undefined;
  let biggestPot: number | undefined;
  let wordsSolved: number | undefined;
  let winnerIds: string[] = [];
  let mvpBadge: DeductionMvpBadge | undefined;
  let xpEarned: number | undefined;

  switch (gs.game) {
    case "uno": {
      const s = gs.state;
      winnerIds = s.matchWinnerId ? [s.matchWinnerId] : s.roundWinnerId ? [s.roundWinnerId] : [];
      won = winnerIds.includes(me.id);
      gameScore = s.scores[me.id] ?? 0;
      highlight = `Round ${s.roundNumber}${gameScore > 0 ? ` · ${gameScore} card pts` : ""}`;
      break;
    }
    case "poker": {
      const s = gs.state;
      winnerIds =
        s.matchWinnerIds.length > 0
          ? s.matchWinnerIds
          : s.showdownWinners.flatMap((w) => w.playerIds);
      won = winnerIds.includes(me.id);
      const mySeat = s.players[me.id];
      const stack = mySeat?.stack ?? 0;
      gameScore = Math.max(0, stack);
      const profit = stack - (s.config.startingStack ?? 1000);
      biggestPot = Math.max(stack, s.potTotal ?? 0);
      highlight = `${profit >= 0 ? `+${profit}` : profit} chips · Hand #${s.handNumber}`;
      break;
    }
    case "ludo": {
      const s = gs.state;
      winnerIds = s.matchWinnerId ? [s.matchWinnerId] : s.roundWinnerId ? [s.roundWinnerId] : [];
      won = winnerIds.includes(me.id);
      const lp = s.players[me.id];
      const finished = lp?.finishedCount ?? 0;
      gameScore = (lp?.roundWins ?? 0) * 100 + finished * 25;
      highlight = `${finished}/${s.config.tokensPerPlayer} gotis home`;
      break;
    }
    case "snakes": {
      const s = gs.state;
      winnerIds = s.matchWinnerId ? [s.matchWinnerId] : s.roundWinnerId ? [s.roundWinnerId] : [];
      won = winnerIds.includes(me.id);
      const sp = s.players[me.id];
      gameScore = sp?.position ?? 0;
      highlight = `Tile ${sp?.position ?? 0}/${s.config.boardSize} · ${sp?.laddersClimbed ?? 0} ladders`;
      break;
    }
    case "wordle": {
      const s = gs.state;
      winnerIds = s.matchWinnerIds.length > 0 ? s.matchWinnerIds : s.roundWinnerIds;
      won = winnerIds.includes(me.id);
      const wp = s.players[me.id];
      const guesses = wp?.guessesUsed || s.sharedGuesses.length || 0;
      if (wp?.solved && guesses > 0) solveGuesses = guesses;
      gameScore = wp?.solved ? Math.max(20, (s.config.maxGuesses - guesses + 1) * 30) : (wp?.hp ?? 0);
      highlight = wp?.solved
        ? `Solved in ${guesses}/${s.config.maxGuesses}`
        : `Round ${s.roundNumber}/${s.config.bestOf}`;
      break;
    }
    case "scribble": {
      const s = gs.state;
      winnerIds = s.matchWinnerIds;
      won = winnerIds.includes(me.id);
      gameScore = s.scores[me.id] ?? 0;
      highlight = `${gameScore} pts · ${s.config.rounds} rounds`;
      break;
    }
    case "crossword": {
      const s = gs.state;
      winnerIds = s.matchWinnerIds.length > 0 ? s.matchWinnerIds : s.roundWinnerIds;
      won = winnerIds.includes(me.id);
      const cp = s.players[me.id];
      gameScore = cp?.score ?? 0;
      wordsSolved = cp?.cluesSolved ?? 0;
      highlight = `${cp?.cluesSolved ?? 0} clues solved · ${cp?.progressPct ?? 0}%`;
      break;
    }
    case "crossplay": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const cpp = s.players[me.id];
      gameScore = cpp?.score ?? 0;
      wordsSolved = cpp?.wordsPlayed ?? 0;
      if (cpp?.bestWord) {
        bestWord = cpp.bestWord;
        bestWordScore = cpp.bestWordScore;
      }
      highlight = cpp?.bestWord
        ? `${cpp.wordsPlayed} words · Best: ${cpp.bestWord} (${cpp.bestWordScore})`
        : `${cpp?.wordsPlayed ?? 0} words placed`;
      break;
    }
    case "imposter": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      gameScore = s.scores[me.id] ?? 0;
      mvpBadge = computeDeductionBadges({ game: "imposter", state: s })[me.id];
      xpEarned = won ? 75 : 35;
      const roleTag = s.knownImposterIds.includes(me.id) ? "Imposter" : "Crew";
      highlight = `${mvpBadge ? `${mvpBadge.emoji} ${mvpBadge.title} · ` : ""}${roleTag} · ${s.clues.length} clues`;
      break;
    }
    case "spyfall": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      gameScore = s.scores[me.id] ?? 0;
      mvpBadge = computeDeductionBadges({ game: "spyfall", state: s })[me.id];
      xpEarned = won ? 75 : 35;
      const roleTag = s.knownSpyIds.includes(me.id) ? "Spy" : "Agent";
      highlight = `${mvpBadge ? `${mvpBadge.emoji} ${mvpBadge.title} · ` : ""}${roleTag}${s.secretLocationName ? ` · ${s.secretLocationName}` : ""}`;
      break;
    }
    case "werewolf": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      gameScore = s.scores[me.id] ?? 0;
      mvpBadge = computeDeductionBadges({ game: "werewolf", state: s })[me.id];
      xpEarned = won ? 80 : 35;
      highlight = `${mvpBadge ? `${mvpBadge.emoji} ${mvpBadge.title} · ` : ""}${s.config.variant === "one_night" ? "One Night" : `Cycle ${s.roundNumber}`}`;
      break;
    }
    case "mafia": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      gameScore = s.scores[me.id] ?? 0;
      mvpBadge = computeDeductionBadges({ game: "mafia", state: s })[me.id];
      xpEarned = won ? 80 : 35;
      highlight = `${mvpBadge ? `${mvpBadge.emoji} ${mvpBadge.title} · ` : ""}Round ${s.roundNumber} · ${s.history.length} events`;
      break;
    }
    case "connect4": {
      const s = gs.state;
      winnerIds = s.matchWinnerId ? [s.matchWinnerId] : s.roundWinnerId ? [s.roundWinnerId] : [];
      won = winnerIds.includes(me.id);
      gameScore = (s.scores[me.id] ?? 0) * 50;
      highlight = `${s.scores[me.id] ?? 0} round wins (BO${s.config.bestOf})`;
      break;
    }
    case "tictactoe": {
      const s = gs.state;
      winnerIds = s.matchWinnerId ? [s.matchWinnerId] : s.roundWinnerId ? [s.roundWinnerId] : [];
      won = winnerIds.includes(me.id);
      gameScore = (s.scores[me.id] ?? 0) * 45;
      highlight = `${s.config.mode === "ultimate" ? "Ultimate" : "Classic"} · ${s.scores[me.id] ?? 0} wins`;
      break;
    }
    case "dots": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const boxes = s.scores[me.id] ?? 0;
      gameScore = boxes * 15;
      highlight = `${boxes} boxes captured (${s.config.gridSize}×${s.config.gridSize})`;
      break;
    }
    case "rps": {
      const s = gs.state;
      winnerIds = s.matchWinnerIds;
      won = winnerIds.includes(me.id);
      gameScore = (s.scores[me.id] ?? 0) * 40;
      highlight = `${s.scores[me.id] ?? 0}/${s.config.targetWins} throws won`;
      break;
    }
    case "bluff": {
      const s = gs.state;
      winnerIds = s.winnerId ? [s.winnerId] : [];
      won = winnerIds.includes(me.id);
      gameScore = won ? 120 : Math.max(10, 60 - (s.handCounts[me.id] ?? 0) * 4);
      highlight = won ? "Emptied hand cleanly!" : `${s.handCounts[me.id] ?? 0} cards left`;
      break;
    }
    case "teenpatti": {
      const s = gs.state;
      winnerIds = s.matchWinnerIds.length > 0 ? s.matchWinnerIds : s.winnerIds;
      won = winnerIds.includes(me.id);
      const stack = s.players[me.id]?.stack ?? 0;
      gameScore = stack;
      biggestPot = Math.max(stack, s.pot ?? 0);
      highlight = `$${stack.toLocaleString()} stack · Hand #${s.handNumber}`;
      break;
    }
    case "blackjack": {
      const s = gs.state;
      winnerIds = s.matchWinnerIds;
      won = winnerIds.includes(me.id);
      const bank = s.players[me.id]?.bankroll ?? 0;
      gameScore = bank;
      biggestPot = bank;
      highlight = `$${bank.toLocaleString()} final bankroll`;
      break;
    }
    case "chess": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      gameScore = won ? 140 : s.winnerIds.length === 0 ? 70 : 25;
      highlight = `${s.pgnMoves.length} half-moves · ${s.resultReason ?? "Complete"}`;
      break;
    }
    case "checkers": {
      const s = gs.state;
      winnerIds = s.winnerId ? [s.winnerId] : [];
      won = winnerIds.includes(me.id);
      const cap = s.captures[me.id] ?? 0;
      gameScore = (won ? 100 : 25) + cap * 12;
      highlight = `${cap} pieces captured`;
      break;
    }
    case "othello": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const myDiscs = s.playerOrder[0] === me.id ? s.counts.p1 : s.counts.p2;
      gameScore = myDiscs * 4;
      highlight = `${myDiscs} discs controlled`;
      break;
    }
    case "battleship": {
      const s = gs.state;
      winnerIds = s.winnerId ? [s.winnerId] : [];
      won = winnerIds.includes(me.id);
      const sunk = s.opponentSunkShips.length;
      gameScore = (won ? 120 : 30) + sunk * 25;
      highlight = `${sunk} enemy ships sunk`;
      break;
    }
    case "mancala": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const store = s.playerOrder[0] === me.id ? (s.pits[6] ?? 0) : (s.pits[13] ?? 0);
      gameScore = store * 5;
      highlight = `${store} stones in store`;
      break;
    }
    case "carrom": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const pts = s.scores[me.id] ?? 0;
      gameScore = pts * 25;
      highlight = `${pts} pts scored`;
      break;
    }
    case "dominoes": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const pts = s.scores[me.id] ?? 0;
      gameScore = (won ? 100 : 25) + pts;
      highlight = `${pts} domino pts`;
      break;
    }
    case "codenames": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      gameScore = won ? 140 : 40;
      highlight = s.winnerTeam ? `${s.winnerTeam.toUpperCase()} Spy Squad` : "Completed";
      break;
    }
    case "gartic": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const pts = s.scores[me.id] ?? 0;
      gameScore = pts * 20;
      highlight = `${pts} chain pts`;
      break;
    }
    case "mindsync": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const pts = s.scores[me.id] ?? 0;
      gameScore = pts * 15;
      highlight = `${pts} sync pts`;
      break;
    }
    case "coup": {
      const s = gs.state;
      winnerIds = s.winnerId ? [s.winnerId] : [];
      won = winnerIds.includes(me.id);
      const coins = s.coins[me.id] ?? 0;
      gameScore = (won ? 120 : 30) + coins * 5;
      highlight = `${coins} court coins`;
      break;
    }
    case "callbreak": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const pts = s.scores[me.id] ?? 0;
      gameScore = Math.max(0, Math.round(pts * 20));
      highlight = `${pts} Callbreak pts`;
      break;
    }
    case "rummy": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const pts = s.scores[me.id] ?? 0;
      gameScore = (won ? 120 : 30) + pts;
      highlight = `${pts} rummy pts`;
      break;
    }
    case "categories": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const pts = s.scores[me.id] ?? 0;
      gameScore = pts;
      highlight = `${pts} pts across ${s.maxRounds} letters`;
      break;
    }
    case "group4": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const prog = s.leaderboard.find((e) => e.playerId === me.id);
      gameScore = prog?.score ?? 0;
      highlight = `${prog?.solvedCount ?? 0}/4 groups solved`;
      break;
    }
    case "pocket-tanks":
    case "tank-ultra":
    case "divyastra": {
      const s = gs.state;
      winnerIds = s.winnerIds;
      won = winnerIds.includes(me.id);
      const pts = s.scores[me.id] ?? 0;
      const hits = s.hitsLanded[me.id] ?? 0;
      const shots = s.shotsTaken[me.id] ?? 0;
      const acc = shots > 0 ? Math.round((hits / shots) * 100) : 0;
      const feats = s.featsByPlayer[me.id] ?? [];
      gameScore = pts;
      xpEarned = (won ? 90 : 35) + feats.length * 20;
      highlight = `${pts} dmg (${acc}% acc)${feats.length > 0 ? ` · ${feats[0]}` : ""}`;
      break;
    }
  }

  const winnerNames = winnerIds
    .map((id) => seated.find((p) => p.id === id)?.name)
    .filter((n): n is string => Boolean(n));

  // Career points: +100 for match win (+ scaled game performance bonus up to +50), +25 base for playing
  const scoreBonus = Math.min(50, Math.floor(Math.max(0, gameScore) / 10));
  const pointsEarned = (won ? 100 : 25) + scoreBonus;
  const baseCoinsEarned = won ? 75 : 20;

  return {
    matchKey,
    roomCode: snapshot.roomCode,
    game: snapshot.selectedGame,
    won,
    gameScore,
    pointsEarned,
    baseCoinsEarned,
    ...(xpEarned ? { xpEarned } : {}),
    ...(mvpBadge ? { mvpBadge } : {}),
    playersCount: seated.length,
    opponentNames: opponents,
    winnerNames,
    highlight,
    bestWord,
    bestWordScore,
    solveGuesses,
    biggestPot,
    wordsSolved
  };
}
