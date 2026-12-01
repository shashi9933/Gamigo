import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

interface Dice3DProps {
  value: number | null;
  rollSeq?: number;
  canRoll: boolean;
  isBusy?: boolean;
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

interface MiniDie3DProps {
  value: number | null;
  tintHex?: string;
  size?: "sm" | "md" | "lg";
  tumbling?: boolean;
  glow?: boolean;
}

/**
 * 3D beveled die cube with top bevel specular sheen, bottom lip depth,
 * and glossy pip dimples — used inside player seat cards and the roll CTA.
 */
export function MiniDie3D({
  value,
  tintHex,
  size = "sm",
  tumbling = false,
  glow = false
}: MiniDie3DProps) {
  const face = value ?? 5;
  const activePips = PIPS[face] ?? PIPS[6]!;
  const isIvory = !tintHex;

  const boxSize =
    size === "lg"
      ? "h-12 w-12 rounded-[14px] p-2"
      : size === "md"
        ? "h-10 w-10 rounded-[12px] p-1.5"
        : "h-7 w-7 rounded-[8px] p-1";

  const pipSize =
    size === "lg" ? "h-2 w-2" : size === "md" ? "h-1.5 w-1.5" : "h-1 w-1";

  return (
    <div
      style={{
        background: isIvory
          ? "linear-gradient(145deg, #FFFFFF 0%, #EEF1F8 60%, #CFD6E6 100%)"
          : `linear-gradient(145deg, ${tintHex} 0%, ${tintHex}DD 70%, #140724 120%)`,
        boxShadow: glow
          ? "0 6px 0 #BAC4DC, 0 0 22px rgba(255, 212, 59, 0.78), 0 10px 18px rgba(0,0,0,0.5)"
          : isIvory
            ? "0 4px 0 #BAC4DC, 0 8px 14px rgba(0,0,0,0.45), inset 0 1.5px 2px rgba(255,255,255,0.95)"
            : "0 3px 0 rgba(0,0,0,0.48), 0 5px 10px rgba(0,0,0,0.45), inset 0 1px 2px rgba(255,255,255,0.5)"
      }}
      className={`relative grid grid-cols-3 grid-rows-3 place-items-center border border-white/60 transition-transform duration-200 ${boxSize} ${
        tumbling ? "animate-gm-dice-tumble" : ""
      }`}
    >
      {/* Top glossy inner bevel sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1 top-0.5 h-1.5 rounded-full bg-white/40"
      />
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full transition-opacity duration-100 ${pipSize} ${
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
  statusSubtext,
  rollingLabel = "Roll Dice",
  onRoll
}: Dice3DProps) {
  const [tumbling, setTumbling] = useState(false);
  const [displayFace, setDisplayFace] = useState<number>(value ?? 6);
  const prevSeqRef = useRef<number>(rollSeq);

  useEffect(() => {
    if (rollSeq !== prevSeqRef.current) {
      prevSeqRef.current = rollSeq;
      setTumbling(true);
      const cycleFaces = [((value ?? 3) % 6) + 1, ((value ?? 5) % 6) + 1, value ?? 6];
      const t1 = window.setTimeout(() => setDisplayFace(cycleFaces[0]!), 75);
      const t2 = window.setTimeout(() => setDisplayFace(cycleFaces[1]!), 165);
      const t3 = window.setTimeout(() => {
        setDisplayFace(value ?? 6);
        setTumbling(false);
      }, 360);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
      };
    }
    setDisplayFace(value ?? 6);
  }, [rollSeq, value]);

  const interactive = canRoll && !isBusy;

  const titleText = isBusy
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
    (isBusy ? "Moving goti..." : interactive ? "Your turn" : "Opponent turn");

  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        disabled={!interactive}
        onClick={onRoll}
        className={`group relative flex items-center gap-2.5 overflow-hidden rounded-full border-2 px-5 py-2.5 transition-all duration-200 active:scale-95 ${
          interactive
            ? "border-[#FFE885] bg-gradient-to-b from-[#FFE055] via-[#FFB32C] to-[#F57C00] text-[#1C0A34] shadow-[0_5px_0_#A14D00,0_10px_28px_rgba(255,158,36,0.55)]"
            : isBusy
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
        onClick={onRoll}
        aria-label="3D Dice"
        className={`transition-transform duration-200 ${
          interactive ? "hover:scale-105 active:scale-90" : "cursor-default"
        }`}
      >
        <MiniDie3D
          value={displayFace}
          size="md"
          tumbling={tumbling}
          glow={interactive}
        />
      </button>
    </div>
  );
}
