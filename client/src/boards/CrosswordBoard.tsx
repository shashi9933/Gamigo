import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flame, Sparkles } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type {
  ClueDirection,
  CrosswordPublicClue,
  CrosswordPublicState
} from "@shared/games/crossword/types";
import type { ThemeId } from "../utils/profile";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { SoundEmoteDock } from "../components/gameplay/shared/SoundEmoteDock";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { WordleArena } from "../components/gameplay/wordle/WordleArena";
import { CrosswordGrid } from "../components/gameplay/crossword/CrosswordGrid";
import { CrosswordClueBar } from "../components/gameplay/crossword/CrosswordClueBar";
import { CrosswordCluesSheet } from "../components/gameplay/crossword/CrosswordCluesSheet";
import { CrosswordKeyboard } from "../components/gameplay/crossword/CrosswordKeyboard";
import "../theme/crossword.css";

interface CrosswordBoardProps {
  state: CrosswordPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  theme: ThemeId;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  unreadChat?: boolean;
  onOpenChat?: () => void;
  voice?: VoiceChatController;
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

function getClueCells(clue: CrosswordPublicClue): Array<{ r: number; c: number }> {
  const cells: Array<{ r: number; c: number }> = [];
  for (let i = 0; i < clue.length; i++) {
    cells.push({
      r: clue.direction === "across" ? clue.row : clue.row + i,
      c: clue.direction === "across" ? clue.col + i : clue.col
    });
  }
  return cells;
}

function clueCoversCell(clue: CrosswordPublicClue, r: number, c: number): boolean {
  if (clue.direction === "across") {
    return r === clue.row && c >= clue.col && c < clue.col + clue.length;
  }
  return c === clue.col && r >= clue.row && r < clue.row + clue.length;
}

export function CrosswordBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  theme,
  boardThemeId = "cyber-cyan",
  onChangeBoardTheme,
  unreadChat = false,
  onOpenChat,
  voice,
  sendGameAction,
  send
}: CrosswordBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const highContrast = theme === "high-contrast";
  const meHost = Boolean(players.find((p) => p.id === viewerId)?.isHost);
  const myState = state.players[viewerId];
  const isCoop = state.config.mode === "coop";
  const isRace = state.config.mode === "race";
  const isDuel = state.config.mode === "duel";

  const playersById = useMemo(
    () => Object.fromEntries(players.map((p) => [p.id, p])),
    [players]
  );

  const canAct =
    state.phase === "playing" &&
    Boolean(myState) &&
    !myState?.finished &&
    (!isDuel || state.activeTurnPlayerId === viewerId);

  const [draftGrid, setDraftGrid] = useState<string[]>(() => [...state.boardLayout]);
  const [draftPencil, setDraftPencil] = useState<boolean[]>(() =>
    new Array<boolean>(state.size * state.size).fill(false)
  );
  const [pencilMode, setPencilMode] = useState(false);
  const [cluesOpen, setCluesOpen] = useState(false);
  const [direction, setDirection] = useState<ClueDirection>("across");
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number }>(() => {
    const first = state.clues[0];
    return first ? { r: first.row, c: first.col } : { r: 0, c: 0 };
  });
  const [activeWrongKeys, setActiveWrongKeys] = useState<Set<string>>(new Set());

  // Reset local draft & initial cursor whenever round or puzzle changes
  useEffect(() => {
    setDraftGrid([...state.boardLayout]);
    setDraftPencil(new Array<boolean>(state.size * state.size).fill(false));
    setActiveWrongKeys(new Set());
    const first = state.clues[0];
    if (first) {
      setSelectedCell({ r: first.row, c: first.col });
      setDirection(first.direction);
    }
  }, [state.puzzleId, state.roundNumber, state.size]);

  // Server authoritative grid & locked mask
  const serverGrid = isRace
    ? myState?.privateGrid ?? state.boardLayout
    : state.sharedGrid;

  const lockedMask = useMemo(() => {
    const mask = new Array<boolean>(state.size * state.size).fill(false);
    if (isCoop) {
      for (let i = 0; i < mask.length; i++) {
        if (state.cellOwners[i] !== null) mask[i] = true;
      }
      return mask;
    }
    for (let i = 0; i < mask.length; i++) {
      const ch = serverGrid[i];
      if (ch && ch !== "." && ch !== "#") mask[i] = true;
    }
    return mask;
  }, [isCoop, serverGrid, state.cellOwners, state.size]);

  // Effective display grid combining server locks + client snappy draft
  const displayGrid = useMemo(() => {
    if (isCoop) {
      return state.sharedGrid;
    }
    return state.boardLayout.map((base, idx) => {
      if (base === "#") return "#";
      if (lockedMask[idx]) return serverGrid[idx] ?? ".";
      return draftGrid[idx] ?? ".";
    });
  }, [draftGrid, isCoop, lockedMask, serverGrid, state.boardLayout]);

  const displayPencil = useMemo(() => {
    if (isCoop) return state.sharedPencil;
    return draftPencil;
  }, [draftPencil, isCoop, state.sharedPencil]);

  // Resolve active clue from selectedCell + preferred direction
  const activeClue = useMemo(() => {
    const matching = state.clues.filter((cl) =>
      clueCoversCell(cl, selectedCell.r, selectedCell.c)
    );
    return (
      matching.find((cl) => cl.direction === direction) ??
      matching[0] ??
      state.clues[0] ??
      null
    );
  }, [direction, selectedCell.c, selectedCell.r, state.clues]);

  // Trigger audio + temporary wrong cell shake on new server feedback
  const prevFeedbackTsRef = useRef<number>(0);
  useEffect(() => {
    const fb = myState?.lastFeedback;
    if (!fb || fb.timestamp === prevFeedbackTsRef.current) return;
    prevFeedbackTsRef.current = fb.timestamp;
    if (fb.wrongCells.length > 0) {
      playSound("error");
      triggerHaptic(30);
      setActiveWrongKeys(new Set(fb.wrongCells));
      const t = window.setTimeout(() => setActiveWrongKeys(new Set()), 950);
      return () => window.clearTimeout(t);
    } else {
      playSound("tile");
    }
  }, [myState?.lastFeedback]);

  // Play happy chime + auto-jump to next unsolved clue when solved count increases
  const solvedCluesCount = useMemo(
    () => state.clues.filter((c) => c.solved).length,
    [state.clues]
  );
  const prevSolvedCountRef = useRef<number>(solvedCluesCount);
  useEffect(() => {
    if (solvedCluesCount > prevSolvedCountRef.current) {
      playSound(solvedCluesCount >= state.clues.length ? "win" : "chip");
      triggerHaptic(22);

      // If active clue just got solved, smoothly advance cursor to next unsolved clue
      if (activeClue?.solved) {
        const nextUnsolved = state.clues.find((c) => !c.solved);
        if (nextUnsolved) {
          setDirection(nextUnsolved.direction);
          setSelectedCell({ r: nextUnsolved.row, c: nextUnsolved.col });
        }
      }
    }
    prevSolvedCountRef.current = solvedCluesCount;
  }, [activeClue?.solved, solvedCluesCount, state.clues]);

  const jumpToClue = useCallback(
    (clue: CrosswordPublicClue) => {
      setDirection(clue.direction);
      const cells = getClueCells(clue);
      const firstEmpty = cells.find(({ r, c }) => {
        const idx = r * state.size + c;
        const ch = displayGrid[idx];
        return !lockedMask[idx] && (!ch || ch === ".");
      });
      const firstUnlocked = cells.find(({ r, c }) => !lockedMask[r * state.size + c]);
      const target = firstEmpty ?? firstUnlocked ?? cells[0]!;
      setSelectedCell(target);
    },
    [displayGrid, lockedMask, state.size]
  );

  const cycleClue = useCallback(
    (delta: 1 | -1) => {
      if (state.clues.length === 0) return;
      const curIdx = activeClue
        ? state.clues.findIndex((c) => c.id === activeClue.id)
        : 0;
      const len = state.clues.length;
      // Prefer next unsolved clue if available
      for (let step = 1; step <= len; step++) {
        const candidate = state.clues[(curIdx + delta * step + len * 2) % len]!;
        if (!candidate.solved) {
          jumpToClue(candidate);
          return;
        }
      }
      jumpToClue(state.clues[(curIdx + delta + len) % len]!);
    },
    [activeClue, jumpToClue, state.clues]
  );

  const handleSelectCell = useCallback(
    (r: number, c: number) => {
      const idx = r * state.size + c;
      if (state.boardLayout[idx] === "#") return;
      const covering = state.clues.filter((cl) => clueCoversCell(cl, r, c));
      if (r === selectedCell.r && c === selectedCell.c && covering.length > 1) {
        const nextDir: ClueDirection = direction === "across" ? "down" : "across";
        setDirection(nextDir);
        return;
      }
      if (!covering.some((cl) => cl.direction === direction) && covering[0]) {
        setDirection(covering[0].direction);
      }
      setSelectedCell({ r, c });
    },
    [direction, selectedCell.c, selectedCell.r, state.boardLayout, state.clues, state.size]
  );

  const flipDirection = useCallback(() => {
    const covering = state.clues.filter((cl) =>
      clueCoversCell(cl, selectedCell.r, selectedCell.c)
    );
    if (covering.length > 1) {
      setDirection((d) => (d === "across" ? "down" : "across"));
    }
  }, [selectedCell.c, selectedCell.r, state.clues]);

  const buildClueLetters = useCallback(
    (clue: CrosswordPublicClue, overrideIdx?: number, overrideChar?: string) => {
      return getClueCells(clue)
        .map(({ r, c }) => {
          const idx = r * state.size + c;
          if (overrideIdx !== undefined && idx === overrideIdx) return overrideChar ?? "";
          const ch = displayGrid[idx];
          return ch && ch !== "." && ch !== "#" ? ch : "";
        })
        .join("");
    },
    [displayGrid, state.size]
  );

  const activeClueLetters = useMemo(
    () => (activeClue ? buildClueLetters(activeClue) : ""),
    [activeClue, buildClueLetters]
  );
  const canSubmitActive =
    Boolean(activeClue) &&
    !activeClue?.solved &&
    activeClueLetters.length === activeClue?.length;

  const handleSubmitActive = useCallback(() => {
    if (!canAct || !activeClue || activeClue.solved) return;
    if (activeClueLetters.length !== activeClue.length) return;
    playSound("tile");
    triggerHaptic(14);
    sendGameAction({
      type: "submit_clue",
      clueId: activeClue.id,
      letters: activeClueLetters
    });
  }, [activeClue, activeClueLetters, canAct, sendGameAction]);

  const handleCheckActive = useCallback(() => {
    if (!canAct || !activeClue || activeClue.solved) return;
    if (activeClueLetters.length !== activeClue.length) return;
    sendGameAction({
      type: "check_clue",
      clueId: activeClue.id,
      letters: activeClueLetters
    });
  }, [activeClue, activeClueLetters, canAct, sendGameAction]);

  const handleHintLetter = useCallback(() => {
    if (!canAct || !activeClue || activeClue.solved) return;
    const cells = getClueCells(activeClue);
    let slot = cells.findIndex(
      ({ r, c }) => r === selectedCell.r && c === selectedCell.c
    );
    if (slot < 0) slot = 0;
    playSound("chip");
    triggerHaptic(15);
    sendGameAction({
      type: "hint_letter",
      clueId: activeClue.id,
      index: slot
    });
  }, [activeClue, canAct, selectedCell.c, selectedCell.r, sendGameAction]);

  const handleKey = useCallback(
    (key: string) => {
      if (!canAct || !activeClue) return;

      if (key === "ENTER") {
        handleSubmitActive();
        return;
      }

      const cells = getClueCells(activeClue);
      let cursorPos = cells.findIndex(
        ({ r, c }) => r === selectedCell.r && c === selectedCell.c
      );
      if (cursorPos < 0) cursorPos = 0;

      if (key === "BACK" || key === "BACKSPACE") {
        const curCell = cells[cursorPos]!;
        const curIdx = curCell.r * state.size + curCell.c;
        const curHasDraft =
          !lockedMask[curIdx] && displayGrid[curIdx] && displayGrid[curIdx] !== ".";

        let clearCell = curCell;
        if (!curHasDraft) {
          // Step backwards to previous unlocked cell
          for (let p = cursorPos - 1; p >= 0; p--) {
            const prev = cells[p]!;
            const pIdx = prev.r * state.size + prev.c;
            if (!lockedMask[pIdx]) {
              clearCell = prev;
              setSelectedCell(prev);
              break;
            }
          }
        }
        const clearIdx = clearCell.r * state.size + clearCell.c;
        if (!lockedMask[clearIdx]) {
          if (isCoop) {
            sendGameAction({
              type: "set_cell",
              row: clearCell.r,
              col: clearCell.c,
              letter: "",
              pencil: false
            });
          } else {
            setDraftGrid((g) => {
              const next = [...g];
              next[clearIdx] = ".";
              return next;
            });
            setDraftPencil((p) => {
              const next = [...p];
              next[clearIdx] = false;
              return next;
            });
          }
        }
        return;
      }

      if (/^[A-Z]$/.test(key)) {
        // Find target cell: current if unlocked, else next unlocked in active clue
        let targetPos = cursorPos;
        if (lockedMask[cells[targetPos]!.r * state.size + cells[targetPos]!.c]) {
          const nextFree = cells.findIndex(
            ({ r, c }, idx) => idx > cursorPos && !lockedMask[r * state.size + c]
          );
          if (nextFree === -1) return;
          targetPos = nextFree;
        }
        const target = cells[targetPos]!;
        const targetIdx = target.r * state.size + target.c;

        playSound("tile");
        if (isCoop) {
          sendGameAction({
            type: "set_cell",
            row: target.r,
            col: target.c,
            letter: key,
            pencil: pencilMode
          });
        } else {
          setDraftGrid((g) => {
            const next = [...g];
            next[targetIdx] = key;
            return next;
          });
          setDraftPencil((p) => {
            const next = [...p];
            next[targetIdx] = pencilMode;
            return next;
          });
        }

        // Advance cursor to next unlocked empty slot (or next unlocked slot)
        let nextPos = cells.findIndex(({ r, c }, idx) => {
          if (idx <= targetPos) return false;
          const cIdx = r * state.size + c;
          return !lockedMask[cIdx] && (!displayGrid[cIdx] || displayGrid[cIdx] === ".");
        });
        if (nextPos === -1) {
          nextPos = cells.findIndex(
            ({ r, c }, idx) => idx > targetPos && !lockedMask[r * state.size + c]
          );
        }
        if (nextPos !== -1) {
          setSelectedCell(cells[nextPos]!);
        }

        // Smart Auto-Check submit in non-coop modes when active clue is now completely filled in ink
        if (!isCoop && !pencilMode && state.config.autoCheck && !activeClue.solved) {
          const filledWord = buildClueLetters(activeClue, targetIdx, key);
          if (filledWord.length === activeClue.length) {
            sendGameAction({
              type: "submit_clue",
              clueId: activeClue.id,
              letters: filledWord
            });
          }
        }
      }
    },
    [
      activeClue,
      buildClueLetters,
      canAct,
      displayGrid,
      handleSubmitActive,
      isCoop,
      lockedMask,
      pencilMode,
      selectedCell.c,
      selectedCell.r,
      sendGameAction,
      state.config.autoCheck,
      state.size
    ]
  );

  // Physical Keyboard Bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Tab") {
        e.preventDefault();
        cycleClue(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        flipDirection();
        return;
      }
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const dr = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        const dc = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        let nr = selectedCell.r + dr;
        let nc = selectedCell.c + dc;
        while (nr >= 0 && nr < state.size && nc >= 0 && nc < state.size) {
          if (state.boardLayout[nr * state.size + nc] !== "#") {
            handleSelectCell(nr, nc);
            break;
          }
          nr += dr;
          nc += dc;
        }
        return;
      }

      const upper = e.key.toUpperCase();
      if (upper === "ENTER" || upper === "BACKSPACE" || /^[A-Z]$/.test(upper)) {
        e.preventDefault();
        handleKey(upper);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cycleClue,
    flipDirection,
    handleKey,
    handleSelectCell,
    selectedCell.c,
    selectedCell.r,
    state.boardLayout,
    state.size
  ]);

  const revealedSet = useMemo(
    () => new Set(myState?.revealedCells ?? []),
    [myState?.revealedCells]
  );

  const hintsRemaining = Math.max(
    0,
    state.config.hintsAllowed - (myState?.hintsUsed ?? 0)
  );

  const winnerId = state.roundWinnerIds[0] ?? state.matchWinnerIds[0] ?? null;
  const winnerPlayer = winnerId ? playersById[winnerId] : null;
  const modeLabel =
    state.config.mode === "claim"
      ? "CLAIM"
      : state.config.mode === "coop"
        ? "CO-OP"
        : state.config.mode === "duel"
          ? "DUEL"
          : "RACE";

  return (
    <WordleArena boardTheme={boardTheme}>
      {/* Top Info + Player Score/Progress Strip */}
      <div className="relative z-10 space-y-1.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#34145B]/95 px-2.5 py-0.5 font-display font-bold text-white ring-1 ring-[#7DD3FC]/40">
              {state.puzzleTitle} · {state.size}×{state.size}
            </span>
            <span className="rounded-full bg-gradient-to-r from-[#06B6D4]/30 to-[#3B82F6]/30 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#7DD3FC] ring-1 ring-[#7DD3FC]/35">
              {modeLabel}
            </span>
            {state.config.bestOf > 1 && (
              <span className="rounded-full bg-[#942EFF]/35 px-2 py-0.5 text-[10px] font-extrabold text-[#FFD43B]">
                R{state.roundNumber}/{state.config.bestOf}
              </span>
            )}
          </div>

          {state.lastEvent && (
            <div className="flex max-w-[230px] items-center gap-1 truncate rounded-full bg-[#1B0B36]/85 px-2.5 py-0.5 text-[10px] font-bold text-[#FFD43B] ring-1 ring-[#FFD43B]/25">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="truncate">{state.lastEvent}</span>
            </div>
          )}
        </div>

        {/* Live Players Strip */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 pb-0.5">
          {state.playerOrder.map((pid) => {
            const pl = playersById[pid];
            const ps = state.players[pid];
            if (!pl || !ps) return null;
            const isTurn = isDuel && state.activeTurnPlayerId === pid;
            const isMe = pid === viewerId;
            return (
              <div
                key={pid}
                style={{
                  borderColor: isTurn ? "#FFD43B" : `${pl.color}66`
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border bg-[#1B0C35]/88 px-2 py-0.5 shadow-md backdrop-blur-md transition ${
                  isTurn ? "ring-2 ring-[#FFD43B]/70" : ""
                }`}
              >
                <span
                  style={{ backgroundColor: pl.color }}
                  className="h-2 w-2 shrink-0 rounded-full"
                />
                <img
                  src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
                  alt={pl.name}
                  className="h-5 w-5 rounded-full object-cover"
                />
                <span className="max-w-[68px] truncate text-[10.5px] font-bold text-white">
                  {isMe ? "You" : pl.name}
                </span>
                <span className="rounded-full bg-white/10 px-1.5 py-0.2 text-[10px] font-black text-[#6EE7B7]">
                  {isRace ? `${ps.progressPct}%` : `${ps.score}p`}
                </span>
                {ps.streak >= 2 && (
                  <span className="flex items-center text-[10px] font-black text-[#FF9E24]">
                    <Flame className="h-3 w-3 fill-[#FF9E24]" />
                    {ps.streak}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Center Interactive Crossword Matrix */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-2 py-1">
        <CrosswordGrid
          size={state.size}
          boardLayout={state.boardLayout}
          cellNumbers={state.cellNumbers}
          displayGrid={displayGrid}
          pencilGrid={displayPencil}
          lockedMask={lockedMask}
          cellOwners={
            isRace ? new Array<string | null>(state.size * state.size).fill(null) : state.cellOwners
          }
          revealedSet={revealedSet}
          wrongSet={activeWrongKeys}
          selectedRow={selectedCell.r}
          selectedCol={selectedCell.c}
          activeClue={activeClue}
          playersById={playersById}
          boardTheme={boardTheme}
          highContrast={highContrast}
          onSelectCell={handleSelectCell}
        />

        {isDuel && state.phase === "playing" && state.activeTurnPlayerId !== viewerId && (
          <div className="mt-1.5 rounded-full border border-[#FFD43B]/35 bg-[#1B0C35]/90 px-3 py-0.5 text-[11px] font-bold text-[#FFD43B]">
            Waiting for{" "}
            {playersById[state.activeTurnPlayerId ?? ""]?.name ?? "opponent"}&apos;s turn...
          </div>
        )}
      </div>

      {/* Bottom Dock: Clue Banner + Emote Dock + Responsive Keyboard */}
      <div className="relative z-20 flex flex-col items-center gap-1 bg-gradient-to-t from-[#140726] via-[#140726]/88 to-transparent pt-1">
        <div className="flex w-full max-w-[min(98vw,510px)] items-center justify-center gap-1.5 px-1.5">
          <div className="min-w-0 flex-1">
            <CrosswordClueBar
              clue={activeClue}
              solvedCount={solvedCluesCount}
              totalClues={state.clues.length}
              onPrevClue={() => cycleClue(-1)}
              onNextClue={() => cycleClue(1)}
              onFlipDirection={flipDirection}
              onOpenCluesList={() => setCluesOpen(true)}
            />
          </div>
          <div className="shrink-0">
            <SoundEmoteDock
              send={send}
              unreadChat={unreadChat}
              onOpenChat={onOpenChat}
              voice={voice}
              boardThemeId={boardThemeId}
              onChangeBoardTheme={onChangeBoardTheme}
            />
          </div>
        </div>

        <CrosswordKeyboard
          disabled={!canAct}
          canSubmitClue={canSubmitActive}
          canCheckClue={canSubmitActive}
          pencilMode={pencilMode}
          hintsRemaining={hintsRemaining}
          isDuelTurn={isDuel && state.activeTurnPlayerId === viewerId}
          onTogglePencil={() => setPencilMode((v) => !v)}
          onCheckClue={handleCheckActive}
          onHintLetter={handleHintLetter}
          onPassTurn={() => sendGameAction({ type: "pass_turn" })}
          onKey={handleKey}
        />
      </div>

      <CrosswordCluesSheet
        open={cluesOpen}
        onClose={() => setCluesOpen(false)}
        clues={state.clues}
        activeClueId={activeClue?.id ?? null}
        playersById={playersById}
        onSelectClue={(id) => {
          const found = state.clues.find((c) => c.id === id);
          if (found) jumpToClue(found);
        }}
      />

      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
        title={
          state.phase === "match_over"
            ? "Crossword Champion!"
            : `Round ${state.roundNumber} Complete!`
        }
        winnerName={
          state.config.mode === "coop"
            ? "Team Victory!"
            : winnerPlayer?.name ?? "Puzzle Complete"
        }
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl)
            : "/assets/avatars/avatar-default.jpg"
        }
        subtitle={state.lastEvent ?? `"${state.puzzleTitle}" finished!`}
        primaryActionLabel={
          state.phase === "round_over" && meHost ? "Next Puzzle" : undefined
        }
        onPrimaryAction={
          state.phase === "round_over" && meHost
            ? () => sendGameAction({ type: "next_round" })
            : undefined
        }
        isHost={meHost}
        onRematch={
          state.phase === "match_over" ? () => send({ type: "rematch" }) : undefined
        }
        onBackToLobby={() => send({ type: "return_to_lobby" })}
        extraContent={
          <div className="space-y-1 rounded-2xl bg-[#170B2B]/85 p-2.5 text-left text-xs">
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
                      {ps.score} pts · {ps.cluesSolved}/{ps.totalClues}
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
