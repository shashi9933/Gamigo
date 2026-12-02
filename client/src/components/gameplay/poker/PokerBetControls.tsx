import { Minus, Plus, X } from "lucide-react";

interface PokerBetControlsProps {
  minRaiseTo: number;
  maxRaiseTo: number;
  currentBet: number;
  potTotal: number;
  step: number;
  value: number;
  onChange: (next: number) => void;
  onClose?: () => void;
}

export function PokerBetControls({
  minRaiseTo,
  maxRaiseTo,
  currentBet,
  potTotal,
  step,
  value,
  onChange,
  onClose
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
    <div className="flex flex-col gap-1 rounded-2xl border border-[#BD83FF]/25 bg-[#230D40]/90 px-2.5 py-1.5 shadow-lg">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(clamp(value - safeStep))}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#34145B] text-white active:scale-90"
          aria-label="Decrease bet"
        >
          <Minus className="h-3 w-3" />
        </button>

        <div className="shrink-0 text-center">
          <span className="font-mono text-xs font-black text-[#FFD43B]">
            ${value}
          </span>
        </div>

        {maxRaiseTo > minRaiseTo && (
          <input
            type="range"
            min={minRaiseTo}
            max={maxRaiseTo}
            step={safeStep}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            className="min-w-[70px] flex-1 accent-[#FF9E24]"
          />
        )}

        <button
          type="button"
          onClick={() => onChange(clamp(value + safeStep))}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#34145B] text-white active:scale-90"
          aria-label="Increase bet"
        >
          <Plus className="h-3 w-3" />
        </button>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#D8C9EA] hover:bg-white/20 active:scale-90"
            aria-label="Close bet slider"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(p.val)}
            className="rounded-lg bg-[#34145B] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#D8C9EA] hover:bg-[#49207C] active:scale-95"
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
