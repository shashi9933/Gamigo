import { useEffect, useRef, useState } from "react";
import type { GameId } from "@shared/engine";
import type { RoomSnapshot } from "@shared/protocol";
import { extractActiveTurnId } from "../utils/gameAudioCue";
import { playSound } from "../utils/sound";

export interface TransitionBannerState {
  id: number;
  label: string;
  accent: "gold" | "cyan" | "emerald" | "violet";
  isMyTurn: boolean;
}

const SIMULTANEOUS_NO_LOCK_GAMES = new Set<GameId>([
  "scribble",
  "gartic",
  "wordle",
  "crossword",
  "group4",
  "mindsync",
  "pocket-tanks",
  "tank-ultra",
  "divyastra",
  "callbreak",
  "ludo",
  "snakes"
]);

function formatPhaseLabel(phase: string): string {
  switch (phase) {
    case "choosing_word":
      return "✏️ Choosing Secret Word";
    case "drawing":
      return "🎨 Drawing Phase";
    case "guessing":
      return "🔎 Guessing Phase";
    case "betting":
      return "🪙 Place Your Bets";
    case "playing":
      return "⚡ Action Phase";
    case "bid":
      return "📣 Bidding Phase";
    case "play":
      return "🃏 Card Play";
    case "night":
      return "🌙 Night Falls";
    case "morning":
      return "☀️ Morning Report";
    case "day_discussion":
      return "💬 Town Discussion";
    case "day_voting":
    case "voting":
    case "accusation_vote":
      return "🗳️ Voting Time";
    case "clues":
      return "🕵️ Clue Round";
    case "role_reveal":
      return "🎭 Secret Roles";
    case "reveal":
      return "📖 Album Reveal";
    case "round_over":
      return "🏁 Round Complete";
    case "hand_over":
      return "🃏 Hand Complete";
    case "setup":
      return "⚓ Deploy Your Fleet";
    case "answering":
      return "⚡ Quick Answers";
    case "review":
      return "📝 Answer Review";
    default:
      return `✨ ${phase.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`;
  }
}

/**
 * Provides a consistent ~2.0s smooth visual handoff + anti-snap breathing room
 * between turns and game phase transitions across all 35 games.
 */
export function useGlobalTurnTransition(snapshot: RoomSnapshot | null): {
  banner: TransitionBannerState | null;
  transitionLocked: boolean;
  stageKey: string;
} {
  const [banner, setBanner] = useState<TransitionBannerState | null>(null);
  const [transitionLocked, setTransitionLocked] = useState(false);

  const prevRoomRef = useRef<string | null>(null);
  const prevRoomPhaseRef = useRef<RoomSnapshot["phase"] | null>(null);
  const prevGameRef = useRef<GameId | null>(null);
  const prevGamePhaseRef = useRef<string | null>(null);
  const prevTurnIdRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const lockTimerRef = useRef<number | null>(null);
  const seqRef = useRef(0);

  const game = snapshot?.gameState?.game ?? null;
  const rawState = snapshot?.gameState?.state as unknown as
    | { phase?: string }
    | undefined;
  const gamePhase = rawState?.phase ?? null;
  const activeTurnId = extractActiveTurnId(snapshot);

  const stageKey = `${snapshot?.roomCode ?? "none"}_${snapshot?.phase ?? "idle"}_${game ?? "none"}_${gamePhase ?? "none"}`;

  useEffect(() => {
    const clearTimers = () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
    };

    if (!snapshot || snapshot.phase === "lobby") {
      clearTimers();
      setBanner(null);
      setTransitionLocked(false);
      prevRoomRef.current = snapshot?.roomCode ?? null;
      prevRoomPhaseRef.current = snapshot?.phase ?? null;
      prevGameRef.current = game;
      prevGamePhaseRef.current = gamePhase;
      prevTurnIdRef.current = activeTurnId;
      return;
    }

    const sameRoom = prevRoomRef.current === snapshot.roomCode;
    const prevRoomPhase = prevRoomPhaseRef.current;
    const prevGame = prevGameRef.current;
    const prevGamePhase = prevGamePhaseRef.current;
    const prevTurnId = prevTurnIdRef.current;

    prevRoomRef.current = snapshot.roomCode;
    prevRoomPhaseRef.current = snapshot.phase;
    prevGameRef.current = game;
    prevGamePhaseRef.current = gamePhase;
    prevTurnIdRef.current = activeTurnId;

    if (!sameRoom) return;

    const showBanner = (
      label: string,
      accent: TransitionBannerState["accent"],
      isMyTurn: boolean,
      lockBoard: boolean
    ) => {
      clearTimers();
      seqRef.current += 1;
      setBanner({ id: seqRef.current, label, accent, isMyTurn });
      if (lockBoard) {
        setTransitionLocked(true);
        lockTimerRef.current = window.setTimeout(() => {
          lockTimerRef.current = null;
          setTransitionLocked(false);
          if (isMyTurn) {
            playSound("turn");
          }
        }, 1750);
      } else {
        setTransitionLocked(false);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        bannerTimerRef.current = null;
        setBanner(null);
      }, 2000);
    };

    // 1. Match freshly started from Lobby -> Playing
    if (prevRoomPhase === "lobby" && snapshot.phase === "playing") {
      showBanner("🚀 Match Started!", "emerald", false, !SIMULTANEOUS_NO_LOCK_GAMES.has(game!));
      return;
    }

    if (snapshot.phase !== "playing" || !game || game !== prevGame) return;

    const exemptLock = SIMULTANEOUS_NO_LOCK_GAMES.has(game);

    // 2. Game sub-phase transitioned (e.g. choosing_word -> drawing, betting -> playing)
    if (
      prevGamePhase &&
      gamePhase &&
      prevGamePhase !== gamePhase &&
      gamePhase !== "match_over" &&
      game !== "tank-ultra" &&
      game !== "pocket-tanks" &&
      game !== "divyastra"
    ) {
      const label = formatPhaseLabel(gamePhase);
      const isTurnMine = activeTurnId === snapshot.viewerId;
      showBanner(
        label,
        "violet",
        isTurnMine,
        !exemptLock && gamePhase !== "round_over" && gamePhase !== "hand_over"
      );
      return;
    }

    // 3. Turn handoff between two players
    if (
      prevTurnId &&
      activeTurnId &&
      prevTurnId !== activeTurnId &&
      !exemptLock
    ) {
      if (activeTurnId === snapshot.viewerId) {
        showBanner("✨ Your Turn!", "gold", true, true);
      } else {
        const nextPlayer = snapshot.players.find((p) => p.id === activeTurnId);
        const who = nextPlayer?.name ?? "Opponent";
        showBanner(
          nextPlayer?.isBot ? `🤖 ${who} thinking...` : `⏳ ${who}'s Turn`,
          "cyan",
          false,
          false
        );
      }
    }
  }, [snapshot, game, gamePhase, activeTurnId]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    };
  }, []);

  return { banner, transitionLocked, stageKey };
}
