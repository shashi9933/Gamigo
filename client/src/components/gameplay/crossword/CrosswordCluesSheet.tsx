import { Check } from "lucide-react";
import type { Player } from "@shared/engine";
import type { CrosswordPublicClue } from "@shared/games/crossword/types";
import { BottomSheet } from "../../common/BottomSheet";

interface CrosswordCluesSheetProps {
  open: boolean;
  onClose: () => void;
  clues: CrosswordPublicClue[];
  activeClueId: string | null;
  playersById: Record<string, Player>;
  onSelectClue: (clueId: string) => void;
}

export function CrosswordCluesSheet({
  open,
  onClose,
  clues,
  activeClueId,
  playersById,
  onSelectClue
}: CrosswordCluesSheetProps) {
  const across = clues.filter((c) => c.direction === "across");
  const down = clues.filter((c) => c.direction === "down");

  const renderSection = (title: string, items: CrosswordPublicClue[]) => (
    <div>
      <p className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-[#FFD43B]">
        {title}
      </p>
      <div className="space-y-1.5">
        {items.map((clue) => {
          const isCurrent = clue.id === activeClueId;
          const claimant = clue.claimedBy ? playersById[clue.claimedBy] : null;
          return (
            <button
              key={clue.id}
              type="button"
              onClick={() => {
                onSelectClue(clue.id);
                onClose();
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left transition ${
                isCurrent
                  ? "bg-[#942EFF]/45 ring-2 ring-[#FFD43B]"
                  : clue.solved
                    ? "bg-[#12C879]/15"
                    : "bg-[#170B2B]/90 hover:bg-[#2B154C]"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-black text-[#FFD43B]">
                    {clue.number}
                    {clue.direction === "across" ? "A" : "D"}
                  </span>
                  <span className="text-xs font-semibold text-white">
                    {clue.clue}
                  </span>
                </div>
              </div>

              {clue.solved ? (
                <span
                  style={
                    claimant
                      ? { backgroundColor: `${claimant.color}33`, color: "#FFFFFF", borderColor: claimant.color }
                      : undefined
                  }
                  className="flex shrink-0 items-center gap-1 rounded-xl border border-[#12C879]/50 bg-[#12C879]/25 px-2 py-0.5 font-mono text-[11px] font-black text-[#6EE7B7]"
                >
                  <Check className="h-3 w-3" />
                  {clue.answer ?? `${clue.length}L`}
                </span>
              ) : (
                <span className="shrink-0 rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#7DD3FC]">
                  {clue.length}L
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <BottomSheet open={open} onClose={onClose} title="Crossword Clues">
      <div className="max-h-[60dvh] space-y-4 overflow-y-auto pr-1">
        {renderSection("Across", across)}
        {renderSection("Down", down)}
      </div>
    </BottomSheet>
  );
}
