import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

export type DiceLifecyclePhase = "waiting" | "rolling" | "landed" | "rolled-six";

interface Dice3DProps {
  value: number | null;
  rollSeq?: number;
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

export function useDiceLifecycle({
  value,
  rollSeq = 0,
  canRoll,
  isBusy = false,
  onRoll
}: {
  value: number | null;
  rollSeq?: number;
  canRoll: boolean;
  isBusy?: boolean;
  onRoll: () => void;
}) {
  const [lifecycle, setLifecycle] = useState<DiceLifecyclePhase>(
    canRoll ? "waiting" : "landed"
  );
  const [displayFace, setDisplayFace] = useState<number>(value ?? 6);
  const [optimisticPending, setOptimisticPending] = useState(false);

  const prevSeqRef = useRef<number>(rollSeq);
  const rollStartRef = useRef<number>(0);
  const flickerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const latestValueRef = useRef<number | null>(value);
  latestValueRef.current = value;

  const stopTimers = useCallback(() => {
    if (flickerRef.current !== null) {
      window.clearInterval(flickerRef.current);
      flickerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const startFlicker = useCallback(() => {
    if (flickerRef.current !== null) window.clearInterval(flickerRef.current);
    flickerRef.current = window.setInterval(() => {
      setDisplayFace((prev) => ((prev - 1 + 1 + Math.floor(Math.random() * 5)) % 6) + 1);
    }, 115);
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

  // Optimistic trigger bound to pointerdown
  const triggerRoll = useCallback(() => {
    if (!canRoll || isBusy || optimisticPending) return;
    stopTimers();
    setOptimisticPending(true);
    rollStartRef.current = performance.now();
    setLifecycle("rolling");
    startFlicker();

    // Roll back cleanly with reset if server rejects or disconnects
    fallbackTimerRef.current = window.setTimeout(() => {
      stopTimers();
      setOptimisticPending(false);
      setDisplayFace(latestValueRef.current ?? 6);
      setLifecycle("waiting");
    }, 2800);

    onRoll();
  }, [canRoll, isBusy, optimisticPending, onRoll, startFlicker, stopTimers]);

  // Server confirmed rollSeq change: enforce 750ms min roll so faces are clearly readable
  useEffect(() => {
    if (rollSeq === prevSeqRef.current) return;
    prevSeqRef.current = rollSeq;

    const finalNum = value ?? 6;
    const elapsed = optimisticPending ? performance.now() - rollStartRef.current : 0;
    const remaining = Math.max(0, 750 - elapsed);

    if (!optimisticPending) {
      setLifecycle("rolling");
      startFlicker();
    }

    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      settleWithValue(finalNum);
    }, remaining);
  }, [rollSeq, value, optimisticPending, settleWithValue, startFlicker]);

  // Turn handoff into waiting prompt
  useEffect(() => {
    if (canRoll && value === null && !isBusy && !optimisticPending) {
      setLifecycle("waiting");
    }
  }, [canRoll, value, isBusy, optimisticPending]);

  useEffect(() => () => stopTimers(), [stopTimers]);

  return {
    lifecycle,
    displayFace,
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
  tumbling?: boolean;
  glow?: boolean;
}

/**
 * GPU-composited 3D beveled die cube with top bevel specular sheen, bottom lip depth,
 * and lifecycle animations (waiting, rolling, landed, rolled-six).
 */
export function MiniDie3D({
  value,
  tintHex,
  playerColor = "#FFD43B",
  size = "sm",
  lifecycle,
  tumbling = false,
  glow = false
}: MiniDie3DProps) {
  const face = value ?? 5;
  const activePips = PIPS[face] ?? PIPS[6]!;
  const isIvory = !tintHex;

  const boxSize =
    size === "lg"
      ? "h-11 w-11 rounded-[13px] p-1.5"
      : size === "md"
        ? "h-10 w-10 rounded-[12px] p-1.5"
        : "h-7 w-7 rounded-[8px] p-1";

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

  return (
    <div
      style={
        {
          "--player-color": playerColor,
          background: isIvory
            ? "linear-gradient(145deg, #FFFFFF 0%, #EEF1F8 60%, #CFD6E6 100%)"
            : `linear-gradient(145deg, ${tintHex} 0%, ${tintHex}DD 70%, #140724 120%)`,
          boxShadow: glow
            ? `0 5px 0 #BAC4DC, 0 0 18px ${playerColor}AA, 0 8px 16px rgba(0,0,0,0.45)`
            : isIvory
              ? "0 4px 0 #BAC4DC, 0 8px 14px rgba(0,0,0,0.45), inset 0 1.5px 2px rgba(255,255,255,0.95)"
              : "0 3px 0 rgba(0,0,0,0.48), 0 5px 10px rgba(0,0,0,0.45), inset 0 1px 2px rgba(255,255,255,0.5)",
          willChange: "transform"
        } as React.CSSProperties
      }
      className={`relative grid grid-cols-3 grid-rows-3 place-items-center border border-white/65 ${boxSize} ${animClass}`}
    >
      {/* Top glossy inner bevel sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1 top-0.5 h-1.5 rounded-full bg-white/45"
      />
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

export function Dice3D({
  value,
  rollSeq = 0,
  canRoll,
  isBusy = false,
  playerColor = "#FFD43B",
  statusSubtext,
  rollingLabel = "Roll Dice",
  onRoll
}: Dice3DProps) {
  const { lifecycle, displayFace, isRolling, triggerRoll } = useDiceLifecycle({
    value,
    rollSeq,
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
      ? "Syncing roll..."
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
          glow={interactive || lifecycle === "rolled-six"}
        />
      </button>
    </div>
  );
}
