import { Minus, Plus } from "lucide-react";

interface PokerBetControlsProps {
  minRaiseTo: number;
  maxRaiseTo: number;
  currentBet: number;
  potTotal: number;
  step: number;
  value: number;
  onChange: (next: number) => void;
}

export function PokerBetControls({
  minRaiseTo,
  maxRaiseTo,
  currentBet,
  potTotal,
  step,
  value,
  onChange
}: PokerBetControlsProps) {
  const clamp = (v: number) => Math.min(maxRaiseTo, Math.max(minRaiseTo, Math.floor(v)));
  const safeStep = Math.max(1, step);

  const presets = [
    { label: "Min", val: minRaiseTo },
    { label: "½ Pot", val: clamp(currentBet + Math.floor(potTotal * 0.5)) },
    { label: "Pot", val: clamp(currentBet + potTotal) },
    { label: "All-In", val: maxRaiseTo }
  ];

  return (
    <div className="mx-3 rounded-2xl border border-[#BD83FF]/25 bg-[#230D40]/90 px-3 py-2 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onChange(clamp(value - safeStep))}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-[#34145B] text-white active:scale-90"
          aria-label="Decrease bet"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <div className="text-center">
          <span className="font-mono text-sm font-black text-[#FFD43B]">
            ${value}
          </span>
          <span className="ml-2 text-[10px] font-bold text-[#D8C9EA]">
            MIN ${minRaiseTo}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onChange(clamp(value + safeStep))}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-[#34145B] text-white active:scale-90"
          aria-label="Increase bet"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {maxRaiseTo > minRaiseTo && (
        <input
          type="range"
          min={minRaiseTo}
          max={maxRaiseTo}
          step={safeStep}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="mt-1.5 w-full accent-[#FF9E24]"
        />
      )}

      <div className="mt-1.5 grid grid-cols-4 gap-1.5">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(p.val)}
            className="rounded-xl bg-[#34145B] py-1 text-[10px] font-extrabold text-[#D8C9EA] active:scale-95"
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
