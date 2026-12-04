import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { playSound } from "../../../utils/sound";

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
  const lastTickSecRef = useRef<number | null>(null);

  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [deadline]);

  const remainingMs = deadline !== null ? Math.max(0, deadline - now) : null;
  const totalSec =
    remainingMs !== null ? Math.max(0, Math.ceil(remainingMs / 1000)) : null;

  useEffect(() => {
    if (totalSec === null || totalSec > 5 || totalSec < 1) {
      if (totalSec === null || totalSec > 5) {
        lastTickSecRef.current = null;
      }
      return;
    }
    if (lastTickSecRef.current === totalSec) return;
    lastTickSecRef.current = totalSec;
    playSound(totalSec <= 2 ? "tick_urgent" : "tick");
  }, [totalSec]);

  if (deadline === null || remainingMs === null) return null;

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
