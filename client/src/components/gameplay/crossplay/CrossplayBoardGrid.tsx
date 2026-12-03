import { memo, useMemo, type CSSProperties } from "react";
import { ArrowDown, ArrowRight, Star } from "lucide-react";
import type { BoardThemeSpec } from "../../../utils/boardThemes";
import type {
  BonusSquare,
  CrossplayTile,
  PlacedTile,
  TilePlacementInput
} from "@shared/games/crossplay/types";

interface StagedItem extends TilePlacementInput {
  tile: CrossplayTile;
}

interface CrossplayBoardGridProps {
  size: number;
  bonusGrid: BonusSquare[];
  board: (PlacedTile | null)[];
  staged: StagedItem[];
  lastMoveCells: number[];
  cursor: { r: number; c: number; dir: "H" | "V" } | null;
  zoomed: boolean;
  canInteract: boolean;
  boardTheme: BoardThemeSpec;
  onClickSquare: (r: number, c: number) => void;
  onDropTileOnSquare: (tileId: string, r: number, c: number) => void;
}

const BONUS_STYLES: Record<
  BonusSquare,
  { label: string; cls: string }
> = {
  NONE: { label: "", cls: "bg-[#1A1033]/85 border border-white/10" },
  START: {
    label: "★",
    cls: "bg-gradient-to-br from-[#FFE066] to-[#F59E0B] border border-[#FFF3B0] text-[#451A03]"
  },
  DL: {
    label: "2L",
    cls: "bg-[#0284C7]/90 border border-[#7DD3FC]/55 text-white"
  },
  TL: {
    label: "3L",
    cls: "bg-[#4F46E5]/95 border border-[#A5B4FC]/60 text-white"
  },
  DW: {
    label: "2W",
    cls: "bg-[#EA580C]/90 border border-[#FDBA74]/60 text-white"
  },
  TW: {
    label: "3W",
    cls: "bg-[#E11D48]/95 border border-[#FDA4AF]/65 text-white"
  }
};

interface CrossplaySquareProps {
  r: number;
  c: number;
  bonus: BonusSquare;
  placed: PlacedTile | null;
  stagedItem: StagedItem | undefined;
  isLastMove: boolean;
  cursorDir: "H" | "V" | null;
  canInteract: boolean;
  onClickSquare: (r: number, c: number) => void;
  onDropTileOnSquare: (tileId: string, r: number, c: number) => void;
}

const CrossplaySquare = memo(function CrossplaySquare({
  r,
  c,
  bonus,
  placed,
  stagedItem,
  isLastMove,
  cursorDir,
  canInteract,
  onClickSquare,
  onDropTileOnSquare
}: CrossplaySquareProps) {
  if (placed) {
    return (
      <div
        className={`crossplay-square crossplay-tile-chip ${
          isLastMove ? "ring-2 ring-[#FFD43B] shadow-[0_0_10px_rgba(255,212,59,0.55)]" : ""
        }`}
      >
        <span
          style={{ fontSize: "calc(var(--cp-cell) * 0.5)" }}
          className={`font-display font-black leading-none ${
            placed.isBlank ? "text-[#0284C7]" : "text-[#29160A]"
          }`}
        >
          {placed.letter}
        </span>
        <span
          className={`crossplay-tile-pts ${
            placed.isBlank ? "text-[#0284C7]" : "text-[#78350F]"
          }`}
        >
          {placed.points}
        </span>
      </div>
    );
  }

  if (stagedItem) {
    const letter = stagedItem.assignedLetter ?? stagedItem.tile.letter;
    const pts = stagedItem.tile.letter === "?" ? 0 : stagedItem.tile.points;
    return (
      <button
        type="button"
        disabled={!canInteract}
        onClick={() => onClickSquare(r, c)}
        title="Tap to return tile to tray"
        className="crossplay-square crossplay-tile-staged animate-cp-pop active:scale-95"
      >
        <span
          style={{ fontSize: "calc(var(--cp-cell) * 0.5)" }}
          className="font-display font-black leading-none"
        >
          {letter}
        </span>
        <span className="crossplay-tile-pts text-[#0369A1]">{pts}</span>
      </button>
    );
  }

  const spec = BONUS_STYLES[bonus];
  return (
    <button
      type="button"
      disabled={!canInteract}
      onClick={() => onClickSquare(r, c)}
      onDragOver={(e) => {
        if (canInteract) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (!canInteract) return;
        const tileId = e.dataTransfer.getData("text/crossplay-tile");
        if (tileId) onDropTileOnSquare(tileId, r, c);
      }}
      className={`crossplay-square ${spec.cls} ${
        cursorDir
          ? "ring-2 ring-[#FFD43B] brightness-125 shadow-[0_0_12px_rgba(255,212,59,0.6)]"
          : ""
      }`}
    >
      {cursorDir ? (
        cursorDir === "H" ? (
          <ArrowRight className="h-[60%] w-[60%] text-[#FFD43B]" />
        ) : (
          <ArrowDown className="h-[60%] w-[60%] text-[#FFD43B]" />
        )
      ) : bonus === "START" ? (
        <Star className="h-[58%] w-[58%] fill-[#451A03] text-[#451A03]" />
      ) : (
        spec.label && (
          <span
            style={{ fontSize: "calc(var(--cp-cell) * 0.34)" }}
            className="font-display font-black tracking-tighter"
          >
            {spec.label}
          </span>
        )
      )}
    </button>
  );
});

export function CrossplayBoardGrid({
  size,
  bonusGrid,
  board,
  staged,
  lastMoveCells,
  cursor,
  zoomed,
  canInteract,
  boardTheme,
  onClickSquare,
  onDropTileOnSquare
}: CrossplayBoardGridProps) {
  const stagedByIdx = useMemo(() => {
    const map = new Map<number, StagedItem>();
    for (const s of staged) {
      map.set(s.row * size + s.col, s);
    }
    return map;
  }, [staged, size]);

  const lastMoveSet = useMemo(() => new Set(lastMoveCells), [lastMoveCells]);

  return (
    <div
      style={{
        backgroundColor: boardTheme.boardFrameBg,
        border: `2px solid ${boardTheme.boardFrameBorder}`,
        boxShadow: boardTheme.boardFrameGlow
      }}
      className={`crossplay-board-shell gm-board-contain mx-auto max-w-full ${
        zoomed ? "max-h-[54dvh] w-full overflow-auto" : "w-fit overflow-hidden"
      }`}
    >
      <div
        style={{ "--cp-size": size } as CSSProperties}
        className={`crossplay-grid-matrix ${zoomed ? "crossplay-grid-zoomed" : ""}`}
      >
        {bonusGrid.map((bonus, idx) => {
          const r = Math.floor(idx / size);
          const c = idx % size;
          return (
            <CrossplaySquare
              key={idx}
              r={r}
              c={c}
              bonus={bonus}
              placed={board[idx] ?? null}
              stagedItem={stagedByIdx.get(idx)}
              isLastMove={lastMoveSet.has(idx)}
              cursorDir={cursor?.r === r && cursor?.c === c ? cursor.dir : null}
              canInteract={canInteract}
              onClickSquare={onClickSquare}
              onDropTileOnSquare={onDropTileOnSquare}
            />
          );
        })}
      </div>
    </div>
  );
}
