import { useEffect, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { MindSyncPublicState } from "@shared/games/mindsync/types";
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

interface MindSyncBoardProps {
  state: MindSyncPublicState;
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

function angleToXY(angleDeg: number, radius: number): [number, number] {
  const rad = ((180 - angleDeg) * Math.PI) / 180;
  return [160 + radius * Math.cos(rad), 160 - radius * Math.sin(rad)];
}

function wedgePath(centerDeg: number, halfWidth: number, radius: number): string {
  const a1 = Math.max(0, centerDeg - halfWidth);
  const a2 = Math.min(180, centerDeg + halfWidth);
  const [x1, y1] = angleToXY(a1, radius);
  const [x2, y2] = angleToXY(a2, radius);
  return `M160,160 L${x1.toFixed(1)},${y1.toFixed(1)} A${radius},${radius} 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`;
}

export function MindSyncBoard({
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
}: MindSyncBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [clueInput, setClueInput] = useState("");
  const [dialAngle, setDialAngle] = useState(90);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isPsychic = state.psychicId === viewerId;
  const hasLocked = state.lockedPlayerIds.includes(viewerId);
  const showTarget = state.targetAngle !== null;

  useEffect(() => {
    setClueInput("");
    setDialAngle(90);
    if (state.phase !== prevPhaseRef.current) {
      prevPhaseRef.current = state.phase;
      playSound("turn");
    }
    if (state.phase === "match_over") {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
  }, [state.phase, state.roundNumber]);

  const psychicName =
    state.psychicId === viewerId
      ? "You"
      : (players.find((p) => p.id === state.psychicId)?.name ?? "Psychic");
  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const activeAngle =
    state.phase === "dial" && !isPsychic
      ? (hasLocked ? (state.guesses[viewerId] ?? dialAngle) : dialAngle)
      : (state.targetAngle ?? 90);
  const [needleX, needleY] = angleToXY(activeAngle, 126);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#0F172A]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-3 px-3 py-2">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/85 px-3 py-2">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-cyan-300">
              Mind Sync · Round {state.roundNumber}/{state.totalRounds} · Psychic: {psychicName}
            </p>
            <p className="text-xs font-bold text-slate-200">{state.lastEvent}</p>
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
            const delta = state.roundDeltas[pid];
            return (
              <div
                key={pid}
                className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 ${
                  pid === state.psychicId
                    ? "border-amber-400 bg-amber-950/40"
                    : "border-white/15 bg-slate-900/80"
                }`}
              >
                <GamePlayerAvatar
                  name={pid === viewerId ? "You" : pl?.name ?? "Player"}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={pid === state.psychicId}
                  isWinner={state.winnerIds.includes(pid)}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                />
                <span className="text-[10px] font-extrabold text-white">
                  {pid === viewerId ? "You" : pl?.name ?? "Player"}: {state.scores[pid] ?? 0}
                  {state.phase === "reveal" && delta ? ` (+${delta})` : ""}
                </span>
              </div>
            );
          })}
        </div>

        {/* Spectrum Gauge Card */}
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/15 bg-slate-900/90 p-4">
          <div className="flex w-full items-center justify-between gap-2 text-xs font-black">
            <span className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-rose-300">
              ← {state.spectrum.left}
            </span>
            {state.clue && (
              <span className="rounded-xl bg-amber-400 px-3 py-1 text-sm font-black text-slate-950">
                “{state.clue}”
              </span>
            )}
            <span className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-sky-300">
              {state.spectrum.right} →
            </span>
          </div>

          <svg viewBox="0 0 320 180" className="w-full max-w-[330px]">
            <path
              d="M20,160 A140,140 0 0,1 300,160 Z"
              fill="#020617"
              stroke="#38BDF8"
              strokeWidth="3"
            />
            {showTarget && state.targetAngle !== null && (
              <>
                <path d={wedgePath(state.targetAngle, 42, 134)} fill="#38BDF8" opacity="0.22" />
                <path d={wedgePath(state.targetAngle, 28, 134)} fill="#38BDF8" opacity="0.4" />
                <path d={wedgePath(state.targetAngle, 16, 134)} fill="#F59E0B" opacity="0.8" />
                <path d={wedgePath(state.targetAngle, 7, 134)} fill="#10B981" />
              </>
            )}

            {/* Guesses during reveal */}
            {state.phase === "reveal" &&
              Object.entries(state.guesses).map(([pid, g]) => {
                const [gx, gy] = angleToXY(g, 118);
                return (
                  <g key={pid}>
                    <line
                      x1="160"
                      y1="160"
                      x2={gx}
                      y2={gy}
                      stroke="#F472B6"
                      strokeWidth="3"
                    />
                    <circle cx={gx} cy={gy} r="6" fill="#F472B6" stroke="#FFF" strokeWidth="2" />
                  </g>
                );
              })}

            {/* Dial Needle */}
            {(showTarget || (!isPsychic && state.phase === "dial")) && (
              <g>
                <line
                  x1="160"
                  y1="160"
                  x2={needleX}
                  y2={needleY}
                  stroke="#FDE047"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <circle cx="160" cy="160" r="14" fill="#F59E0B" stroke="#FEF9C3" strokeWidth="2.5" />
              </g>
            )}
          </svg>

          {/* Psychic Clue Box */}
          {state.phase === "clue" && isPsychic && (
            <div className="flex w-full gap-2">
              <input
                type="text"
                maxLength={40}
                value={clueInput}
                onChange={(e) => setClueInput(e.target.value)}
                placeholder="Give a clue matching the green bullseye..."
                className="flex-1 rounded-xl border border-slate-600 bg-slate-950 px-3 py-2 text-xs font-bold text-white outline-none focus:border-amber-400"
              />
              <button
                type="button"
                disabled={!clueInput.trim()}
                onClick={() => {
                  triggerHaptic(10);
                  sendGameAction({ type: "submit_clue", clue: clueInput.trim() });
                }}
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-40"
              >
                Send Clue
              </button>
            </div>
          )}

          {/* Non-psychic Dial Slider */}
          {state.phase === "dial" && !isPsychic && (
            <div className="flex w-full flex-col gap-2">
              <input
                type="range"
                min={0}
                max={180}
                disabled={hasLocked}
                value={hasLocked ? (state.guesses[viewerId] ?? dialAngle) : dialAngle}
                onChange={(e) => setDialAngle(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
              {hasLocked ? (
                <p className="text-center text-xs font-bold text-emerald-300">
                  Dial locked! Waiting for other players...
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "lock_dial", angle: dialAngle });
                  }}
                  className="rounded-xl bg-cyan-500 py-2.5 text-xs font-black text-slate-950 active:scale-95"
                >
                  Lock Dial ({dialAngle}°)
                </button>
              )}
            </div>
          )}

          {/* Reveal Next Round */}
          {state.phase === "reveal" && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                sendGameAction({ type: "next_round" });
              }}
              className="rounded-xl bg-emerald-500 px-6 py-2.5 text-xs font-black text-slate-950 active:scale-95"
            >
              Next Round →
            </button>
          )}
        </div>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Mind Sync Champion!"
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
