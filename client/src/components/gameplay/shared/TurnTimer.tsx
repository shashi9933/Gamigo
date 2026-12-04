import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { playSound } from "../../../utils/sound";

interface TurnTimerProps {
  turnDeadline: number | null;
  pausedRemainingMs: number | null;
  isPlaying: boolean;
}

export function TurnTimer({
  turnDeadline,
  pausedRemainingMs,
  isPlaying
}: TurnTimerProps) {
  const [now, setNow] = useState(Date.now());
  const lastTickSecRef = useRef<number | null>(null);

  useEffect(() => {
    if (!turnDeadline || !isPlaying) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [turnDeadline, isPlaying]);

  const secs =
    turnDeadline && isPlaying
      ? Math.max(0, Math.ceil((turnDeadline - now) / 1000))
      : pausedRemainingMs !== null
        ? Math.ceil(pausedRemainingMs / 1000)
        : null;

  useEffect(() => {
    if (!isPlaying || secs === null || secs > 5 || secs < 1) {
      if (!isPlaying || secs === null || secs > 5) {
        lastTickSecRef.current = null;
      }
      return;
    }
    if (lastTickSecRef.current === secs) return;
    lastTickSecRef.current = secs;
    playSound(secs <= 2 ? "tick_urgent" : "tick");
  }, [isPlaying, secs]);

  if (secs === null) return null;

  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  const formatted = `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  const urgent = secs <= 7 && isPlaying;

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-extrabold shadow ${
        urgent
          ? "border-[#FF304D] bg-[#FF304D]/25 text-[#FFD43B] animate-pulse"
          : "border-[#FFD43B]/60 bg-[#34145B]/90 text-[#FFD43B]"
      }`}
    >
      <Clock className="h-3.5 w-3.5 text-[#FF9E24]" />
      <span>{formatted}</span>
    </div>
  );
}
