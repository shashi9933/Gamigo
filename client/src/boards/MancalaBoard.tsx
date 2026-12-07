import { useEffect, useRef } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { MancalaPublicState } from "@shared/games/mancala/types";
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

interface MancalaBoardProps {
  state: MancalaPublicState;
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

const GEM_COLORS = ["#38BDF8", "#34D399", "#F472B6", "#FBBF24", "#A78BFA", "#FB7185"];

function renderStones(count: number, seedOffset: number) {
  const shown = Math.min(count, 10);
  return (
    <div className="pointer-events-none flex flex-wrap items-center justify-center gap-0.5 p-1">
      {Array.from({ length: shown }).map((_, i) => (
        <span
          key={i}
          className="h-2 w-2 rounded-full shadow-sm"
          style={{
            backgroundColor: GEM_COLORS[(i + seedOffset) % GEM_COLORS.length]
          }}
        />
      ))}
    </div>
  );
}

export function MancalaBoard({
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
}: MancalaBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevEventRef = useRef<string>(state.lastEvent);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const amP1 = state.playerOrder[1] === viewerId;
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;

  useEffect(() => {
    if (state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      playSound("wood_tap");
    }
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      const won = state.winnerIds.includes(viewerId);
      const draw = state.winnerIds.length !== 1;
      playSound(won ? "win" : draw ? "draw" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.lastEvent, state.phase, state.winnerIds, viewerId]);

  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);

  const winnerId = state.winnerIds.length === 1 ? state.winnerIds[0]! : null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  // Viewer's own pits are always on the bottom row (left-to-right), Store on right
  const myPits = amP1 ? [7, 8, 9, 10, 11, 12] : [0, 1, 2, 3, 4, 5];
  const oppPits = amP1 ? [5, 4, 3, 2, 1, 0] : [12, 11, 10, 9, 8, 7];
  const myStoreIdx = amP1 ? 13 : 6;
  const oppStoreIdx = amP1 ? 6 : 13;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#231206]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-[#3B1E08]/90 px-2.5 py-1.5 shadow-lg">
          <GamePlayerAvatar
            name={p0Id === viewerId ? "You" : p0?.name ?? "P1"}
            avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p0Id}
            isWinner={state.winnerIds.includes(p0Id)}
            isSpeaking={voiceSpeakingIds.includes(p0Id)}
            voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
          <div>
            <p className="text-[11px] font-black text-amber-200">{p0?.name ?? "P1"}</p>
            <p className="text-xs font-extrabold text-white">Store: {state.pits[6] ?? 0}</p>
          </div>
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "playing"}
        />

        <div className="flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-[#3B1E08]/90 px-2.5 py-1.5 shadow-lg">
          <div className="text-right">
            <p className="text-[11px] font-black text-amber-200">{p1?.name ?? "P2"}</p>
            <p className="text-xs font-extrabold text-white">Store: {state.pits[13] ?? 0}</p>
          </div>
          <GamePlayerAvatar
            name={p1Id === viewerId ? "You" : p1?.name ?? "P2"}
            avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p1Id}
            isWinner={state.winnerIds.includes(p1Id)}
            isSpeaking={voiceSpeakingIds.includes(p1Id)}
            voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
        </div>
      </div>

      {/* Kalah Wood Board */}
      <div className="relative z-10 mx-auto my-1 flex w-full max-w-[440px] flex-col items-center px-2">
        <div className="gm-board-3d-frame grid w-full grid-cols-[46px_1fr_46px] gap-1.5 rounded-[24px] border-[4px] border-amber-400/60 bg-gradient-to-b from-[#92400E] to-[#5C2607] p-2 sm:grid-cols-[54px_1fr_54px] sm:gap-2 sm:p-3">
          {/* Left Store (Opponent) */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-amber-500/35 bg-[#3A1905] py-2 shadow-inner">
            <span className="text-[10px] font-black text-amber-300/80">OPP</span>
            {renderStones(state.pits[oppStoreIdx] ?? 0, oppStoreIdx)}
            <span className="rounded-full bg-amber-950/90 px-2 py-0.5 text-xs font-black text-amber-200">
              {state.pits[oppStoreIdx] ?? 0}
            </span>
          </div>

          {/* Middle 6x2 Pits */}
          <div className="flex flex-col gap-3">
            {/* Opponent Top Row */}
            <div className="grid grid-cols-6 gap-1.5">
              {oppPits.map((idx) => {
                const count = state.pits[idx] ?? 0;
                const isLast = state.lastPit === idx;
                return (
                  <div
                    key={idx}
                    className={`flex h-16 flex-col items-center justify-between rounded-2xl border bg-[#3A1905] py-1 shadow-inner ${
                      isLast ? "border-amber-300 ring-1 ring-amber-300" : "border-amber-600/30"
                    }`}
                  >
                    <span className="text-[11px] font-black text-amber-200">{count}</span>
                    {renderStones(count, idx)}
                  </div>
                );
              })}
            </div>

            {/* Viewer Bottom Row */}
            <div className="grid grid-cols-6 gap-1.5">
              {myPits.map((idx) => {
                const count = state.pits[idx] ?? 0;
                const canSow = isMyTurn && count > 0;
                const isLast = state.lastPit === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!canSow}
                    onClick={() => {
                      if (!canSow) return;
                      triggerHaptic(10);
                      sendGameAction({ type: "sow", pitIndex: idx });
                    }}
                    aria-label={`Sow pit ${idx + 1} (${count} stones)`}
                    className={`flex h-16 flex-col items-center justify-between rounded-2xl border py-1 shadow-inner transition-transform ${
                      canSow
                        ? "cursor-pointer border-emerald-300/70 bg-[#4A2208] hover:scale-105 active:scale-95"
                        : "cursor-default border-amber-600/30 bg-[#3A1905] opacity-75"
                    } ${isLast ? "ring-2 ring-amber-300" : ""}`}
                  >
                    {renderStones(count, idx)}
                    <span className="rounded-full bg-black/40 px-1.5 text-[11px] font-black text-white">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Store (You) */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-emerald-400/45 bg-[#3A1905] py-2 shadow-inner">
            <span className="text-[10px] font-black text-emerald-300">YOU</span>
            {renderStones(state.pits[myStoreIdx] ?? 0, myStoreIdx)}
            <span className="rounded-full bg-emerald-950/90 px-2 py-0.5 text-xs font-black text-emerald-200">
              {state.pits[myStoreIdx] ?? 0}
            </span>
          </div>
        </div>

        <p className="mt-2.5 rounded-full bg-[#3B1E08]/90 px-3.5 py-1 text-xs font-bold text-amber-100 ring-1 ring-white/15">
          {isMyTurn ? "Your turn — tap any glowing bottom pit!" : state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title={state.winnerIds.length === 1 ? "Mancala Champion!" : "Kalah Tie!"}
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Draw"
        }
        winnerAvatarUrl={
          winnerId ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players) : null
        }
        subtitle={state.lastEvent}
        isHost={isHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
