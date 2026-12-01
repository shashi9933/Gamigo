import { useState } from "react";
import { BookOpen, Sparkles } from "lucide-react";
import { BottomSheet } from "../../common/BottomSheet";

interface HandStrengthIndicatorProps {
  label: string | null;
}

const HAND_RANKINGS = [
  { name: "Royal / Straight Flush", ex: "A♠ K♠ Q♠ J♠ T♠" },
  { name: "Four of a Kind", ex: "K♠ K♥ K♦ K♣ 9♠" },
  { name: "Full House (< Flush in 6+)", ex: "Q♠ Q♥ Q♦ 7♣ 7♠" },
  { name: "Flush", ex: "A♥ J♥ 8♥ 4♥ 2♥" },
  { name: "Straight", ex: "9♠ 8♦ 7♣ 6♥ 5♠" },
  { name: "Three of a Kind", ex: "T♠ T♥ T♦ A♣ 4♠" },
  { name: "Two Pair", ex: "J♠ J♦ 5♣ 5♥ A♠" },
  { name: "One Pair", ex: "A♠ A♦ K♣ 8♥ 3♠" },
  { name: "High Card", ex: "A♠ Q♦ 9♣ 6♥ 2♠" }
];

export function HandStrengthIndicator({ label }: HandStrengthIndicatorProps) {
  const [openRanks, setOpenRanks] = useState(false);

  return (
    <>
      <div className="flex items-center gap-1.5">
        {label && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#00D9A0]/20 px-2.5 py-0.5 text-[11px] font-extrabold text-[#00D9A0]">
            <Sparkles className="h-3 w-3" />
            {label}
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpenRanks(true)}
          className="inline-flex items-center gap-1 rounded-full bg-[#34145B] px-2.5 py-0.5 text-[10px] font-bold text-[#D8C9EA] active:scale-95"
        >
          <BookOpen className="h-3 w-3 text-[#BD83FF]" />
          Ranks
        </button>
      </div>

      <BottomSheet
        open={openRanks}
        onClose={() => setOpenRanks(false)}
        title="Poker Hand Rankings"
      >
        <div className="max-h-72 space-y-1.5 overflow-y-auto text-xs">
          {HAND_RANKINGS.map((r, i) => (
            <div
              key={r.name}
              className="flex items-center justify-between rounded-2xl bg-[#170B2B] px-3 py-2"
            >
              <span className="font-bold text-white">
                {i + 1}. {r.name}
              </span>
              <span className="font-mono text-[11px] text-[#FFD43B]">{r.ex}</span>
            </div>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}
