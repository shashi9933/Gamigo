import { RefreshCw, RotateCcw, Send, Shuffle, SkipForward } from "lucide-react";
import type { CrossplayTile } from "@shared/games/crossplay/types";

interface CrossplayRackProps {
  rack: CrossplayTile[];
  stagedTileIds: Set<string>;
  selectedTileId: string | null;
  swapMode: boolean;
  swapIds: Set<string>;
  canAct: boolean;
  bagCount: number;
  previewScore: number | null;
  previewError: string | null;
  previewSweep: boolean;
  onSelectTile: (tile: CrossplayTile) => void;
  onRecallAll: () => void;
  onShuffle: () => void;
  onToggleSwapMode: () => void;
  onConfirmSwap: () => void;
  onPassTurn: () => void;
  onPlayWord: () => void;
}

export function CrossplayRack({
  rack,
  stagedTileIds,
  selectedTileId,
  swapMode,
  swapIds,
  canAct,
  bagCount,
  previewScore,
  previewError,
  previewSweep,
  onSelectTile,
  onRecallAll,
  onShuffle,
  onToggleSwapMode,
  onConfirmSwap,
  onPassTurn,
  onPlayWord
}: CrossplayRackProps) {
  const hasStaged = stagedTileIds.size > 0;
  const visibleRack = rack.filter((t) => !stagedTileIds.has(t.id));

  return (
    <div className="mx-auto w-full max-w-[min(98vw,520px)] space-y-1.5 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))]">
      {/* Live Play Preview / Status Banner */}
      {hasStaged && (
        <div className="flex justify-center">
          {previewScore !== null ? (
            <div className="rounded-full border border-[#34D399]/55 bg-[#064E3B]/90 px-3 py-0.5 text-[11px] font-black text-[#6EE7B7] shadow-lg">
              Ready: +{previewScore} pts {previewSweep ? "· 🔥 SWEEP BONUS!" : ""}
            </div>
          ) : (
            <div className="rounded-full border border-[#FB7185]/45 bg-[#4C0519]/90 px-3 py-0.5 text-[11px] font-bold text-[#FECDD3] shadow-lg">
              {previewError ?? "Keep placing tiles..."}
            </div>
          )}
        </div>
      )}

      {swapMode && (
        <div className="flex items-center justify-center gap-2">
          <span className="rounded-full bg-[#311258]/95 px-3 py-0.5 text-[11px] font-bold text-[#FFD43B]">
            Tap tiles to swap ({swapIds.size} selected)
          </span>
        </div>
      )}

      {/* 7-Tile Tray */}
      <div className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-[#1B0C35]/90 px-2 py-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.45)] backdrop-blur-md">
        {visibleRack.length === 0 ? (
          <span className="text-xs font-bold text-[#D8C9EA]/60">
            All tiles placed on board!
          </span>
        ) : (
          visibleRack.map((tile) => {
            const isSelected = selectedTileId === tile.id;
            const isSwapPicked = swapIds.has(tile.id);
            return (
              <button
                key={tile.id}
                type="button"
                draggable={canAct && !swapMode}
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/crossplay-tile", tile.id);
                }}
                disabled={!canAct}
                onClick={() => onSelectTile(tile)}
                className={`crossplay-rack-tile relative flex h-11 w-10 shrink-0 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-50 sm:h-12 sm:w-11 ${
                  isSelected
                    ? "-translate-y-1.5 ring-3 ring-[#FFD43B]"
                    : isSwapPicked
                      ? "-translate-y-1.5 ring-3 ring-[#38BDF8]"
                      : ""
                }`}
              >
                <span
                  className={`font-display text-lg font-black leading-none sm:text-xl ${
                    tile.letter === "?" ? "text-[#0284C7]" : "text-[#29160A]"
                  }`}
                >
                  {tile.letter === "?" ? "★" : tile.letter}
                </span>
                <span className="absolute bottom-1 right-1 text-[9px] font-black leading-none text-[#78350F]">
                  {tile.points}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Action Buttons Row */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!hasStaged}
            onClick={onRecallAll}
            title="Recall staged tiles"
            className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#2A124D]/95 px-2.5 py-2 text-[11px] font-extrabold text-white transition active:scale-95 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#7DD3FC]" />
            <span className="hidden min-[380px]:inline">Recall</span>
          </button>

          <button
            type="button"
            disabled={!canAct || visibleRack.length < 2}
            onClick={onShuffle}
            title="Shuffle tray"
            className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#2A124D]/95 px-2.5 py-2 text-[11px] font-extrabold text-white transition active:scale-95 disabled:opacity-40"
          >
            <Shuffle className="h-3.5 w-3.5 text-[#BD83FF]" />
          </button>

          <button
            type="button"
            disabled={!canAct || bagCount === 0}
            onClick={onToggleSwapMode}
            title="Swap tiles with bag"
            className={`flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-extrabold transition active:scale-95 disabled:opacity-40 ${
              swapMode
                ? "border-[#38BDF8] bg-[#0369A1] text-white"
                : "border-white/15 bg-[#2A124D]/95 text-white"
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span className="hidden sm:inline">{swapMode ? "Cancel" : "Swap"}</span>
          </button>

          <button
            type="button"
            disabled={!canAct}
            onClick={onPassTurn}
            title="Pass turn"
            className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#2A124D]/95 px-2.5 py-2 text-[11px] font-extrabold text-[#FFD43B] transition active:scale-95 disabled:opacity-40"
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Pass</span>
          </button>
        </div>

        {swapMode ? (
          <button
            type="button"
            disabled={!canAct || swapIds.size === 0}
            onClick={onConfirmSwap}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] px-4 py-2 text-xs font-black text-white shadow-lg transition active:scale-95 disabled:opacity-45"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Swap ({swapIds.size})</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!canAct || previewScore === null}
            onClick={onPlayWord}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition active:scale-95 disabled:opacity-45 ${
              previewScore !== null
                ? "bg-gradient-to-r from-[#12C879] to-[#00A86B] text-white shadow-[0_0_16px_rgba(18,200,121,0.5)]"
                : "bg-[#34145B] text-[#D8C9EA]"
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            <span>{previewScore !== null ? `Play (+${previewScore})` : "Play Word"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
