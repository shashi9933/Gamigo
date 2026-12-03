import { memo, type CSSProperties } from "react";
import type { Player } from "@shared/engine";
import type { BoardThemeSpec } from "../../../utils/boardThemes";
import type { CrosswordPublicClue } from "@shared/games/crossword/types";

interface CrosswordGridProps {
  size: number;
  boardLayout: string[];
  cellNumbers: number[];
  displayGrid: string[];
  pencilGrid: boolean[];
  lockedMask: boolean[];
  cellOwners: (string | null)[];
  revealedSet: Set<string>;
  wrongSet: Set<string>;
  selectedRow: number;
  selectedCol: number;
  activeClue: CrosswordPublicClue | null;
  playersById: Record<string, Player>;
  boardTheme: BoardThemeSpec;
  highContrast: boolean;
  onSelectCell: (row: number, col: number) => void;
}

function isInClue(clue: CrosswordPublicClue | null, r: number, c: number): boolean {
  if (!clue) return false;
  if (clue.direction === "across") {
    return r === clue.row && c >= clue.col && c < clue.col + clue.length;
  }
  return c === clue.col && r >= clue.row && r < clue.row + clue.length;
}

interface CrosswordCellProps {
  r: number;
  c: number;
  letter: string;
  isLocked: boolean;
  isPencil: boolean;
  ownerColor?: string;
  isCursor: boolean;
  inActiveWord: boolean;
  isWrong: boolean;
  isHinted: boolean;
  num: number;
  highContrast: boolean;
  onSelectCell: (row: number, col: number) => void;
}

const CrosswordCell = memo(function CrosswordCell({
  r,
  c,
  letter,
  isLocked,
  isPencil,
  ownerColor,
  isCursor,
  inActiveWord,
  isWrong,
  isHinted,
  num,
  highContrast,
  onSelectCell
}: CrosswordCellProps) {
  let bgStyle: CSSProperties = {};
  let textClass = "text-white";
  let borderClass = "border border-[#BD83FF]/25 bg-[#2A114E]/95";

  if (isWrong) {
    borderClass = "border-2 border-[#FF304D] bg-[#5C1226] animate-cw-shake";
  } else if (isLocked) {
    if (ownerColor) {
      bgStyle = {
        background: `linear-gradient(155deg, ${ownerColor}ee 0%, ${ownerColor}aa 100%)`,
        borderColor: "#FFFFFF66"
      };
      borderClass = "border animate-cw-claim";
      textClass = "text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]";
    } else {
      borderClass = highContrast
        ? "border border-[#F97316] bg-[#C2410C] animate-cw-claim"
        : "border border-[#34D399]/70 bg-gradient-to-b from-[#12C879] to-[#059669] animate-cw-claim";
    }
  } else if (isCursor) {
    borderClass =
      "border-2 border-[#FFD43B] bg-[#4E1F88] ring-2 ring-[#FFD43B]/45 shadow-[0_0_16px_rgba(255,212,59,0.45)]";
  } else if (inActiveWord) {
    borderClass = "border border-[#7DD3FC]/75 bg-[#3D1B6E]";
  }

  if (isCursor && isLocked) {
    borderClass += " ring-2 ring-[#FFD43B]";
  }

  return (
    <button
      type="button"
      onClick={() => onSelectCell(r, c)}
      style={bgStyle}
      aria-label={`Row ${r + 1} Column ${c + 1}${letter ? ` ${letter}` : ""}`}
      className={`crossword-tile crossword-tile-playable ${borderClass} ${
        letter && !isLocked ? "animate-cw-pop" : ""
      } active:scale-95`}
    >
      {num > 0 && (
        <span
          className={`crossword-tile-num ${
            isLocked ? "text-white/90" : "text-[#FFD43B]"
          }`}
        >
          {num}
        </span>
      )}

      {isHinted && (
        <span
          aria-hidden="true"
          className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[#FFD43B] shadow-[0_0_6px_#FFD43B]"
        />
      )}

      <span
        className={`font-display uppercase tracking-tight ${textClass} ${
          isPencil ? "italic text-[#7DD3FC] opacity-80" : "font-black"
        }`}
      >
        {letter}
      </span>
    </button>
  );
});

export function CrosswordGrid({
  size,
  boardLayout,
  cellNumbers,
  displayGrid,
  pencilGrid,
  lockedMask,
  cellOwners,
  revealedSet,
  wrongSet,
  selectedRow,
  selectedCol,
  activeClue,
  playersById,
  boardTheme,
  highContrast,
  onSelectCell
}: CrosswordGridProps) {
  return (
    <div
      style={{
        backgroundColor: boardTheme.boardFrameBg,
        border: `2px solid ${boardTheme.boardFrameBorder}`,
        boxShadow: boardTheme.boardFrameGlow
      }}
      className="crossword-board-frame gm-board-contain mx-auto w-fit max-w-full"
    >
      <div
        style={{ "--cw-size": size } as CSSProperties}
        className="crossword-grid-matrix"
      >
        {boardLayout.map((cellType, idx) => {
          const r = Math.floor(idx / size);
          const c = idx % size;
          if (cellType === "#") {
            return (
              <div
                key={idx}
                aria-hidden="true"
                className="crossword-tile crossword-tile-block"
              />
            );
          }

          const letter = displayGrid[idx] && displayGrid[idx] !== "." ? displayGrid[idx] : "";
          const isLocked = lockedMask[idx] ?? false;
          const isPencil = (pencilGrid[idx] ?? false) && !isLocked;
          const ownerId = cellOwners[idx];
          const ownerColor = ownerId ? playersById[ownerId]?.color : undefined;
          const isCursor = r === selectedRow && c === selectedCol;
          const inActiveWord = isInClue(activeClue, r, c);
          const cellKey = `${r},${c}`;

          return (
            <CrosswordCell
              key={idx}
              r={r}
              c={c}
              letter={letter}
              isLocked={isLocked}
              isPencil={isPencil}
              ownerColor={ownerColor}
              isCursor={isCursor}
              inActiveWord={inActiveWord}
              isWrong={wrongSet.has(cellKey)}
              isHinted={revealedSet.has(cellKey)}
              num={cellNumbers[idx] ?? 0}
              highContrast={highContrast}
              onSelectCell={onSelectCell}
            />
          );
        })}
      </div>
    </div>
  );
}
