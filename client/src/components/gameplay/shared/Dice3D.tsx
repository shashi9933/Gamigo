import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

export type DiceLifecyclePhase = "waiting" | "rolling" | "landed" | "rolled-six";

interface Dice3DProps {
  value: number | null;
  rollSeq?: number;
  turnKey?: string;
  canRoll: boolean;
  isBusy?: boolean;
  playerColor?: string;
  statusSubtext?: string;
  rollingLabel?: string;
  onRoll: () => void;
}

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

const FACE_ORIENTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 0, y: 180 }
};

export function useDiceLifecycle({
  value,
  rollSeq = 0,
  turnKey,
  canRoll,
  isBusy = false,
  onRoll
}: {
  value: number | null;
  rollSeq?: number;
  turnKey?: string;
  canRoll: boolean;
  isBusy?: boolean;
  onRoll: () => void;
}) {
  const [lifecycle, setLifecycle] = useState<DiceLifecyclePhase>(
    canRoll ? "waiting" : "landed"
  );
  const [displayFace, setDisplayFace] = useState<number>(value ?? 1);
  const [spinCount, setSpinCount] = useState<number>(0);
  const [optimisticPending, setOptimisticPending] = useState(false);

  const prevSeqRef = useRef<number>(rollSeq);
  const rollStartRef = useRef<number>(0);
  const settleTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const latestValueRef = useRef<number | null>(value);
  latestValueRef.current = value;

  const stopTimers = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const settleWithValue = useCallback(
    (finalNum: number) => {
      stopTimers();
      setOptimisticPending(false);
      setDisplayFace(finalNum);
      setLifecycle(finalNum === 6 ? "rolled-six" : "landed");
    },
    [stopTimers]
  );

  // Smooth optimistic trigger on tap/click: immediately begins weighted 3D spin
  const triggerRoll = useCallback(() => {
    if (!canRoll || isBusy || optimisticPending) return;
    stopTimers();
    setOptimisticPending(true);
    rollStartRef.current = performance.now();
    setLifecycle("rolling");
    setSpinCount((s) => s + 1);

    fallbackTimerRef.current = window.setTimeout(() => {
      stopTimers();
      setOptimisticPending(false);
      setDisplayFace(latestValueRef.current ?? 1);
      setLifecycle("waiting");
    }, 3200);

    onRoll();
  }, [canRoll, isBusy, optimisticPending, onRoll, stopTimers]);

  // Server confirmed rollSeq change: allow full ~940ms smooth 3D cube spin onto true face
  useEffect(() => {
    if (rollSeq === 0) {
      prevSeqRef.current = 0;
      stopTimers();
      setOptimisticPending(false);
      setLifecycle("waiting");
      return;
    }
    if (rollSeq === prevSeqRef.current) return;
    prevSeqRef.current = rollSeq;

    const finalNum = value ?? 1;
    setDisplayFace(finalNum);

    if (!optimisticPending) {
      rollStartRef.current = performance.now();
      setLifecycle("rolling");
      setSpinCount((s) => s + 1);
    }

    const elapsed = performance.now() - rollStartRef.current;
    const remaining = Math.max(0, 940 - elapsed);

    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      settleWithValue(finalNum);
    }, remaining);
  }, [rollSeq, value, optimisticPending, settleWithValue]);

  // Turn handoff into clean waiting state for both viewer and opponents
  const prevTurnKeyRef = useRef<string | undefined>(turnKey);
  useEffect(() => {
    const turnChanged =
      turnKey !== undefined && turnKey !== prevTurnKeyRef.current;
    prevTurnKeyRef.current = turnKey;
    if ((turnChanged || value === null) && !isBusy && !optimisticPending) {
      if (value === null) setDisplayFace(1);
      setLifecycle("waiting");
    }
  }, [turnKey, value, isBusy, optimisticPending]);

  useEffect(() => () => stopTimers(), [stopTimers]);

  return {
    lifecycle,
    displayFace,
    spinCount,
    isRolling: lifecycle === "rolling" || optimisticPending,
    triggerRoll
  };
}

interface MiniDie3DProps {
  value: number | null;
  tintHex?: string;
  playerColor?: string;
  size?: "sm" | "md" | "lg";
  lifecycle?: DiceLifecyclePhase;
  spinCount?: number;
  tumbling?: boolean;
  glow?: boolean;
}

function DieFaceGrid({
  face,
  isIvory,
  pipSize,
  faceTransform
}: {
  face: number;
  isIvory: boolean;
  pipSize: string;
  faceTransform: string;
}) {
  const activePips = PIPS[face] ?? PIPS[1]!;
  return (
    <div
      style={{
        transform: faceTransform,
        backfaceVisibility: "hidden",
        background: isIvory
          ? "linear-gradient(145deg, #FFFFFF 0%, #EEF1F8 62%, #D4DBE9 100%)"
          : "linear-gradient(145deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.18) 100%)",
        boxShadow: isIvory
          ? "inset 0 1.5px 2px rgba(255,255,255,0.95), inset 0 -1.5px 2px rgba(148,163,184,0.45)"
          : "inset 0 1px 2px rgba(255,255,255,0.45)"
      }}
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 place-items-center rounded-[inherit] border border-white/80 p-[15%]"
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full ${pipSize} ${
            activePips.includes(idx)
              ? isIvory
                ? face === 6 || face === 1
                  ? "bg-[#FF304D] shadow-[inset_0_1px_1px_rgba(0,0,0,0.45)]"
                  : "bg-[#1A0D33] shadow-[inset_0_1px_1px_rgba(0,0,0,0.45)]"
                : "bg-white shadow-[0_0_2px_rgba(0,0,0,0.4)]"
              : "bg-transparent"
          }`}
        />
      ))}
    </div>
  );
}

/**
 * True CSS 3D preserve-3d 6-face Cube Die with smooth multi-axis rolling physics
 * and per-face orientation settle (never flickers or freezes on a stale 6).
 */
export function MiniDie3D({
  value,
  tintHex,
  playerColor = "#FFD43B",
  size = "sm",
  lifecycle,
  spinCount = 0,
  tumbling = false,
  glow = false
}: MiniDie3DProps) {
  const face = Math.min(6, Math.max(1, value ?? 1));
  const isIvory = !tintHex;

  const halfPx = size === "lg" ? 22 : size === "md" ? 20 : 14;
  const boxSize =
    size === "lg"
      ? "h-11 w-11 rounded-[12px]"
      : size === "md"
        ? "h-10 w-10 rounded-[11px]"
        : "h-7 w-7 rounded-[8px]";

  const pipSize =
    size === "lg" ? "h-2 w-2" : size === "md" ? "h-1.5 w-1.5" : "h-1 w-1";

  const animClass =
    lifecycle === "rolling" || tumbling
      ? "gm-dice-rolling"
      : lifecycle === "waiting"
        ? "gm-dice-waiting"
        : lifecycle === "rolled-six"
          ? "gm-dice-rolled-six"
          : lifecycle === "landed"
            ? "gm-dice-landed"
            : "";

  const target = FACE_ORIENTATIONS[face] ?? FACE_ORIENTATIONS[1]!;
  const rotX = target.x + spinCount * 720;
  const rotY = target.y + spinCount * 720;

  return (
    <div
      style={
        {
          perspective: "340px",
          "--player-color": playerColor
        } as React.CSSProperties
      }
      className={`relative inline-flex items-center justify-center ${boxSize} ${animClass}`}
    >
      <div
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
          transition:
            spinCount > 0
              ? "transform 920ms cubic-bezier(0.18, 0.88, 0.28, 1.03)"
              : "transform 280ms ease-out",
          willChange: "transform",
          boxShadow: glow
            ? `0 0 18px ${playerColor}AA, 0 8px 16px rgba(0,0,0,0.45)`
            : "0 6px 12px rgba(0,0,0,0.42)"
        }}
        className={`relative h-full w-full rounded-[inherit] ${
          !isIvory ? "ring-1 ring-white/50" : ""
        }`}
      >
        <DieFaceGrid face={1} isIvory={isIvory} pipSize={pipSize} faceTransform={`rotateY(0deg) translateZ(${halfPx}px)`} />
        <DieFaceGrid face={6} isIvory={isIvory} pipSize={pipSize} faceTransform={`rotateY(180deg) translateZ(${halfPx}px)`} />
        <DieFaceGrid face={3} isIvory={isIvory} pipSize={pipSize} faceTransform={`rotateY(90deg) translateZ(${halfPx}px)`} />
        <DieFaceGrid face={4} isIvory={isIvory} pipSize={pipSize} faceTransform={`rotateY(-90deg) translateZ(${halfPx}px)`} />
        <DieFaceGrid face={2} isIvory={isIvory} pipSize={pipSize} faceTransform={`rotateX(90deg) translateZ(${halfPx}px)`} />
        <DieFaceGrid face={5} isIvory={isIvory} pipSize={pipSize} faceTransform={`rotateX(-90deg) translateZ(${halfPx}px)`} />
      </div>
    </div>
  );
}

export function Dice3D({
  value,
  rollSeq = 0,
  turnKey,
  canRoll,
  isBusy = false,
  playerColor = "#FFD43B",
  statusSubtext,
  rollingLabel = "Roll Dice",
  onRoll
}: Dice3DProps) {
  const { lifecycle, displayFace, spinCount, isRolling, triggerRoll } = useDiceLifecycle({
    value,
    rollSeq,
    turnKey,
    canRoll,
    isBusy,
    onRoll
  });

  const interactive = canRoll && !isBusy && !isRolling;

  const titleText = isRolling
    ? "Rolling..."
    : isBusy
      ? value
        ? `Rolled ${value}`
        : "Moving..."
      : interactive
        ? rollingLabel
        : value
          ? `Rolled ${value}`
          : "Waiting...";

  const subText =
    statusSubtext ??
    (isRolling
      ? "Rolling dice..."
      : isBusy
        ? "Moving goti..."
        : interactive
          ? "Your turn"
          : "Opponent turn");

  const handlePointer = (e: React.PointerEvent) => {
    if (!interactive) return;
    e.preventDefault();
    triggerRoll();
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (!interactive) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      triggerRoll();
    }
  };

  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        disabled={!interactive}
        onPointerDown={handlePointer}
        onKeyDown={handleKey}
        className={`group relative flex touch-manipulation items-center gap-2.5 overflow-hidden rounded-full border-2 px-5 py-2.5 transition-transform duration-150 active:scale-95 ${
          interactive
            ? "cursor-pointer border-[#FFE885] bg-gradient-to-b from-[#FFE055] via-[#FFB32C] to-[#F57C00] text-[#1C0A34] shadow-[0_5px_0_#A14D00,0_10px_28px_rgba(255,158,36,0.55)]"
            : isBusy || isRolling
              ? "border-[#BD83FF]/65 bg-gradient-to-b from-[#49207C] to-[#2B1052] text-white shadow-[0_4px_0_#180833,0_8px_20px_rgba(148,46,255,0.35)]"
              : "border-[#BD83FF]/30 bg-gradient-to-b from-[#3A1966]/90 to-[#240D44]/95 text-[#D8C9EA] opacity-90 shadow-[0_3px_0_#140724]"
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-0.5 h-2 rounded-full bg-white/30"
        />
        <div className="text-left">
          <p className="flex items-center gap-1.5 font-display text-sm font-black leading-none tracking-wide">
            <span>{titleText}</span>
            {interactive && <ArrowRight className="h-4 w-4 stroke-[3]" />}
          </p>
          {!interactive && (
            <p className="mt-0.5 text-[10px] font-bold opacity-80">{subText}</p>
          )}
        </div>
      </button>

      <button
        type="button"
        disabled={!interactive}
        onPointerDown={handlePointer}
        onKeyDown={handleKey}
        aria-label="3D Dice"
        className={`touch-manipulation transition-transform duration-150 ${
          interactive ? "cursor-pointer hover:scale-105 active:scale-90" : "cursor-default"
        }`}
      >
        <MiniDie3D
          value={displayFace}
          size="md"
          playerColor={playerColor}
          lifecycle={lifecycle}
          spinCount={spinCount}
          glow={interactive || lifecycle === "rolled-six"}
        />
      </button>
    </div>
  );
}
