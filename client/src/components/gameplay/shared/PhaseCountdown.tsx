import { useEffect, useState } from "react";
import { Timer } from "lucide-react";

interface PhaseCountdownProps {
  deadline: number | null;
  urgentMs?: number;
  normalClassName?: string;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Isolated 1s countdown badge so parent game boards never re-render
 * rosters, avatars, or grids on timer ticks.
 */
export function PhaseCountdown({
  deadline,
  urgentMs = 10_000,
  normalClassName = "border-[#BD83FF]/45 bg-[#2A1047]/90 text-[#FFD43B]"
}: PhaseCountdownProps) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [deadline]);

  if (deadline === null) return null;

  const remainingMs = Math.max(0, deadline - now);
  const urgent = remainingMs <= urgentMs;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-xs font-black ${
        urgent
          ? "animate-pulse border-[#FF304D]/70 bg-[#FF304D]/25 text-[#FFD43B]"
          : normalClassName
      }`}
    >
      <Timer className="h-3.5 w-3.5" />
      <span>{formatClock(remainingMs)}</span>
    </span>
  );
}
