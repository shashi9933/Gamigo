import type { WordleGuess } from "@shared/games/wordle/types";
import { WordTile3D } from "./WordTile3D";

interface WordGridProps {
  wordLength: number;
  maxGuesses: number;
  guesses: WordleGuess[];
  draft: string;
  canGuess: boolean;
  highContrast: boolean;
}

export function WordGrid({
  wordLength,
  maxGuesses,
  guesses,
  draft,
  canGuess,
  highContrast
}: WordGridProps) {
  const sizeClass =
    wordLength >= 7
      ? "h-8 w-8 text-sm sm:h-9 sm:w-9 sm:text-base"
      : wordLength === 6
        ? "h-8.5 w-8.5 text-base sm:h-10 sm:w-10 sm:text-lg"
        : "h-9 w-9 text-base sm:h-11 sm:w-11 sm:text-xl";

  return (
    <div className="wordle-board-frame inline-flex flex-col gap-1 rounded-[20px] p-2 sm:gap-1.5 sm:rounded-[22px] sm:p-2.5">
      {Array.from({ length: maxGuesses }).map((_, rowIdx) => {
        const submitted = guesses[rowIdx];
        const isDraftRow = rowIdx === guesses.length && canGuess;
        return (
          <div key={rowIdx} className="flex justify-center gap-1 sm:gap-1.5">
            {Array.from({ length: wordLength }).map((__, colIdx) => {
              const ch = submitted
                ? submitted.word[colIdx] ?? ""
                : isDraftRow
                  ? draft[colIdx] ?? ""
                  : "";
              const mark = submitted?.marks[colIdx];
              return (
                <WordTile3D
                  key={colIdx}
                  letter={ch}
                  mark={mark}
                  sizeClass={sizeClass}
                  highContrast={highContrast}
                  isActiveDraft={isDraftRow && colIdx === draft.length}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
