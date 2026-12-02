import type { CSSProperties } from "react";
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
  return (
    <div className="wordle-board-frame inline-flex max-w-full items-center justify-center rounded-[20px] p-2 sm:rounded-[22px] sm:p-2.5">
      <div
        style={
          {
            "--w-cols": wordLength,
            "--w-rows": maxGuesses
          } as CSSProperties
        }
        className="wordle-grid-matrix"
      >
        {Array.from({ length: maxGuesses }).flatMap((_, rowIdx) => {
          const submitted = guesses[rowIdx];
          const isDraftRow = rowIdx === guesses.length && canGuess;
          return Array.from({ length: wordLength }).map((__, colIdx) => {
            const ch = submitted
              ? submitted.word[colIdx] ?? ""
              : isDraftRow
                ? draft[colIdx] ?? ""
                : "";
            const mark = submitted?.marks[colIdx];
            return (
              <WordTile3D
                key={`${rowIdx}_${colIdx}`}
                letter={ch}
                mark={mark}
                highContrast={highContrast}
                isActiveDraft={isDraftRow && colIdx === draft.length}
              />
            );
          });
        })}
      </div>
    </div>
  );
}
