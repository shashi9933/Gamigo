import { CheckCheck, Delete, Lightbulb, Pencil, Send, SkipForward } from "lucide-react";

interface CrosswordKeyboardProps {
  disabled: boolean;
  canSubmitClue: boolean;
  canCheckClue: boolean;
  pencilMode: boolean;
  hintsRemaining: number;
  isDuelTurn: boolean;
  onTogglePencil: () => void;
  onCheckClue: () => void;
  onHintLetter: () => void;
  onPassTurn?: () => void;
  onKey: (key: string) => void;
}

const ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACK"]
];

export function CrosswordKeyboard({
  disabled,
  canSubmitClue,
  canCheckClue,
  pencilMode,
  hintsRemaining,
  isDuelTurn,
  onTogglePencil,
  onCheckClue,
  onHintLetter,
  onPassTurn,
  onKey
}: CrosswordKeyboardProps) {
  return (
    <div className="mx-auto w-full max-w-[min(98vw,490px)] space-y-1 px-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-0.5 sm:space-y-1.5 sm:px-2 sm:pb-2">
      {/* Compact Assist Toolbar */}
      <div className="flex items-center justify-center gap-1.5 pb-0.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onTogglePencil}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition active:scale-95 disabled:opacity-45 ${
            pencilMode
              ? "bg-[#7DD3FC] text-[#082F49] shadow-[0_0_12px_rgba(125,211,252,0.55)]"
              : "bg-[#2C1252]/90 text-[#D8C9EA] border border-[#BD83FF]/25"
          }`}
        >
          <Pencil className="h-3 w-3" />
          <span>{pencilMode ? "Pencil ON" : "Pencil"}</span>
        </button>

        <button
          type="button"
          disabled={disabled || !canCheckClue}
          onClick={onCheckClue}
          className="flex items-center gap-1 rounded-full border border-[#BD83FF]/25 bg-[#2C1252]/90 px-2.5 py-1 text-[10.5px] font-extrabold text-white transition active:scale-95 disabled:opacity-40"
        >
          <CheckCheck className="h-3 w-3 text-[#34D399]" />
          <span>Check</span>
        </button>

        <button
          type="button"
          disabled={disabled || hintsRemaining <= 0}
          onClick={onHintLetter}
          className="flex items-center gap-1 rounded-full border border-[#FFD43B]/35 bg-[#3A195E]/95 px-2.5 py-1 text-[10.5px] font-extrabold text-[#FFD43B] transition active:scale-95 disabled:opacity-40"
        >
          <Lightbulb className="h-3 w-3" />
          <span>Hint ({hintsRemaining})</span>
        </button>

        {isDuelTurn && onPassTurn && (
          <button
            type="button"
            disabled={disabled}
            onClick={onPassTurn}
            className="flex items-center gap-1 rounded-full border border-[#FF9E24]/40 bg-[#4A2012]/90 px-2.5 py-1 text-[10.5px] font-extrabold text-[#FFD43B] transition active:scale-95"
          >
            <SkipForward className="h-3 w-3" />
            <span>Pass</span>
          </button>
        )}
      </div>

      {/* QWERTY Rows */}
      {ROWS.map((row, idx) => (
        <div
          key={idx}
          className={`flex justify-center gap-[clamp(3px,1vw,6px)] ${
            idx === 1 ? "px-[4.5%]" : ""
          }`}
        >
          {row.map((key) => {
            const isEnter = key === "ENTER";
            const isBack = key === "BACK";
            return (
              <button
                key={key}
                type="button"
                disabled={disabled || (isEnter && !canSubmitClue)}
                onClick={() => onKey(key)}
                aria-label={isEnter ? "Submit clue" : isBack ? "Backspace" : key}
                className={`wordle-key-3d crossword-key-btn flex min-w-0 items-center justify-center rounded-[clamp(8px,2vw,12px)] font-ui font-extrabold transition active:scale-95 disabled:opacity-45 ${
                  isEnter
                    ? canSubmitClue
                      ? "flex-[1.55] bg-gradient-to-r from-[#12C879] to-[#00A86B] px-1 text-white shadow-[0_0_14px_rgba(18,200,121,0.5)]"
                      : "flex-[1.55] bg-[#34145B] px-1 text-[#D8C9EA]"
                    : isBack
                      ? "flex-[1.45] bg-[#34145B] px-1 text-[#FFD43B]"
                      : "flex-1 bg-[#421B70] text-white hover:bg-[#522488]"
                }`}
              >
                {isBack ? (
                  <Delete className="h-4 w-4 shrink-0" />
                ) : isEnter ? (
                  <span className="flex items-center gap-0.5 text-[10px] font-black tracking-wide sm:text-xs">
                    <Send className="h-3 w-3 shrink-0" />
                    <span className="hidden min-[350px]:inline">LOCK</span>
                  </span>
                ) : (
                  key
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
