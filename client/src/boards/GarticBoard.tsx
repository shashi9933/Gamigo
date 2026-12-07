import { useEffect, useRef, useState } from "react";
import { Eraser, Trash2, Undo2 } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { GarticPublicState, GarticStroke } from "@shared/games/gartic/types";
import { useVoiceSpeakingIds, type VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { TurnTimer } from "../components/gameplay/shared/TurnTimer";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";

interface GarticBoardProps {
  state: GarticPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  boardThemeId?: BoardThemeId;
  turnDeadline?: number | null;
  turnTimerSeconds?: number;
  voice?: VoiceChatController;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

const PALETTE = ["#0F172A", "#EF4444", "#2563EB", "#10B981", "#F59E0B", "#9333EA"];
const QUICK_PROMPTS = [
  "A penguin riding a skateboard",
  "An astronaut eating pizza",
  "A ninja walking a dragon",
  "A dinosaur playing tennis"
];

function StrokePreview({ strokes }: { strokes: GarticStroke[] }) {
  return (
    <svg
      viewBox="0 0 320 220"
      preserveAspectRatio="xMidYMid meet"
      className="min-h-[180px] w-full flex-1 rounded-xl border border-slate-300 bg-white shadow-inner"
    >
      {strokes.map((s, idx) => {
        if (!s.points.length) return null;
        const d = s.points
          .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
          .join(" ");
        return (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke={s.color}
            strokeWidth={s.size}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

export function GarticBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "sky-dream",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: GarticBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [textInput, setTextInput] = useState("");
  const [strokes, setStrokes] = useState<GarticStroke[]>([]);
  const [color, setColor] = useState(PALETTE[0]!);
  const [brushSize, setBrushSize] = useState(5);
  const drawingRef = useRef<GarticStroke | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);

  useEffect(() => {
    setTextInput("");
    setStrokes([]);
    drawingRef.current = null;
    if (state.phase !== prevPhaseRef.current) {
      prevPhaseRef.current = state.phase;
      if (state.phase === "match_over") {
        const won = state.winnerIds.includes(viewerId);
        const draw = state.winnerIds.length !== 1;
        playSound(won ? "win" : draw ? "draw" : "loss");
        triggerHaptic([15, 25, 20]);
      } else {
        playSound("turn");
      }
    }
  }, [state.phase, state.currentStep, state.winnerIds, viewerId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Scale logical 320x220 stroke space cleanly to crisp 2x 640x440 canvas buffer
    ctx.scale(canvas.width / 320, canvas.height / 220);
    for (const s of strokes) {
      if (s.points.length < 1) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(s.points[0]![0], s.points[0]![1]);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i]![0], s.points[i]![1]);
      }
      ctx.stroke();
    }
    ctx.restore();
  }, [strokes]);

  const toCanvasCoords = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): [number, number] => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(320, ((e.clientX - rect.left) / rect.width) * 320)),
      Math.max(0, Math.min(220, ((e.clientY - rect.top) / rect.height) * 220))
    ];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (state.hasSubmitted) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasCoords(e);
    const stroke: GarticStroke = { color, size: brushSize, points: [pt] };
    drawingRef.current = stroke;
    setStrokes((prev) => [...prev, stroke]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || state.hasSubmitted) return;
    const pt = toCanvasCoords(e);
    drawingRef.current.points.push(pt);
    setStrokes((prev) => [...prev.slice(0, -1), { ...drawingRef.current! }]);
  };

  const handlePointerUp = () => {
    drawingRef.current = null;
  };

  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;
  const currentBook =
    state.revealBooks && state.revealBooks[state.revealBookIndex]
      ? state.revealBooks[state.revealBookIndex]!
      : null;

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[#0F172A]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-1.5 px-2.5 py-1.5">
        {/* Compact Header Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/85 px-3 py-1.5">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-fuchsia-300">
              Draw Chain · Step {Math.min(state.currentStep + 1, state.maxSteps)}/{state.maxSteps}
            </p>
            <p className="text-xs font-bold text-slate-200">{state.lastEvent}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-extrabold text-cyan-300">
              {state.submittedCount}/{state.playerOrder.length} Done
            </span>
            <TurnTimer
              turnDeadline={turnDeadline}
              pausedRemainingMs={null}
              isPlaying={state.phase !== "match_over"}
            />
          </div>
        </div>

        {/* Players */}
        <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            return (
              <div
                key={pid}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/80 px-2 py-1"
              >
                <GamePlayerAvatar
                  name={pid === viewerId ? "You" : pl?.name ?? "Artist"}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={state.phase !== "match_over"}
                  isWinner={state.winnerIds.includes(pid)}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                />
                <span className="text-[10px] font-bold text-white">
                  {pid === viewerId ? "You" : pl?.name ?? "Artist"} · {state.scores[pid] ?? 0}
                </span>
              </div>
            );
          })}
        </div>

        {/* Writing Phase */}
        {state.phase === "writing" && (
          <div className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-slate-900/90 p-4">
            <h3 className="text-sm font-black text-white">
              Write a hilarious prompt for the next artist!
            </h3>
            {state.hasSubmitted ? (
              <p className="rounded-xl bg-emerald-500/20 p-3 text-center text-xs font-bold text-emerald-300">
                Prompt locked! Waiting for other players...
              </p>
            ) : (
              <>
                <input
                  type="text"
                  maxLength={70}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="e.g. A giraffe baking pancakes"
                  className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-fuchsia-400"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setTextInput(q)}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-fuchsia-400"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!textInput.trim()}
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "submit_prompt", text: textInput.trim() });
                  }}
                  className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-500 py-2.5 text-xs font-black text-white disabled:opacity-40"
                >
                  Send Prompt
                </button>
              </>
            )}
          </div>
        )}

        {/* Drawing Phase (maximizes available canvas height & width cleanly) */}
        {state.phase === "drawing" && (
          <div className="flex min-h-0 flex-1 flex-col gap-2 rounded-2xl border border-white/15 bg-slate-900/90 p-2.5">
            <div className="shrink-0 rounded-xl bg-fuchsia-500/20 px-3 py-1.5 text-center">
              <span className="text-[10px] font-black uppercase text-fuchsia-300">
                Draw this prompt:{" "}
              </span>
              <span className="text-xs font-black text-white sm:text-sm">
                {state.assignedInput?.text ?? "Surprise Doodle"}
              </span>
            </div>

            {state.hasSubmitted ? (
              <p className="rounded-xl bg-emerald-500/20 p-3 text-center text-xs font-bold text-emerald-300">
                Masterpiece sent! Waiting for other artists...
              </p>
            ) : (
              <>
                <div className="relative min-h-[160px] flex-1 w-full overflow-hidden rounded-xl border-2 border-fuchsia-400/50 bg-white">
                  <canvas
                    ref={canvasRef}
                    width={640}
                    height={440}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    className="block h-full w-full touch-none cursor-crosshair"
                  />
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          playSound("select");
                          setColor(c);
                        }}
                        style={{ backgroundColor: c }}
                        className={`h-6 w-6 rounded-full border-2 ${
                          color === c ? "scale-110 border-white" : "border-slate-500"
                        }`}
                      />
                    ))}
                    {[4, 8].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          playSound("select");
                          setBrushSize(sz);
                        }}
                        className={`rounded-md px-2 py-0.5 text-[10px] font-black ${
                          brushSize === sz
                            ? "bg-amber-400 text-slate-950"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {sz === 4 ? "Thin" : "Bold"}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playSound("select");
                        setColor("#FFFFFF");
                        setBrushSize(14);
                      }}
                      className={`flex h-9 min-w-9 items-center justify-center gap-1 rounded-xl border-2 px-2.5 text-xs font-extrabold text-white active:scale-95 sm:h-10 sm:px-3 ${
                        color === "#FFFFFF"
                          ? "border-amber-300 bg-fuchsia-700"
                          : "border-white/20 bg-slate-800 hover:border-white/40"
                      }`}
                      title="Eraser"
                      aria-label="Eraser"
                    >
                      <Eraser className="h-4.5 w-4.5 shrink-0" />
                      <span className="hidden sm:inline">Erase</span>
                    </button>
                    <button
                      type="button"
                      disabled={strokes.length === 0}
                      onClick={() => {
                        playSound("move");
                        setStrokes((prev) => prev.slice(0, -1));
                      }}
                      className="flex h-9 min-w-9 items-center justify-center gap-1 rounded-xl border-2 border-white/20 bg-slate-800 px-2.5 text-xs font-extrabold text-slate-100 hover:border-white/40 active:scale-95 disabled:opacity-40 sm:h-10 sm:px-3"
                      title="Undo stroke"
                      aria-label="Undo stroke"
                    >
                      <Undo2 className="h-4.5 w-4.5 shrink-0" />
                      <span className="hidden sm:inline">Undo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSound("move");
                        setStrokes([]);
                      }}
                      className="flex h-9 min-w-9 items-center justify-center gap-1 rounded-xl border-2 border-rose-300/40 bg-rose-600/90 px-2.5 text-xs font-extrabold text-white hover:bg-rose-600 active:scale-95 sm:h-10 sm:px-3"
                      title="Delete all"
                      aria-label="Delete all"
                    >
                      <Trash2 className="h-4.5 w-4.5 shrink-0" />
                      <span className="hidden sm:inline">Delete</span>
                    </button>
                    <button
                      type="button"
                      disabled={strokes.length === 0}
                      onClick={() => {
                        playSound("ready");
                        triggerHaptic(10);
                        sendGameAction({ type: "submit_drawing", strokes });
                      }}
                      className="h-9 rounded-xl bg-emerald-500 px-3.5 text-xs font-black text-slate-950 active:scale-95 disabled:opacity-40 sm:h-10"
                    >
                      Submit
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Guessing Phase (maximizes preview space cleanly) */}
        {state.phase === "guessing" && (
          <div className="flex min-h-0 flex-1 flex-col gap-2 rounded-2xl border border-white/15 bg-slate-900/90 p-2.5">
            <p className="shrink-0 text-center text-xs font-black uppercase text-cyan-300">
              What is this drawing supposed to be?
            </p>
            <StrokePreview strokes={state.assignedInput?.strokes ?? []} />
            {state.hasSubmitted ? (
              <p className="rounded-xl bg-emerald-500/20 p-3 text-center text-xs font-bold text-emerald-300">
                Guess locked!
              </p>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={70}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Type your guess..."
                  className="flex-1 rounded-xl border border-slate-600 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  disabled={!textInput.trim()}
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "submit_guess", text: textInput.trim() });
                  }}
                  className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-40"
                >
                  Lock Guess
                </button>
              </div>
            )}
          </div>
        )}

        {/* Reveal Album Carousel */}
        {state.phase === "reveal" && currentBook && (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-slate-900/90 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-300">
                Book {state.revealBookIndex + 1}/{state.revealBooks?.length ?? 1} · Votes:{" "}
                {state.favoriteVotes[String(state.revealBookIndex)] ?? 0}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    sendGameAction({
                      type: "vote_favorite",
                      bookIndex: state.revealBookIndex
                    })
                  }
                  className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-black text-slate-950"
                >
                  ★ Favorite (+1)
                </button>
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "next_reveal" })}
                  className="rounded-lg bg-cyan-500 px-3 py-1 text-xs font-black text-slate-950"
                >
                  Next Book →
                </button>
              </div>
            </div>

            <div className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
              {currentBook.entries.map((entry, idx) => {
                const author = players.find((p) => p.id === entry.authorId);
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5"
                  >
                    <p className="mb-1 text-[10px] font-black uppercase text-slate-400">
                      {entry.authorId === viewerId ? "You" : author?.name ?? "Player"} ·{" "}
                      {entry.kind}
                    </p>
                    {entry.kind === "drawing" ? (
                      <StrokePreview strokes={entry.strokes ?? []} />
                    ) : (
                      <p className="text-sm font-black text-white">“{entry.text}”</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Draw Chain Champion!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Tie"
        }
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players)
            : null
        }
        subtitle={state.lastEvent}
        isHost={isHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
