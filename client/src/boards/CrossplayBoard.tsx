import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Backpack, History, Sparkles, ZoomIn, ZoomOut } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { evaluateCrossplayMove } from "@shared/games/crossplay/engine";
import type {
  CrossplayPublicState,
  CrossplayTile,
  TilePlacementInput
} from "@shared/games/crossplay/types";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { WordleArena } from "../components/gameplay/wordle/WordleArena";
import { CrossplayBoardGrid } from "../components/gameplay/crossplay/CrossplayBoardGrid";
import { CrossplayRack } from "../components/gameplay/crossplay/CrossplayRack";
import {
  BlankPickerModal,
  CrossplayInfoSheet
} from "../components/gameplay/crossplay/CrossplayModals";
import "../theme/crossplay.css";

interface StagedTile extends TilePlacementInput {
  tile: CrossplayTile;
}

interface CrossplayBoardProps {
  state: CrossplayPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  unreadChat?: boolean;
  onOpenChat?: () => void;
  voice?: VoiceChatController;
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

export function CrossplayBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "cyber-cyan",
  onChangeBoardTheme,
  unreadChat = false,
  onOpenChat,
  voice,
  sendGameAction,
  send
}: CrossplayBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const meHost = Boolean(players.find((p) => p.id === viewerId)?.isHost);
  const isMyTurn = state.phase === "playing" && state.activeTurnPlayerId === viewerId;
  const playersById = useMemo(
    () => Object.fromEntries(players.map((p) => [p.id, p])),
    [players]
  );

  const [staged, setStaged] = useState<StagedTile[]>([]);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ r: number; c: number; dir: "H" | "V" } | null>(
    null
  );
  const [pendingBlank, setPendingBlank] = useState<{
    tile: CrossplayTile;
    r: number;
    c: number;
  } | null>(null);
  const [swapMode, setSwapMode] = useState(false);
  const [swapIds, setSwapIds] = useState<Set<string>>(new Set());
  const [zoomed, setZoomed] = useState(false);
  const [infoSheet, setInfoSheet] = useState<{
    open: boolean;
    tab: "bag" | "history";
  }>({ open: false, tab: "bag" });

  // Reset turn staging whenever turnNumber changes
  useEffect(() => {
    setStaged([]);
    setSelectedTileId(null);
    setCursor(null);
    setSwapMode(false);
    setSwapIds(new Set());
    setPendingBlank(null);
  }, [state.turnNumber]);

  // Turn chime when it becomes viewer's turn
  const prevTurnRef = useRef<string | null>(state.activeTurnPlayerId);
  useEffect(() => {
    if (
      state.phase === "playing" &&
      state.activeTurnPlayerId === viewerId &&
      prevTurnRef.current !== viewerId
    ) {
      playSound("turn");
      triggerHaptic(15);
    }
    prevTurnRef.current = state.activeTurnPlayerId;
  }, [state.activeTurnPlayerId, state.phase, viewerId]);

  const stagedTileIds = useMemo(
    () => new Set(staged.map((s) => s.tileId)),
    [staged]
  );

  // Local instant move evaluation + score preview
  const liveEval = useMemo(() => {
    if (staged.length === 0 || !state.config.showScorePreview) return null;
    return evaluateCrossplayMove(
      state.board,
      state.bonusGrid,
      state.size,
      state.myRack,
      staged.map(({ row, col, tileId, assignedLetter }) => ({
        row,
        col,
        tileId,
        assignedLetter
      })),
      state.config.dictionaryMode,
      state.config.sweepBonus
    );
  }, [
    staged,
    state.board,
    state.bonusGrid,
    state.config.dictionaryMode,
    state.config.showScorePreview,
    state.config.sweepBonus,
    state.myRack,
    state.size
  ]);

  const advanceCursorFrom = useCallback(
    (r: number, c: number, dir: "H" | "V", extraOccupiedIdx: number) => {
      let nr = r;
      let nc = c;
      while (nr < state.size && nc < state.size) {
        const idx = nr * state.size + nc;
        const hasBoardTile = state.board[idx] !== null;
        const hasStaged =
          idx === extraOccupiedIdx || staged.some((s) => s.row === nr && s.col === nc);
        if (!hasBoardTile && !hasStaged) {
          setCursor({ r: nr, c: nc, dir });
          return;
        }
        if (dir === "H") nc++;
        else nr++;
      }
      setCursor(null);
    },
    [staged, state.board, state.size]
  );

  const placeTileAt = useCallback(
    (tile: CrossplayTile, r: number, c: number, assignedLetter?: string) => {
      if (!isMyTurn) return;
      const idx = r * state.size + c;
      if (state.board[idx] !== null) return;
      if (staged.some((s) => s.row === r && s.col === c)) return;

      if (tile.letter === "?" && !assignedLetter) {
        setPendingBlank({ tile, r, c });
        return;
      }

      playSound("tile");
      triggerHaptic(10);
      setStaged((prev) => [
        ...prev,
        {
          row: r,
          col: c,
          tileId: tile.id,
          tile,
          ...(assignedLetter ? { assignedLetter } : {})
        }
      ]);
      setSelectedTileId(null);

      if (cursor && cursor.r === r && cursor.c === c) {
        advanceCursorFrom(r, c, cursor.dir, idx);
      }
    },
    [advanceCursorFrom, cursor, isMyTurn, staged, state.board, state.size]
  );

  const handleClickSquare = useCallback(
    (r: number, c: number) => {
      if (!isMyTurn) return;

      // If square holds a staged tile, tap recalls it to rack
      const existingStaged = staged.find((s) => s.row === r && s.col === c);
      if (existingStaged) {
        playSound("card");
        setStaged((prev) => prev.filter((s) => !(s.row === r && s.col === c)));
        setCursor({ r, c, dir: cursor?.dir ?? "H" });
        return;
      }

      if (state.board[r * state.size + c] !== null) return;

      // If a rack tile is currently selected, place it right here!
      if (selectedTileId) {
        const tile = state.myRack.find((t) => t.id === selectedTileId);
        if (tile) {
          placeTileAt(tile, r, c);
          return;
        }
      }

      // Otherwise set/toggle board placement cursor (H ↔ V)
      if (cursor && cursor.r === r && cursor.c === c) {
        setCursor({ r, c, dir: cursor.dir === "H" ? "V" : "H" });
      } else {
        setCursor({ r, c, dir: cursor?.dir ?? "H" });
      }
    },
    [cursor, isMyTurn, placeTileAt, selectedTileId, staged, state.board, state.myRack, state.size]
  );

  const handleSelectRackTile = useCallback(
    (tile: CrossplayTile) => {
      if (!isMyTurn) return;

      if (swapMode) {
        setSwapIds((prev) => {
          const next = new Set(prev);
          if (next.has(tile.id)) next.delete(tile.id);
          else next.add(tile.id);
          return next;
        });
        return;
      }

      // If a board cursor is active, snap this tile directly onto the cursor!
      if (cursor) {
        placeTileAt(tile, cursor.r, cursor.c);
        return;
      }

      setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
    },
    [cursor, isMyTurn, placeTileAt, swapMode]
  );

  const handleDropTileOnSquare = useCallback(
    (tileId: string, r: number, c: number) => {
      const tile = state.myRack.find((t) => t.id === tileId);
      if (tile) placeTileAt(tile, r, c);
    },
    [placeTileAt, state.myRack]
  );

  const handlePlayWord = useCallback(() => {
    if (!isMyTurn || staged.length === 0) return;
    playSound("chip");
    triggerHaptic(18);
    sendGameAction({
      type: "play_word",
      placements: staged.map(({ row, col, tileId, assignedLetter }) => ({
        row,
        col,
        tileId,
        ...(assignedLetter ? { assignedLetter } : {})
      }))
    });
  }, [isMyTurn, sendGameAction, staged]);

  // Physical keyboard support (A-Z places matching or blank tile at cursor)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey || !isMyTurn) return;

      if (e.key === "Escape") {
        setStaged([]);
        setSelectedTileId(null);
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        setStaged((prev) => {
          if (prev.length === 0) return prev;
          const last = prev[prev.length - 1]!;
          setCursor({ r: last.row, c: last.col, dir: cursor?.dir ?? "H" });
          return prev.slice(0, -1);
        });
        return;
      }
      if (e.key === "Enter") {
        if (liveEval?.ok) {
          e.preventDefault();
          handlePlayWord();
        }
        return;
      }
      if (e.key === " " && cursor) {
        e.preventDefault();
        setCursor({ ...cursor, dir: cursor.dir === "H" ? "V" : "H" });
        return;
      }

      const upper = e.key.toUpperCase();
      if (/^[A-Z]$/.test(upper) && cursor) {
        const available = state.myRack.filter((t) => !stagedTileIds.has(t.id));
        const exact = available.find((t) => t.letter === upper);
        if (exact) {
          placeTileAt(exact, cursor.r, cursor.c);
        } else {
          const blank = available.find((t) => t.letter === "?");
          if (blank) {
            placeTileAt(blank, cursor.r, cursor.c, upper);
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cursor,
    handlePlayWord,
    isMyTurn,
    liveEval,
    placeTileAt,
    stagedTileIds,
    state.myRack
  ]);

  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? playersById[winnerId] : null;

  return (
    <WordleArena boardTheme={boardTheme}>
      {/* Top Scorecards + Bag / History / Zoom Controls */}
      <div className="relative z-10 space-y-1 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 text-[11px]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setInfoSheet({ open: true, tab: "bag" })}
              className="flex items-center gap-1 rounded-full bg-[#34145B]/95 px-2.5 py-0.5 font-extrabold text-white ring-1 ring-[#7DD3FC]/35 active:scale-95"
            >
              <Backpack className="h-3 w-3 text-[#FFD43B]" />
              <span>Bag {state.bagCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setInfoSheet({ open: true, tab: "history" })}
              className="flex items-center gap-1 rounded-full bg-[#34145B]/95 px-2.5 py-0.5 font-extrabold text-[#D8C9EA] ring-1 ring-[#BD83FF]/35 active:scale-95"
            >
              <History className="h-3 w-3 text-[#7DD3FC]" />
              <span>Plays</span>
            </button>

            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 font-extrabold ring-1 active:scale-95 ${
                zoomed
                  ? "bg-[#0EA5E9] text-white ring-[#7DD3FC]"
                  : "bg-[#34145B]/95 text-[#D8C9EA] ring-white/20"
              }`}
            >
              {zoomed ? <ZoomOut className="h-3 w-3" /> : <ZoomIn className="h-3 w-3" />}
              <span>{zoomed ? "Fit" : "Zoom"}</span>
            </button>
          </div>

          {state.finalRoundActive && (
            <span className="animate-pulse rounded-full bg-[#FF304D]/25 px-2 py-0.5 text-[10px] font-black text-[#FDA4AF] ring-1 ring-[#FF304D]/50">
              FINAL TURN
            </span>
          )}
        </div>

        {/* Player Score Pills */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-2.5 pb-0.5">
          {state.playerOrder.map((pid) => {
            const pl = playersById[pid];
            const ps = state.players[pid];
            if (!pl || !ps) return null;
            const active = state.phase === "playing" && state.activeTurnPlayerId === pid;
            return (
              <div
                key={pid}
                className={`flex shrink-0 items-center gap-1.5 rounded-2xl border px-2.5 py-1 backdrop-blur-md transition ${
                  active
                    ? "border-[#FFD43B] bg-[#361666]/95 ring-2 ring-[#FFD43B]/45"
                    : "border-white/15 bg-[#1B0C35]/85 opacity-85"
                }`}
              >
                <img
                  src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
                  alt={pl.name}
                  className="h-6 w-6 rounded-full object-cover"
                />
                <div className="leading-tight">
                  <div className="flex items-center gap-1">
                    <span className="max-w-[70px] truncate text-[11px] font-extrabold text-white">
                      {pid === viewerId ? "You" : pl.name}
                    </span>
                    {active && (
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#12C879]" />
                    )}
                  </div>
                  <div className="text-[10px] font-bold text-[#7DD3FC]">
                    {ps.wordsPlayed} words
                    {ps.bestWord ? ` · ${ps.bestWord}` : ""}
                  </div>
                </div>
                <span className="ml-1 rounded-xl bg-white/10 px-2 py-0.5 font-display text-sm font-black text-[#FFD43B]">
                  {ps.score}
                </span>
              </div>
            );
          })}

          {state.lastEvent && (
            <div className="ml-auto hidden max-w-[230px] items-center gap-1 truncate rounded-full bg-[#1B0B36]/85 px-2.5 py-1 text-[10px] font-bold text-[#6EE7B7] ring-1 ring-white/15 md:flex">
              <Sparkles className="h-3 w-3 shrink-0 text-[#FFD43B]" />
              <span className="truncate">{state.lastEvent}</span>
            </div>
          )}
        </div>
      </div>

      {/* Center 15x15 (or 11x11 Blitz) Board */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-1.5 py-1">
        <CrossplayBoardGrid
          size={state.size}
          bonusGrid={state.bonusGrid}
          board={state.board}
          staged={staged}
          lastMoveCells={state.lastMoveCells}
          cursor={cursor}
          zoomed={zoomed}
          canInteract={isMyTurn}
          boardTheme={boardTheme}
          onClickSquare={handleClickSquare}
          onDropTileOnSquare={handleDropTileOnSquare}
        />

        {!isMyTurn && state.phase === "playing" && (
          <div className="mt-1 rounded-full border border-[#FFD43B]/35 bg-[#1B0C35]/90 px-3 py-0.5 text-[11px] font-bold text-[#FFD43B]">
            {playersById[state.activeTurnPlayerId ?? ""]?.name ?? "Opponent"} is thinking...
          </div>
        )}
      </div>

      {/* Bottom 7-Tile Tray + Actions */}
      <div className="relative z-20 bg-gradient-to-t from-[#140726] via-[#140726]/88 to-transparent pt-1">
        <CrossplayRack
          rack={state.myRack}
          stagedTileIds={stagedTileIds}
          selectedTileId={selectedTileId}
          swapMode={swapMode}
          swapIds={swapIds}
          canAct={isMyTurn}
          bagCount={state.bagCount}
          previewScore={liveEval?.ok ? liveEval.totalPoints : null}
          previewError={liveEval && !liveEval.ok ? liveEval.error : null}
          previewSweep={Boolean(liveEval?.ok && liveEval.sweepApplied)}
          onSelectTile={handleSelectRackTile}
          onRecallAll={() => {
            playSound("card");
            setStaged([]);
            setSelectedTileId(null);
          }}
          onShuffle={() => {
            playSound("card");
            sendGameAction({ type: "shuffle_rack" });
          }}
          onToggleSwapMode={() => {
            setStaged([]);
            setSelectedTileId(null);
            setSwapIds(new Set());
            setSwapMode((v) => !v);
          }}
          onConfirmSwap={() => {
            if (swapIds.size === 0) return;
            playSound("card");
            sendGameAction({ type: "swap_tiles", tileIds: Array.from(swapIds) });
            setSwapMode(false);
            setSwapIds(new Set());
          }}
          onPassTurn={() => {
            setStaged([]);
            sendGameAction({ type: "pass_turn" });
          }}
          onPlayWord={handlePlayWord}
        />
      </div>

      <BlankPickerModal
        open={Boolean(pendingBlank)}
        onClose={() => setPendingBlank(null)}
        onPickLetter={(ch) => {
          if (!pendingBlank) return;
          const target = pendingBlank;
          setPendingBlank(null);
          placeTileAt(target.tile, target.r, target.c, ch);
        }}
      />

      <CrossplayInfoSheet
        open={infoSheet.open}
        tab={infoSheet.tab}
        onChangeTab={(tab) => setInfoSheet((s) => ({ ...s, tab }))}
        onClose={() => setInfoSheet((s) => ({ ...s, open: false }))}
        bagCount={state.bagCount}
        unseenLetterCounts={state.unseenLetterCounts}
        moveHistory={state.moveHistory}
        playersById={playersById}
        viewerId={viewerId}
      />

      <GameResultModal
        open={state.phase === "match_over"}
        title="Crossplay Champion!"
        winnerName={winnerPlayer?.name ?? "Match Complete"}
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl)
            : "/assets/avatars/avatar-default.jpg"
        }
        subtitle={state.lastEvent ?? "Final scores tallied!"}
        isHost={meHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
        extraContent={
          <div className="space-y-1.5 rounded-2xl bg-[#170B2B]/85 p-2.5 text-left text-xs">
            {[...state.playerOrder]
              .sort((a, b) => (state.players[b]?.score ?? 0) - (state.players[a]?.score ?? 0))
              .map((pid, idx) => {
                const pl = playersById[pid];
                const ps = state.players[pid];
                if (!pl || !ps) return null;
                return (
                  <div key={pid} className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-white">
                      #{idx + 1} {pid === viewerId ? "You" : pl.name}
                    </span>
                    <span className="font-mono font-black text-[#FFD43B]">
                      {ps.score} pts{ps.bestWord ? ` · ${ps.bestWord} (${ps.bestWordScore})` : ""}
                    </span>
                  </div>
                );
              })}
          </div>
        }
      />
    </WordleArena>
  );
}
