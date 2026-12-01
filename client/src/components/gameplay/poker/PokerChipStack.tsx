interface PokerChipStackProps {
  potTotal: number;
}

const CHIP_COLORS = [
  { threshold: 500, bg: "#942EFF", rim: "#FFD43B" },
  { threshold: 100, bg: "#1E293B", rim: "#F8FAFC" },
  { threshold: 25, bg: "#00D9A0", rim: "#FFFFFF" },
  { threshold: 5, bg: "#FF304D", rim: "#FFFFFF" },
  { threshold: 1, bg: "#F8FAFC", rim: "#334155" }
];

export function PokerChipStack({ potTotal }: PokerChipStackProps) {
  if (potTotal <= 0) return null;

  const activeChips = CHIP_COLORS.filter((c) => potTotal >= c.threshold).slice(0, 4);
  const shown = activeChips.length > 0 ? activeChips : [CHIP_COLORS[4]!];

  return (
    <div className="flex items-end justify-center gap-1.5">
      {shown.map((chip, idx) => (
        <div key={idx} className="flex flex-col items-center -space-y-2">
          {[0, 1, 2].slice(0, idx % 2 === 0 ? 3 : 2).map((layer) => (
            <span
              key={layer}
              style={{
                backgroundColor: chip.bg,
                borderColor: chip.rim
              }}
              className="poker-chip-disc inline-block h-3.5 w-6 rounded-full border-2 border-dashed"
            />
          ))}
        </div>
      ))}
    </div>
  );
}
