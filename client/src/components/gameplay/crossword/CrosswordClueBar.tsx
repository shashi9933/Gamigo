import { ChevronLeft, ChevronRight, ListFilter } from "lucide-react";
import type { CrosswordPublicClue } from "@shared/games/crossword/types";

interface CrosswordClueBarProps {
  clue: CrosswordPublicClue | null;
  solvedCount: number;
  totalClues: number;
  onPrevClue: () => void;
  onNextClue: () => void;
  onFlipDirection: () => void;
  onOpenCluesList: () => void;
}

export function CrosswordClueBar({
  clue,
  solvedCount,
  totalClues,
  onPrevClue,
  onNextClue,
  onFlipDirection,
  onOpenCluesList
}: CrosswordClueBarProps) {
  if (!clue) return null;

  return (
    <div className="mx-auto flex w-full max-w-[min(97vw,500px)] items-center gap-1.5 px-2">
      <button
        type="button"
        onClick={onPrevClue}
        aria-label="Previous clue"
        className="flex h-10 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#BD83FF]/30 bg-[#2C1252]/90 text-white shadow-md transition active:scale-95"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-[#BD83FF]/35 bg-[#230E44]/95 px-2.5 py-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.45)] backdrop-blur-md">
        <button
          type="button"
          onClick={onFlipDirection}
          title="Tap to flip Across / Down"
          className="shrink-0 rounded-xl bg-gradient-to-br from-[#FF9E24] to-[#FFD43B] px-2 py-1 text-[10px] font-black uppercase tracking-wide text-[#170B2B] shadow active:scale-95"
        >
          {clue.number}
          {clue.direction === "across" ? "A" : "D"}
        </button>

        <button
          type="button"
          onClick={onOpenCluesList}
          className="min-w-0 flex-1 text-left"
        >
          <p className="line-clamp-2 text-[11.5px] font-bold leading-snug text-white sm:text-xs">
            {clue.clue}{" "}
            <span className="font-extrabold text-[#7DD3FC]">({clue.length})</span>
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenCluesList}
          aria-label="All clues"
          className="flex shrink-0 items-center gap-1 rounded-xl bg-white/10 px-2 py-1 text-[10px] font-extrabold text-[#D8C9EA] hover:bg-white/15"
        >
          <ListFilter className="h-3 w-3 text-[#FFD43B]" />
          <span>
            {solvedCount}/{totalClues}
          </span>
        </button>
      </div>

      <button
        type="button"
        onClick={onNextClue}
        aria-label="Next clue"
        className="flex h-10 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#BD83FF]/30 bg-[#2C1252]/90 text-white shadow-md transition active:scale-95"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
