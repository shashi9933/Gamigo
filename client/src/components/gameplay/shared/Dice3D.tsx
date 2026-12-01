interface Dice3DProps {
  value: number | null;
  canRoll: boolean;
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

export function Dice3D({
  value,
  canRoll,
  rollingLabel = "Roll Dice",
  onRoll
}: Dice3DProps) {
  const face = value ?? 6;
  const activePips = PIPS[face] ?? PIPS[6]!;

  return (
    <button
      type="button"
      disabled={!canRoll}
      onClick={onRoll}
      className={`group flex items-center gap-3 rounded-[22px] border-2 px-4 py-2 transition-all duration-150 active:scale-95 ${
        canRoll
          ? "border-[#FFD43B] bg-gradient-to-r from-[#FF9E24] to-[#FFD43B] text-[#170B2B] shadow-[0_8px_22px_rgba(255,158,36,0.45)] animate-pulse"
          : "border-[#BD83FF]/30 bg-[#34145B]/85 text-[#D8C9EA] opacity-80"
      }`}
    >
      <div className="grid h-10 w-10 grid-cols-3 grid-rows-3 gap-0.5 rounded-xl bg-white p-1.5 shadow-inner transition-transform duration-200 group-hover:rotate-6">
        {Array.from({ length: 9 }).map((_, idx) => (
          <span
            key={idx}
            className={`h-2 w-2 rounded-full ${
              activePips.includes(idx)
                ? face === 6 || face === 1
                  ? "bg-[#FF304D]"
                  : "bg-[#170B2B]"
                : "bg-transparent"
            }`}
          />
        ))}
      </div>
      <div className="text-left">
        <p className="font-display text-sm font-black leading-tight">
          {canRoll ? rollingLabel : value ? `Rolled ${value}` : "Waiting..."}
        </p>
        <p className="text-[10px] font-bold opacity-80">
          {canRoll ? "Tap to roll!" : "Opponent turn"}
        </p>
      </div>
    </button>
  );
}
