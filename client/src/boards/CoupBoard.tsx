import { useEffect, useRef, useState } from "react";
import { Crown } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { CoupActionKind, CoupPublicState, CoupRole } from "@shared/games/coup/types";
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
import { PokerCard } from "../components/gameplay/poker/PokerCard";
import "../theme/poker.css";

interface CoupBoardProps {
  state: CoupPublicState;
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

const ROLE_INFO: Record<CoupRole, { label: string; badge: string; color: string; power: string }> = {
  duke: { label: "Duke", badge: "👑", color: "border-purple-400 bg-gradient-to-b from-purple-900 to-[#1f0a3a] text-purple-100", power: "Tax +3 / Blocks Aid" },
  assassin: { label: "Assassin", badge: "🗡️", color: "border-rose-400 bg-gradient-to-b from-rose-900 to-[#330816] text-rose-100", power: "Assassinate (-3c)" },
  captain: { label: "Captain", badge: "⚓", color: "border-sky-400 bg-gradient-to-b from-sky-900 to-[#08223d] text-sky-100", power: "Steal +2 / Blocks Steal" },
  ambassador: { label: "Ambassador", badge: "📜", color: "border-emerald-400 bg-gradient-to-b from-emerald-900 to-[#06291e] text-emerald-100", power: "Exchange / Blocks Steal" },
  contessa: { label: "Contessa", badge: "🛡️", color: "border-amber-400 bg-gradient-to-b from-amber-800 to-[#331a05] text-amber-100", power: "Blocks Assassination" }
};

export function CoupBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "sunset-rose",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: CoupBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [targetId, setTargetId] = useState<string>("");
  const prevEventRef = useRef(state.lastEvent);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const myAliveCount = state.publicCards[viewerId]?.aliveCount ?? 0;
  const myCoins = state.coins[viewerId] ?? 0;
  const isMyTurn = state.phase === "action" && state.currentTurnId === viewerId;
  const opponents = state.playerOrder.filter(
    (id) => id !== viewerId && (state.publicCards[id]?.aliveCount ?? 0) > 0
  );
  const resolvedTarget = opponents.includes(targetId) ? targetId : (opponents[0] ?? "");

  useEffect(() => {
    if (state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      playSound("chip");
    }
    if (state.phase === "match_over") {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
  }, [state.lastEvent, state.phase]);

  const act = (kind: CoupActionKind, needsTarget = false) => {
    triggerHaptic(10);
    sendGameAction({
      type: "act",
      kind,
      ...(needsTarget && resolvedTarget ? { targetId: resolvedTarget } : {})
    });
  };

  const pending = state.pending;
  const canRespond =
    state.phase === "response" &&
    myAliveCount > 0 &&
    pending &&
    pending.actorId !== viewerId &&
    !pending.passedIds.includes(viewerId) &&
    (!pending.blockedBy || pending.blockedBy.playerId !== viewerId);

  const winnerPlayer = state.winnerId ? players.find((p) => p.id === state.winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[#140812]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col justify-between gap-1.5 px-2.5 py-1.5 sm:px-4">
        {/* Top Royal Court Header + Turn Timer */}
        <div className="flex shrink-0 items-center justify-between gap-2 rounded-full border border-[#FFD43B]/35 bg-[#19092D]/90 px-3 py-1 shadow-lg">
          <div className="flex min-w-0 items-center gap-1.5">
            <Crown className="h-3.5 w-3.5 shrink-0 text-[#FFD43B]" />
            <p className="truncate text-[11px] font-black text-white sm:text-xs">{state.lastEvent}</p>
          </div>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase !== "match_over"}
          />
        </div>

        {/* 3D Royal Court Felt Oval + Opponents */}
        <div className="poker-3d-stage relative flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-y-auto py-1">
          <div
            style={
              {
                background: boardTheme.tableFeltBg,
                "--poker-rim-border": boardTheme.tableRimBorder,
                transform: "perspective(920px) rotateX(10deg)",
                boxShadow:
                  "0 8px 0 #38180a, 0 0 0 2.5px var(--poker-rim-border, #FFD43B), 0 18px 34px rgba(0,0,0,0.7), inset 0 6px 20px rgba(255,255,255,0.14)"
              } as React.CSSProperties
            }
            className="relative flex w-full max-w-[680px] flex-col items-center justify-center gap-2 rounded-[38px] border-[5px] border-[#592b18] px-3 py-2.5 sm:rounded-[999px] sm:px-6 sm:py-3.5"
          >
            <div className="flex flex-wrap items-center justify-center gap-2">
              {state.playerOrder
                .filter((id) => id !== viewerId)
                .map((pid) => {
                  const pl = players.find((p) => p.id === pid);
                  const pub = state.publicCards[pid];
                  const isSelectedTarget = resolvedTarget === pid;
                  const alive = (pub?.aliveCount ?? 0) > 0;
                  return (
                    <button
                      key={pid}
                      type="button"
                      disabled={!alive}
                      onClick={() => setTargetId(pid)}
                      className={`flex items-center gap-1.5 rounded-2xl border px-2 py-1 text-left shadow-lg transition-all active:scale-95 ${
                        isSelectedTarget
                          ? "border-[#FFD43B] bg-[#36102A]/95 ring-2 ring-[#FFD43B]/60"
                          : state.currentTurnId === pid
                            ? "border-cyan-400 bg-slate-900/95 ring-1 ring-cyan-400/50"
                            : "border-white/15 bg-[#120724]/85"
                      } ${!alive ? "opacity-40" : ""}`}
                    >
                      <GamePlayerAvatar
                        name={pl?.name ?? "Noble"}
                        avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                        isActive={state.currentTurnId === pid}
                        isWinner={state.winnerId === pid}
                        isSpeaking={voiceSpeakingIds.includes(pid)}
                        voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                        size="sm"
                        hideName
                      />
                      <div className="min-w-0 leading-tight">
                        <p className="max-w-[68px] truncate text-[10.5px] font-black text-white">
                          {pl?.name ?? "Noble"}
                        </p>
                        <p className="text-[9.5px] font-extrabold text-[#FFD43B]">
                          🪙 {state.coins[pid] ?? 0}
                        </p>
                        <div className="mt-0.5 flex items-center gap-0.5">
                          {Array.from({ length: pub?.aliveCount ?? 0 }).map((_, i) => (
                            <div key={i} className="-my-1 scale-[0.65]">
                              <PokerCard card={null} size="xs" />
                            </div>
                          ))}
                          {pub?.revealedRoles.map((r, i) => (
                            <span
                              key={i}
                              className="rounded bg-rose-950/90 px-1 py-px text-[8px] font-black uppercase text-rose-300 line-through"
                            >
                              {r.slice(0, 3)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Lose Influence Picker */}
          {state.phase === "lose_influence" && state.loseInfluencePlayerId === viewerId && (
            <div className="w-full max-w-md rounded-2xl border-2 border-rose-500 bg-rose-950/95 p-2.5 text-center shadow-2xl">
              <p className="mb-1.5 text-xs font-black uppercase text-rose-200">
                Choose an Influence Card to sacrifice!
              </p>
              <div className="flex justify-center gap-2">
                {state.myCards.map((c, idx) =>
                  c.revealed ? null : (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendGameAction({ type: "lose_card", cardIndex: idx })}
                      className={`rounded-xl border-2 px-3 py-1.5 text-xs font-black shadow active:scale-95 ${ROLE_INFO[c.role].color}`}
                    >
                      {ROLE_INFO[c.role].badge} Lose {ROLE_INFO[c.role].label}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {/* Challenge / Block Response Banner */}
          {canRespond && pending && (
            <div className="flex w-full max-w-lg flex-col gap-1.5 rounded-2xl border-2 border-[#FFD43B] bg-[#16082C]/95 p-2.5 shadow-2xl">
              <p className="text-xs font-black text-[#FFD43B]">
                {pending.blockedBy
                  ? `Block claimed (${pending.blockedBy.role.toUpperCase()}) on ${pending.kind}!`
                  : `Respond to ${pending.kind.replace("_", " ").toUpperCase()}`}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "allow" })}
                  className="rounded-xl bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950 active:scale-95"
                >
                  Allow
                </button>
                {(pending.claimedRole || pending.blockedBy) && (
                  <button
                    type="button"
                    onClick={() => sendGameAction({ type: "challenge" })}
                    className="rounded-xl bg-rose-500 px-3 py-1 text-xs font-black text-white active:scale-95"
                  >
                    Challenge Lie!
                  </button>
                )}
                {!pending.blockedBy && pending.kind === "foreign_aid" && (
                  <button
                    type="button"
                    onClick={() => sendGameAction({ type: "block", role: "duke" })}
                    className="rounded-xl bg-purple-500 px-3 py-1 text-xs font-black text-white active:scale-95"
                  >
                    Block (Duke)
                  </button>
                )}
                {!pending.blockedBy &&
                  pending.kind === "assassinate" &&
                  pending.targetId === viewerId && (
                    <button
                      type="button"
                      onClick={() => sendGameAction({ type: "block", role: "contessa" })}
                      className="rounded-xl bg-amber-500 px-3 py-1 text-xs font-black text-slate-950 active:scale-95"
                    >
                      Block (Contessa)
                    </button>
                  )}
                {!pending.blockedBy &&
                  pending.kind === "steal" &&
                  pending.targetId === viewerId && (
                    <>
                      <button
                        type="button"
                        onClick={() => sendGameAction({ type: "block", role: "captain" })}
                        className="rounded-xl bg-sky-500 px-3 py-1 text-xs font-black text-slate-950 active:scale-95"
                      >
                        Block (Captain)
                      </button>
                      <button
                        type="button"
                        onClick={() => sendGameAction({ type: "block", role: "ambassador" })}
                        className="rounded-xl bg-emerald-400 px-3 py-1 text-xs font-black text-slate-950 active:scale-95"
                      >
                        Block (Ambassador)
                      </button>
                    </>
                  )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Dock: Actions + Viewer's 3D Foil Role Cards */}
        <div className="gm-card-bottom-dock shrink-0 space-y-1.5 rounded-2xl border border-white/15 bg-[#120724]/95 p-2 shadow-2xl backdrop-blur">
          {isMyTurn && (
            <div className="flex flex-wrap justify-center gap-1">
              {myCoins < 10 && (
                <>
                  <button type="button" onClick={() => act("income")} className="rounded-xl bg-slate-700 px-2.5 py-1 text-[11px] font-black text-white active:scale-95">
                    Income +1
                  </button>
                  <button type="button" onClick={() => act("foreign_aid")} className="rounded-xl bg-amber-600 px-2.5 py-1 text-[11px] font-black text-white active:scale-95">
                    Foreign Aid +2
                  </button>
                  <button type="button" onClick={() => act("tax")} className="rounded-xl bg-purple-600 px-2.5 py-1 text-[11px] font-black text-white active:scale-95">
                    Duke Tax +3
                  </button>
                  <button type="button" onClick={() => act("steal", true)} className="rounded-xl bg-sky-600 px-2.5 py-1 text-[11px] font-black text-white active:scale-95">
                    Steal +2
                  </button>
                  <button type="button" onClick={() => act("exchange")} className="rounded-xl bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white active:scale-95">
                    Exchange
                  </button>
                </>
              )}
              {myCoins >= 3 && myCoins < 10 && (
                <button type="button" onClick={() => act("assassinate", true)} className="rounded-xl bg-rose-600 px-2.5 py-1 text-[11px] font-black text-white active:scale-95">
                  Assassinate (-3🪙)
                </button>
              )}
              {myCoins >= 7 && (
                <button type="button" onClick={() => act("coup", true)} className="rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 px-2.5 py-1 text-[11px] font-black text-slate-950 active:scale-95">
                  COUP (-7🪙)
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-black text-white">Your Court</span>
              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10.5px] font-black text-[#FFD43B]">
                🪙 {myCoins}
              </span>
            </div>
            <div className="grid flex-1 max-w-[440px] grid-cols-2 gap-1.5">
              {state.myCards.map((c, idx) => (
                <div
                  key={idx}
                  style={{ animationDelay: `${idx * 90}ms` }}
                  className={`animate-poker-card-deal-flip flex items-center gap-1.5 rounded-xl border-2 px-2 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${ROLE_INFO[c.role].color} ${
                    c.revealed ? "opacity-35 grayscale line-through" : ""
                  }`}
                >
                  <span className="text-base leading-none">{ROLE_INFO[c.role].badge}</span>
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-[11px] font-black uppercase">
                      {ROLE_INFO[c.role].label}
                    </p>
                    <p className="truncate text-[9px] opacity-85">{ROLE_INFO[c.role].power}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Court Bluff Champion!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Winner"
        }
        winnerAvatarUrl={
          state.winnerId
            ? resolvePlayerAvatarUrl(state.winnerId, viewerId, viewerAvatarUrl, players)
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
