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
      ? "h-9 w-9 text-base"
      : wordLength === 6
        ? "h-10 w-10 text-lg"
        : "h-11 w-11 text-xl sm:h-12 sm:w-12";

  return (
    <div className="wordle-board-frame inline-flex flex-col gap-1.5 rounded-[22px] p-2.5">
      {Array.from({ length: maxGuesses }).map((_, rowIdx) => {
        const submitted = guesses[rowIdx];
        const isDraftRow = rowIdx === guesses.length && canGuess;
        return (
          <div key={rowIdx} className="flex justify-center gap-1.5">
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
