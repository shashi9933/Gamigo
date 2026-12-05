import { useEffect, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { CategoriesCategory, CategoriesPublicState } from "@shared/games/categories/types";
import { validateCategoryWord } from "@shared/games/categories/dictionary";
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

interface CategoriesBoardProps {
  state: CategoriesPublicState;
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

export function CategoriesBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "cyber-cyan",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: CategoriesBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [draft, setDraft] = useState<Record<CategoriesCategory, string>>({
    Name: "",
    Place: "",
    Animal: "",
    Thing: ""
  });
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const hasSubmitted = state.submittedIds.includes(viewerId);
  const isReadyNext = state.readyNextIds.includes(viewerId);

  useEffect(() => {
    if (state.phase === "answering") {
      setDraft({ Name: "", Place: "", Animal: "", Thing: "" });
    }
    if (state.phase !== prevPhaseRef.current) {
      prevPhaseRef.current = state.phase;
      playSound("turn");
    }
    if (state.phase === "match_over") {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
  }, [state.phase, state.round]);

  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#0F172A]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-3 px-3 py-2">
        {/* Top Bar with Letter */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-slate-900/85 px-3 py-2">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-amber-300 bg-amber-400 text-2xl font-black text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.5)]">
              {state.letter}
            </div>
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                Name Place Animal Thing · Round {state.round}/{state.maxRounds}
              </p>
              <p className="text-xs font-bold text-slate-200">{state.lastEvent}</p>
            </div>
          </div>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase !== "match_over"}
          />
        </div>

        {/* Scores */}
        <div className="flex flex-wrap gap-1.5">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const done =
              state.phase === "answering"
                ? state.submittedIds.includes(pid)
                : state.readyNextIds.includes(pid);
            const lockPos = (state.submissionOrder ?? []).indexOf(pid);
            return (
              <div
                key={pid}
                className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 ${
                  done
                    ? "border-emerald-400 bg-emerald-950/40"
                    : "border-white/15 bg-slate-900/80"
                }`}
              >
                <GamePlayerAvatar
                  name={pid === viewerId ? "You" : pl?.name ?? "Player"}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={!done && state.phase !== "match_over"}
                  isWinner={state.winnerIds.includes(pid)}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                />
                <span className="text-[10px] font-black text-white">
                  {pid === viewerId ? "You" : pl?.name}: {state.scores[pid] ?? 0}pt
                </span>
                {lockPos >= 0 && (
                  <span
                    className={`rounded px-1 py-0.5 text-[9px] font-black ${
                      lockPos === 0
                        ? "bg-emerald-500/25 text-emerald-300"
                        : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    #{lockPos + 1} Lock
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Answering Phase */}
        {state.phase === "answering" && (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-slate-900/90 p-3.5">
            {hasSubmitted ? (
              <p className="rounded-xl bg-emerald-500/20 p-4 text-center text-xs font-black text-emerald-300">
                Answers locked ({state.submittedIds.length}/{state.playerOrder.length} ready)!
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {state.categories.map((cat) => {
                    const val = draft[cat] ?? "";
                    const check =
                      val.trim().length > 0
                        ? validateCategoryWord(cat, state.letter, val)
                        : null;
                    return (
                      <label key={cat} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-300">
                          <span>{cat}</span>
                          {check && (
                            <span
                              className={
                                check.valid ? "text-emerald-400" : "text-rose-400"
                              }
                            >
                              {check.valid ? "✓ Dictionary OK" : check.reason ?? `Start with ${state.letter}`}
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          maxLength={28}
                          value={val}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, [cat]: e.target.value }))
                          }
                          placeholder={`${cat} starting with ${state.letter}...`}
                          className="rounded-xl border border-slate-600 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-amber-400"
                        />
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "submit_answers", answers: draft });
                  }}
                  className="mt-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-xs font-black text-slate-950 active:scale-95"
                >
                  Lock Answers!
                </button>
              </>
            )}
          </div>
        )}

        {/* Review & Dispute Phase */}
        {state.phase === "review" && state.lastRoundResult && (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-slate-900/90 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-300">
                Review Letter “{state.lastRoundResult.letter}” (Tap to dispute validity)
              </span>
              <button
                type="button"
                disabled={isReadyNext}
                onClick={() => sendGameAction({ type: "ready_next" })}
                className="rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-black text-slate-950 disabled:opacity-50"
              >
                {isReadyNext ? "Ready ✓" : "Continue →"}
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {state.playerOrder.map((pid) => {
                const pl = players.find((p) => p.id === pid);
                const lockOrder = (state.lastRoundResult?.submissionOrder ?? []).indexOf(pid);
                return (
                  <div
                    key={pid}
                    className="rounded-xl border border-slate-700 bg-slate-950/75 p-2.5"
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-white">
                          {pid === viewerId ? "You" : pl?.name ?? "Player"}
                        </span>
                        {lockOrder >= 0 && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                              lockOrder === 0
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {lockOrder === 0 ? "⚡ #1 First Lock" : `⏳ #${lockOrder + 1} Late (-5 on ties)`}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-black text-emerald-400">
                        +{state.lastRoundResult!.roundTotals[pid] ?? 0} pts
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {state.categories.map((cat) => {
                        const ans = state.lastRoundResult!.answers[pid]?.[cat] || "—";
                        const ok = state.lastRoundResult!.validFlags[pid]?.[cat];
                        const pts = state.lastRoundResult!.pointsAwarded[pid]?.[cat] ?? 0;
                        const note = state.lastRoundResult!.cellNotes?.[pid]?.[cat] ?? "";
                        const isPenalty = ok && pts === 5;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() =>
                              sendGameAction({
                                type: "toggle_valid",
                                targetPlayerId: pid,
                                category: cat
                              })
                            }
                            className={`rounded-lg border px-2 py-1 text-left ${
                              !ok
                                ? "border-rose-500/40 bg-rose-950/40 opacity-85"
                                : isPenalty
                                  ? "border-amber-500/50 bg-amber-950/35"
                                  : "border-emerald-500/50 bg-emerald-950/50"
                            }`}
                          >
                            <p className="text-[9px] font-bold uppercase text-slate-400">
                              {cat} · +{pts}
                            </p>
                            <p className="truncate text-xs font-black text-white">{ans}</p>
                            {note && (
                              <p
                                className={`mt-0.5 line-clamp-2 text-[9px] font-bold leading-tight ${
                                  !ok
                                    ? "text-rose-300"
                                    : isPenalty
                                      ? "text-amber-300"
                                      : "text-emerald-300"
                                }`}
                              >
                                {note}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Categories Champion!"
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
