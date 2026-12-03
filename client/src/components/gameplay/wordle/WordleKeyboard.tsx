import { Delete, Send } from "lucide-react";
import type { TileMark } from "@shared/games/wordle/types";

interface WordleKeyboardProps {
  keyHints: Record<string, TileMark>;
  canGuess: boolean;
  canSubmit: boolean;
  highContrast: boolean;
  onKey: (key: string) => void;
}

const ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACK"]
];

export function WordleKeyboard({
  keyHints,
  canGuess,
  canSubmit,
  highContrast,
  onKey
}: WordleKeyboardProps) {
  const keyColor = (key: string) => {
    const mk = keyHints[key];
    if (mk === "correct") {
      return highContrast ? "bg-[#F97316] text-white" : "bg-[#12C879] text-white";
    }
    if (mk === "present") {
      return highContrast ? "bg-[#0284C7] text-white" : "bg-[#FF9E24] text-white";
    }
    if (mk === "absent") {
      return "bg-[#2A1D42] text-[#D8C9EA]/55";
    }
    return "bg-[#421B70] text-white";
  };

  return (
    <div className="mx-auto w-full max-w-[min(98vw,480px)] space-y-1 px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-0.5 sm:space-y-1.5 sm:px-2 sm:pb-2.5 sm:pt-1">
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
                disabled={!canGuess || (isEnter && !canSubmit)}
                onClick={() => onKey(key)}
                aria-label={isEnter ? "Submit guess" : isBack ? "Backspace" : key}
                className={`wordle-key-3d wordle-key-btn flex min-w-0 touch-manipulation items-center justify-center rounded-[clamp(8px,2vw,12px)] font-ui font-extrabold transition active:scale-95 disabled:opacity-45 ${
                  isEnter
                    ? canSubmit
                      ? "flex-[1.55] bg-gradient-to-r from-[#12C879] to-[#00A86B] px-1 text-white shadow-[0_0_14px_rgba(18,200,121,0.5)]"
                      : "flex-[1.55] bg-[#34145B] px-1 text-[#D8C9EA]"
                    : isBack
                      ? "flex-[1.45] bg-[#34145B] px-1 text-[#FFD43B]"
                      : `flex-1 ${keyColor(key)}`
                }`}
              >
                {isBack ? (
                  <Delete className="h-4 w-4 shrink-0" />
                ) : isEnter ? (
                  <span className="flex items-center gap-0.5 text-[10px] font-black tracking-wide sm:text-xs">
                    <Send className="h-3 w-3 shrink-0" />
                    <span className="hidden min-[350px]:inline">GO</span>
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
