import type { Player } from "@shared/engine";
import type { CrossplayMoveRecord } from "@shared/games/crossplay/types";
import { BottomSheet } from "../../common/BottomSheet";
import { Modal } from "../../common/Modal";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

interface BlankPickerModalProps {
  open: boolean;
  onClose: () => void;
  onPickLetter: (letter: string) => void;
}

export function BlankPickerModal({
  open,
  onClose,
  onPickLetter
}: BlankPickerModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Choose Wildcard Letter">
      <p className="mb-3 text-xs text-[#D8C9EA]">
        Pick any letter A–Z for your blank tile (0 pts):
      </p>
      <div className="grid grid-cols-7 gap-1.5">
        {ALPHABET.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => onPickLetter(ch)}
            className="crossplay-rack-tile flex h-9 items-center justify-center rounded-xl font-display text-sm font-black active:scale-95"
          >
            {ch}
          </button>
        ))}
      </div>
    </Modal>
  );
}

interface CrossplayInfoSheetProps {
  open: boolean;
  tab: "bag" | "history";
  onChangeTab: (tab: "bag" | "history") => void;
  onClose: () => void;
  bagCount: number;
  unseenLetterCounts: Record<string, number>;
  moveHistory: CrossplayMoveRecord[];
  playersById: Record<string, Player>;
  viewerId: string;
}

const TILE_ORDER = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I",
  "J", "K", "L", "M", "N", "O", "P", "Q", "R",
  "S", "T", "U", "V", "W", "X", "Y", "Z", "?"
];

export function CrossplayInfoSheet({
  open,
  tab,
  onChangeTab,
  onClose,
  bagCount,
  unseenLetterCounts,
  moveHistory,
  playersById,
  viewerId
}: CrossplayInfoSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={tab === "bag" ? `Unseen Tiles (${bagCount} in Bag)` : "Word History"}
    >
      <div className="mb-3 flex gap-2">
        <button
          type="button"
          onClick={() => onChangeTab("bag")}
          className={`flex-1 rounded-xl py-1.5 text-xs font-extrabold ${
            tab === "bag"
              ? "bg-[#942EFF] text-white"
              : "bg-white/10 text-[#D8C9EA]"
          }`}
        >
          Tile Counter ({bagCount} bag)
        </button>
        <button
          type="button"
          onClick={() => onChangeTab("history")}
          className={`flex-1 rounded-xl py-1.5 text-xs font-extrabold ${
            tab === "history"
              ? "bg-[#942EFF] text-white"
              : "bg-white/10 text-[#D8C9EA]"
          }`}
        >
          Move Log ({moveHistory.length})
        </button>
      </div>

      {tab === "bag" ? (
        <div className="space-y-2">
          <p className="text-[11px] text-[#D8C9EA]/85">
            Shows remaining unseen tiles across the bag and opponent racks:
          </p>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
            {TILE_ORDER.map((ch) => {
              const count = unseenLetterCounts[ch] ?? 0;
              return (
                <div
                  key={ch}
                  className={`flex items-center justify-between rounded-xl px-2 py-1.5 text-xs font-extrabold ${
                    count > 0
                      ? "bg-[#2C1252] text-white ring-1 ring-[#BD83FF]/30"
                      : "bg-[#170B2B]/70 text-white/30"
                  }`}
                >
                  <span className="font-display">
                    {ch === "?" ? "★" : ch}
                  </span>
                  <span className="text-[#FFD43B]">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="max-h-[50dvh] space-y-1.5 overflow-y-auto pr-1">
          {moveHistory.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#D8C9EA]/70">
              No moves played yet!
            </p>
          ) : (
            [...moveHistory].reverse().map((m) => {
              const pl = playersById[m.playerId];
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[#170B2B]/90 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-extrabold text-[#FFD43B]">
                      {m.playerId === viewerId ? "You" : pl?.name ?? "Player"}:
                    </span>{" "}
                    <span className="text-white">{m.summary}</span>
                  </div>
                  {m.points > 0 && (
                    <span className="shrink-0 rounded-lg bg-[#12C879]/25 px-2 py-0.5 font-mono font-black text-[#6EE7B7]">
                      +{m.points}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </BottomSheet>
  );
}
