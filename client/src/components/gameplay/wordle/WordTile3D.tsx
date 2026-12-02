import type { TileMark } from "@shared/games/wordle/types";

interface WordTile3DProps {
  letter: string;
  mark?: TileMark;
  sizeClass?: string;
  highContrast: boolean;
  isActiveDraft?: boolean;
}

export function WordTile3D({
  letter,
  mark,
  sizeClass = "h-full w-full",
  highContrast,
  isActiveDraft = false
}: WordTile3DProps) {
  let colorClass = "border-[#BD83FF]/30 bg-[#230D40]/90 text-white";

  if (mark === "correct") {
    colorClass = highContrast
      ? "border-[#FF9E24] bg-[#F97316] text-white animate-tile-flip"
      : "border-[#19E58B] bg-[#12C879] text-white animate-tile-flip";
  } else if (mark === "present") {
    colorClass = highContrast
      ? "border-[#38BDF8] bg-[#0284C7] text-white animate-tile-flip"
      : "border-[#FFE873] bg-[#FF9E24] text-white animate-tile-flip";
  } else if (mark === "absent") {
    colorClass = "border-slate-600 bg-[#3B3352] text-[#D8C9EA] animate-tile-flip";
  } else if (letter) {
    colorClass = isActiveDraft
      ? "border-[#FFD43B] bg-[#34145B] text-white scale-105"
      : "border-[#BD83FF]/65 bg-[#34145B] text-white";
  }

  return (
    <div
      style={{
        fontSize: "calc(var(--tile-size, 38px) * 0.48)",
        borderRadius: "clamp(6px, 1.4vw, 12px)"
      }}
      className={`wordle-tile-3d relative flex aspect-square items-center justify-center border-2 font-display font-black leading-none uppercase transition-transform duration-150 select-none ${sizeClass} ${colorClass}`}
    >
      <span>{letter}</span>
      {highContrast && mark && (
        <span className="absolute bottom-0.5 right-1 text-[9px] leading-none opacity-95">
          {mark === "correct" ? "✓" : mark === "present" ? "◆" : "·"}
        </span>
      )}
    </div>
  );
}
