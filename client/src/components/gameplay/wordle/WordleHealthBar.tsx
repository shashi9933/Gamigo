interface WordleHealthBarProps {
  hp: number;
}

export function WordleHealthBar({ hp }: WordleHealthBarProps) {
  const pct = Math.max(0, Math.min(100, hp));
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-[#230D40] px-2.5 py-0.5">
      <span className="text-[10px] font-black text-[#FF304D]">HP</span>
      <div className="h-2 w-14 overflow-hidden rounded-full bg-black/50">
        <div
          style={{ width: `${pct}%` }}
          className={`h-full rounded-full transition-all ${
            pct > 50 ? "bg-[#19E58B]" : pct > 25 ? "bg-[#FF9E24]" : "bg-[#FF304D]"
          }`}
        />
      </div>
      <span className="font-mono text-[10px] font-bold text-white">{pct}%</span>
    </div>
  );
}
