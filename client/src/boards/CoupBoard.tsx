import { useEffect, useRef, useState } from "react";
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

const ROLE_INFO: Record<CoupRole, { label: string; color: string; power: string }> = {
  duke: { label: "Duke", color: "border-purple-400 bg-purple-950/90 text-purple-100", power: "Tax +3 / Blocks Aid" },
  assassin: { label: "Assassin", color: "border-rose-400 bg-rose-950/90 text-rose-100", power: "Assassinate (-3c)" },
  captain: { label: "Captain", color: "border-sky-400 bg-sky-950/90 text-sky-100", power: "Steal +2 / Blocks Steal" },
  ambassador: { label: "Ambassador", color: "border-emerald-400 bg-emerald-950/90 text-emerald-100", power: "Exchange / Blocks Steal" },
  contessa: { label: "Contessa", color: "border-amber-400 bg-amber-950/90 text-amber-100", power: "Blocks Assassination" }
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
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#140812]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-2.5 px-3 py-2">
        {/* Status Bar */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/85 px-3 py-2">
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-wider text-rose-300">
              Court Bluff
            </p>
            <p className="truncate text-xs font-bold text-white">{state.lastEvent}</p>
          </div>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase !== "match_over"}
          />
        </div>

        {/* Opponents Grid */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
                  className={`flex flex-col gap-1 rounded-2xl border p-2 text-left transition ${
                    isSelectedTarget
                      ? "border-amber-400 bg-rose-950/75"
                      : state.currentTurnId === pid
                        ? "border-cyan-400 bg-slate-800/90"
                        : "border-white/15 bg-slate-900/80"
                  } ${!alive ? "opacity-45" : ""}`}
                >
                  <div className="flex items-center gap-1.5">
                    <GamePlayerAvatar
                      name={pl?.name ?? "Noble"}
                      avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                      isActive={state.currentTurnId === pid}
                      isWinner={state.winnerId === pid}
                      isSpeaking={voiceSpeakingIds.includes(pid)}
                      voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black text-white">
                        {pl?.name ?? "Noble"}
                      </p>
                      <p className="text-[10px] font-bold text-amber-300">
                        🪙 {state.coins[pid] ?? 0} · ♥ {pub?.aliveCount ?? 0}
                      </p>
                    </div>
                  </div>
                  {pub && pub.revealedRoles.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {pub.revealedRoles.map((r, i) => (
                        <span
                          key={i}
                          className="rounded bg-black/50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-300 line-through"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
        </div>

        {/* Lose Influence Picker */}
        {state.phase === "lose_influence" && state.loseInfluencePlayerId === viewerId && (
          <div className="rounded-2xl border-2 border-rose-500 bg-rose-950/95 p-3 text-center">
            <p className="mb-2 text-xs font-black uppercase text-rose-200">
              Choose an Influence Card to sacrifice!
            </p>
            <div className="flex justify-center gap-2">
              {state.myCards.map((c, idx) =>
                c.revealed ? null : (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendGameAction({ type: "lose_card", cardIndex: idx })}
                    className={`rounded-xl border-2 px-4 py-2 text-xs font-black ${ROLE_INFO[c.role].color}`}
                  >
                    Lose {ROLE_INFO[c.role].label}
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {/* Challenge / Block Response Banner */}
        {canRespond && pending && (
          <div className="flex flex-col gap-2 rounded-2xl border-2 border-amber-400 bg-slate-900/95 p-3">
            <p className="text-xs font-black text-amber-200">
              {pending.blockedBy
                ? `Block claimed (${pending.blockedBy.role.toUpperCase()}) on ${pending.kind}!`
                : `Respond to ${pending.kind.replace("_", " ").toUpperCase()}`}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => sendGameAction({ type: "allow" })}
                className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-slate-950"
              >
                Allow
              </button>
              {(pending.claimedRole || pending.blockedBy) && (
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "challenge" })}
                  className="rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-black text-white"
                >
                  Challenge Lie!
                </button>
              )}
              {!pending.blockedBy && pending.kind === "foreign_aid" && (
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "block", role: "duke" })}
                  className="rounded-xl bg-purple-500 px-3 py-1.5 text-xs font-black text-white"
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
                    className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-black text-slate-950"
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
                      className="rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-black text-slate-950"
                    >
                      Block (Captain)
                    </button>
                    <button
                      type="button"
                      onClick={() => sendGameAction({ type: "block", role: "ambassador" })}
                      className="rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-black text-slate-950"
                    >
                      Block (Ambassador)
                    </button>
                  </>
                )}
            </div>
          </div>
        )}

        {/* Turn Action Panel */}
        {isMyTurn && (
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/15 bg-slate-900/90 p-2.5">
            {myCoins < 10 && (
              <>
                <button
                  type="button"
                  onClick={() => act("income")}
                  className="rounded-xl bg-slate-700 px-3 py-1.5 text-xs font-black text-white"
                >
                  Income +1
                </button>
                <button
                  type="button"
                  onClick={() => act("foreign_aid")}
                  className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-black text-white"
                >
                  Foreign Aid +2
                </button>
                <button
                  type="button"
                  onClick={() => act("tax")}
                  className="rounded-xl bg-purple-600 px-3 py-1.5 text-xs font-black text-white"
                >
                  Duke Tax +3
                </button>
                <button
                  type="button"
                  onClick={() => act("steal", true)}
                  className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-black text-white"
                >
                  Steal +2
                </button>
                <button
                  type="button"
                  onClick={() => act("exchange")}
                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white"
                >
                  Exchange
                </button>
              </>
            )}
            {myCoins >= 3 && myCoins < 10 && (
              <button
                type="button"
                onClick={() => act("assassinate", true)}
                className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-black text-white"
              >
                Assassinate (-3🪙)
              </button>
            )}
            {myCoins >= 7 && (
              <button
                type="button"
                onClick={() => act("coup", true)}
                className="rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 px-3 py-1.5 text-xs font-black text-slate-950"
              >
                COUP (-7🪙)
              </button>
            )}
          </div>
        )}

        {/* Viewer's Own Hand & Coins */}
        <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-black text-white">Your Court Hand</span>
            <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-black text-amber-300">
              🪙 {myCoins} Coins
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {state.myCards.map((c, idx) => (
              <div
                key={idx}
                className={`rounded-xl border-2 p-2.5 ${ROLE_INFO[c.role].color} ${
                  c.revealed ? "opacity-40 line-through" : ""
                }`}
              >
                <p className="text-xs font-black uppercase">{ROLE_INFO[c.role].label}</p>
                <p className="text-[10px] opacity-85">{ROLE_INFO[c.role].power}</p>
              </div>
            ))}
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
