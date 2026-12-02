import { useEffect, useLayoutEffect, useRef, useState } from "react";

interface UseSmoothTurnHandoffOptions {
  currentTurnId: string | undefined;
  rollSeq: number;
  moveSeq: number;
  /** True when a moveSeq increment produced zero movement steps (e.g. Snakes exact-roll overshoot). */
  hasNoStepMove?: boolean;
  isPlaying: boolean;
  /** Total time to keep the die/active highlight on the previous player (spin + ~1s settle). */
  holdMs?: number;
}

/**
 * Holds the visually active turn on the rolling player through the dice spin plus a ~1s
 * readable pause whenever a roll forfeits or has no legal moves, preventing jarring turn jumps.
 */
export function useSmoothTurnHandoff({
  currentTurnId,
  rollSeq,
  moveSeq,
  hasNoStepMove = false,
  isPlaying,
  holdMs = 1940
}: UseSmoothTurnHandoffOptions) {
  const [heldTurnId, setHeldTurnId] = useState<string | null>(null);
  const prevTurnIdRef = useRef<string | undefined>(currentTurnId);
  const prevRollSeqRef = useRef<number>(rollSeq);
  const prevMoveSeqRef = useRef<number>(moveSeq);
  const timerRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    const prevTurnId = prevTurnIdRef.current;
    const rollIncremented = rollSeq > prevRollSeqRef.current;
    const moveIncremented = moveSeq > prevMoveSeqRef.current;
    const turnChanged = Boolean(prevTurnId && currentTurnId && prevTurnId !== currentTurnId);

    prevTurnIdRef.current = currentTurnId;
    prevRollSeqRef.current = rollSeq;
    prevMoveSeqRef.current = moveSeq;

    if (!isPlaying) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setHeldTurnId(null);
      return;
    }

    if (rollIncremented && turnChanged && (!moveIncremented || hasNoStepMove)) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      setHeldTurnId(prevTurnId!);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setHeldTurnId(null);
      }, holdMs);
      return;
    }

    if ((rollIncremented || moveIncremented) && timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
      setHeldTurnId(null);
    }
  }, [rollSeq, moveSeq, hasNoStepMove, currentTurnId, isPlaying, holdMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return {
    visualTurnId: heldTurnId ?? currentTurnId,
    handoffPending: heldTurnId !== null
  };
}
