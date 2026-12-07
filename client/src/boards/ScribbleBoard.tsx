import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Paintbrush, Send, Trash2, Undo2 } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { ScribblePublicState, ScribbleStroke } from "@shared/games/scribble/types";
import { cryptoRandomId } from "@shared/random";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { GamePlayerAvatar } from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";

interface ScribbleBoardProps {
  state: ScribblePublicState;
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

const BRUSH_COLORS = [
  "#170B2B",
  "#FF304D",
  "#0072B2",
  "#E69F00",
  "#00D9A0",
  "#942EFF",
  "#F0E442",
  "#56B4E9",
  "#FFFFFF"
];

const BRUSH_SIZES = [4, 8, 14, 22];

function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: { color: string; size: number; points: [number, number][] },
  w: number,
  h: number
) {
  if (stroke.points.length === 0) return;
  const lineWidth = Math.max(2, (stroke.size * w) / 420);
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (stroke.points.length === 1) {
    const [px, py] = stroke.points[0]!;
    ctx.beginPath();
    ctx.arc(px * w, py * h, lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  stroke.points.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(px * w, py * h);
    else ctx.lineTo(px * w, py * h);
  });
  ctx.stroke();
}

export function ScribbleBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "sky-dream",
  onChangeBoardTheme,
  unreadChat = false,
  onOpenChat,
  voice,
  sendGameAction,
  send
}: ScribbleBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activePointsRef = useRef<[number, number][]>([]);
  const isDrawingRef = useRef(false);
  const strokesRef = useRef<ScribbleStroke[]>(state.strokes);
  strokesRef.current = state.strokes;

  const [brushColor, setBrushColor] = useState("#170B2B");
  const [brushSize, setBrushSize] = useState(8);
  const [guessText, setGuessText] = useState("");
  const [customWord, setCustomWord] = useState("");

  const meHost = Boolean(players.find((p) => p.id === viewerId)?.isHost);
  const isDrawer = state.drawerId === viewerId;
  const canDraw = state.phase === "drawing" && isDrawer;
  const hasGuessed = state.guessedPlayerIds.includes(viewerId);
  const canGuess = state.phase === "drawing" && !isDrawer && !hasGuessed;

  // Redraw committed strokes only when server strokes change or container resizes (never per pointermove)
  const syncAndRedraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.floor(rect.width * dpr);
    const h = Math.floor(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFDF9";
    ctx.fillRect(0, 0, w, h);

    for (const stroke of strokesRef.current) {
      drawStroke(ctx, stroke, w, h);
    }
    if (activePointsRef.current.length > 0) {
      drawStroke(
        ctx,
        { color: brushColor, size: brushSize, points: activePointsRef.current },
        w,
        h
      );
    }
  }, [brushColor, brushSize]);

  useEffect(() => {
    syncAndRedraw();
  }, [state.strokes, syncAndRedraw]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      syncAndRedraw();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncAndRedraw]);

  const toNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return [Number(x.toFixed(4)), Number(y.toFixed(4))];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalizedPoint(e);
    isDrawingRef.current = true;
    activePointsRef.current = [pt];

    const ctx = canvas.getContext("2d");
    if (ctx) {
      const lineWidth = Math.max(2, (brushSize * canvas.width) / 420);
      ctx.fillStyle = brushColor;
      ctx.beginPath();
      ctx.arc(pt[0] * canvas.width, pt[1] * canvas.height, lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canDraw) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pts = activePointsRef.current;
    const prev = pts[pts.length - 1];
    const pt = toNormalizedPoint(e);
    if (prev && Math.abs(prev[0] - pt[0]) < 0.0015 && Math.abs(prev[1] - pt[1]) < 0.0015) {
      return;
    }
    if (pts.length >= 400) return;
    pts.push(pt);

    const ctx = canvas.getContext("2d");
    if (ctx && prev) {
      const lineWidth = Math.max(2, (brushSize * canvas.width) / 420);
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(prev[0] * canvas.width, prev[1] * canvas.height);
      ctx.lineTo(pt[0] * canvas.width, pt[1] * canvas.height);
      ctx.stroke();
    }
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const points = activePointsRef.current;
    activePointsRef.current = [];
    if (points.length > 0 && canDraw) {
      sendGameAction({
        type: "draw_stroke",
        stroke: {
          id: cryptoRandomId(6),
          color: brushColor,
          size: brushSize,
          points
        }
      });
    }
  };

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guessText.trim();
    if (!clean || !canGuess) return;
    playSound("tile");
    triggerHaptic(10);
    sendGameAction({ type: "submit_guess", guess: clean });
    setGuessText("");
  };

  const sortedByScore = [...state.playerOrder].sort(
    (a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0)
  );
  const topWinnerId = state.matchWinnerIds[0] ?? sortedByScore[0] ?? null;
  const topWinnerPlayer = topWinnerId
    ? players.find((p) => p.id === topWinnerId)
    : null;

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Compact Top Players + Word/Hint Banner */}
      <div className="relative z-20 shrink-0 space-y-1 px-2.5 pt-1">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#34145B] px-2.5 py-0.5 text-[11px] font-extrabold text-[#D8C9EA]">
            R{state.roundNumber}/{state.config.rounds}
          </span>

          <div className="rounded-full border border-[#FFD43B]/45 bg-[#230D40] px-3 py-0.5 font-mono text-xs font-black tracking-widest text-[#FFD43B]">
            {state.secretWord
              ? state.secretWord.toUpperCase()
              : state.wordLength > 0
                ? `${state.hintMask} (${state.wordLength})`
                : "CHOOSING..."}
          </div>
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const isDrawingNow = pid === state.drawerId;
            const guessed = state.guessedPlayerIds.includes(pid);
            return (
              <GamePlayerAvatar
                key={pid}
                name={pid === viewerId ? "You" : pl?.name ?? pid}
                avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
                isActive={isDrawingNow}
                isWinner={state.phase === "match_over" && topWinnerId === pid}
                isOffline={Boolean(pl && !pl.connected && !pl.isBot)}
                badgeText={isDrawingNow ? "🎨" : guessed ? "✓" : null}
                subLabel={`${state.scores[pid] ?? 0} pts`}
                size="sm"
              />
            );
          })}
        </div>
      </div>

      {/* Full-Space Responsive Touch Sketchpad (fills all remaining screen space cleanly) */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-2 py-1">
        <div
          ref={containerRef}
          style={{
            borderColor: boardTheme.boardFrameBorder,
            boxShadow: boardTheme.boardFrameGlow
          }}
          className="gm-board-contain relative h-full w-full max-w-5xl overflow-hidden rounded-[20px] border-2 bg-[#FFFDF9]"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            style={{ touchAction: "none" }}
            className={`h-full w-full ${canDraw ? "cursor-crosshair" : "cursor-default"}`}
          />

          {/* Choosing Word Overlay */}
          {state.phase === "choosing_word" && (
            <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#170B2B]/94 p-3">
              {isDrawer && state.wordChoices ? (
                <div className="w-full max-w-xs space-y-2.5 text-center">
                  <p className="font-display text-base font-bold text-[#FFD43B]">
                    Choose a Word to Draw!
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {state.wordChoices.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          playSound("card");
                          sendGameAction({ type: "choose_word", word: w });
                        }}
                        className="gm-create-btn rounded-2xl py-2.5 text-sm font-black uppercase"
                      >
                        {w}
                      </button>
                    ))}
                  </div>

                  {state.config.customWordAllowed && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (customWord.trim().length < 2) return;
                        sendGameAction({
                          type: "choose_word",
                          word: customWord.trim(),
                          isCustom: true
                        });
                        setCustomWord("");
                      }}
                      className="flex gap-1.5 pt-1"
                    >
                      <input
                        value={customWord}
                        onChange={(e) => setCustomWord(e.target.value)}
                        maxLength={24}
                        placeholder="Or type custom word..."
                        className="flex-1 rounded-xl border border-[#BD83FF]/35 bg-[#230D40] px-2.5 py-1.5 text-xs text-white outline-none"
                      />
                      <button
                        type="submit"
                        disabled={customWord.trim().length < 2}
                        className="rounded-xl bg-[#942EFF] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-45"
                      >
                        Go
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <p className="text-center text-sm font-bold text-[#D8C9EA]">
                  Waiting for{" "}
                  <span className="text-[#FFD43B]">
                    {players.find((p) => p.id === state.drawerId)?.name ?? "Drawer"}
                  </span>{" "}
                  to pick a word...
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact Bottom Controls (never overlaps canvas) */}
      <div className="relative z-20 shrink-0 bg-gradient-to-t from-[#140724] via-[#140724]/95 to-transparent px-2.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1">
        {canDraw ? (
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-1.5">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5">
              {BRUSH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    playSound("select");
                    setBrushColor(c);
                  }}
                  style={{ backgroundColor: c }}
                  className={`h-6 w-6 shrink-0 rounded-full border-2 sm:h-7 sm:w-7 ${
                    brushColor === c ? "border-[#FFD43B] scale-115" : "border-white/30"
                  }`}
                  aria-label={`Brush color ${c}`}
                />
              ))}
            </div>

            <div className="flex flex-1 items-center justify-between gap-2 sm:flex-initial">
              <div className="flex items-center gap-1">
                <Paintbrush className="h-3.5 w-3.5 text-[#BD83FF]" />
                {BRUSH_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      playSound("select");
                      setBrushSize(sz);
                    }}
                    className={`flex h-6 w-6 items-center justify-center rounded-lg border sm:h-7 sm:w-7 sm:rounded-xl ${
                      brushSize === sz
                        ? "border-[#FFD43B] bg-[#942EFF]"
                        : "border-white/15 bg-[#34145B]"
                    }`}
                  >
                    <span
                      style={{ width: Math.min(15, sz), height: Math.min(15, sz) }}
                      className="rounded-full bg-white"
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSound("select");
                    setBrushColor("#FFFDF9");
                    setBrushSize(22);
                  }}
                  className={`flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-extrabold text-white shadow-md active:scale-95 sm:h-11 sm:px-3 ${
                    brushColor === "#FFFDF9"
                      ? "border-[#FFD43B] bg-[#5B21B6]"
                      : "border-white/20 bg-[#34145B] hover:border-white/40"
                  }`}
                  title="Eraser"
                  aria-label="Eraser"
                >
                  <Eraser className="h-5 w-5 shrink-0" />
                  <span className="hidden sm:inline">Erase</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound("move");
                    sendGameAction({ type: "undo_stroke" });
                  }}
                  className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl border-2 border-white/20 bg-[#34145B] px-2.5 text-xs font-extrabold text-white shadow-md hover:border-white/40 active:scale-95 sm:h-11 sm:px-3"
                  title="Undo stroke"
                  aria-label="Undo stroke"
                >
                  <Undo2 className="h-5 w-5 shrink-0" />
                  <span className="hidden sm:inline">Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound("move");
                    sendGameAction({ type: "clear_canvas" });
                  }}
                  className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl border-2 border-rose-300/45 bg-[#FF304D]/90 px-2.5 text-xs font-extrabold text-white shadow-md hover:bg-[#FF304D] active:scale-95 sm:h-11 sm:px-3"
                  title="Delete all"
                  aria-label="Delete all"
                >
                  <Trash2 className="h-5 w-5 shrink-0" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-md space-y-1.5">
            {state.guessFeed.length > 0 && (
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
                {state.guessFeed.slice(-5).map((item) => {
                  const p = players.find((pl) => pl.id === item.playerId);
                  return (
                    <span
                      key={item.id}
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-bold ${
                        item.kind === "correct"
                          ? "bg-[#00D9A0]/25 text-[#00D9A0]"
                          : item.kind === "close"
                            ? "bg-[#FFD43B]/25 text-[#FFD43B]"
                            : "bg-[#34145B] text-[#D8C9EA]"
                      }`}
                    >
                      {p?.name ?? "Player"}: {item.text}
                    </span>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleGuessSubmit} className="flex gap-2">
              <input
                value={guessText}
                disabled={!canGuess}
                onChange={(e) => setGuessText(e.target.value)}
                maxLength={32}
                placeholder={
                  isDrawer
                    ? "You are drawing!"
                    : hasGuessed
                      ? "You guessed it! 🎉"
                      : "Type your guess..."
                }
                className="flex-1 rounded-2xl border border-[#BD83FF]/35 bg-[#230D40] px-3.5 py-2.5 text-sm font-semibold text-white outline-none focus:border-[#FFD43B] disabled:opacity-55"
              />
              <button
                type="submit"
                disabled={!canGuess || !guessText.trim()}
                className="gm-create-btn flex items-center justify-center gap-1 rounded-2xl px-4 py-2.5 text-xs font-black disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                Guess
              </button>
            </form>
          </div>
        )}
      </div>

      <GameResultModal
        open={state.phase === "turn_over" || state.phase === "match_over"}
        title={state.phase === "match_over" ? "Scribble Champion!" : "Turn Complete!"}
        winnerName={topWinnerPlayer?.name ?? "Turn Complete"}
        winnerAvatarUrl={
          topWinnerId
            ? resolvePlayerAvatarUrl(topWinnerId, viewerId, viewerAvatarUrl)
            : null
        }
        subtitle={
          state.secretWord
            ? `Word was "${state.secretWord.toUpperCase()}" · ${state.lastEvent ?? ""}`
            : state.lastEvent ?? ""
        }
        primaryActionLabel={state.phase === "turn_over" ? "Next Drawer" : undefined}
        onPrimaryAction={
          state.phase === "turn_over"
            ? () => sendGameAction({ type: "next_turn" })
            : undefined
        }
        isHost={meHost}
        onRematch={
          state.phase === "match_over" ? () => send({ type: "rematch" }) : undefined
        }
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
