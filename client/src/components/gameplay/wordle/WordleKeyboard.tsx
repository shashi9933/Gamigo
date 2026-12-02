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
  ["Z", "X", "C", "V", "B", "N", "M", "BACK"]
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
    <div className="mx-auto w-full max-w-md space-y-1 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-0.5 sm:space-y-1.5 sm:pb-2.5 sm:pt-1">
      {ROWS.map((row, idx) => (
        <div key={idx} className="flex justify-center gap-1">
          {row.map((key) => (
            <button
              key={key}
              type="button"
              disabled={!canGuess}
              onClick={() => onKey(key)}
              className={`wordle-key-3d flex h-9 items-center justify-center rounded-xl font-ui text-xs font-extrabold transition active:scale-95 disabled:opacity-45 sm:h-11 sm:text-sm ${
                key === "BACK" ? "px-3 bg-[#34145B] text-[#FFD43B]" : `flex-1 ${keyColor(key)}`
              }`}
            >
              {key === "BACK" ? <Delete className="h-4 w-4" /> : key}
            </button>
          ))}
        </div>
      ))}

      <button
        type="button"
        disabled={!canGuess || !canSubmit}
        onClick={() => onKey("ENTER")}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#942EFF] to-[#7D2AE8] font-display text-sm font-bold text-white shadow-[0_6px_20px_rgba(148,46,255,0.45)] transition active:scale-[0.98] disabled:opacity-45 sm:h-11"
      >
        <Send className="h-4 w-4" />
        <span>Submit Guess</span>
      </button>
    </div>
  );
}
