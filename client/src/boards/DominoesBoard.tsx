import { useEffect, useMemo, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { DominoPublicState, DominoTile } from "@shared/games/dominoes/types";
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
import "../theme/poker.css";

interface DominoesBoardProps {
  state: DominoPublicState;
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

const PIP_LAYOUTS: Record<number, number[]> = {
  0: [],
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

function PipFace({ value, compact }: { value: number; compact?: boolean }) {
  const pips = PIP_LAYOUTS[value] ?? [];
  return (
    <div
      className={`grid grid-cols-3 grid-rows-3 place-items-center ${
        compact ? "h-6 w-6 p-0.5" : "h-9 w-9 p-1"
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full ${compact ? "h-1 w-1" : "h-1.5 w-1.5"} ${
            pips.includes(idx)
              ? value === 6
                ? "bg-rose-600"
                : value >= 4
                  ? "bg-indigo-700"
                  : "bg-slate-900"
              : "bg-transparent"
          }`}
        />
      ))}
    </div>
  );
}

function canPlayOnSide(tile: DominoTile, end: number | null): boolean {
  if (end === null) return true;
  return tile.a === end || tile.b === end;
}

export function DominoesBoard({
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
}: DominoesBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const prevEventRef = useRef<string>(state.lastEvent);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex] ?? "";
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;

  useEffect(() => {
    setSelectedTileId(null);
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

  const playableIds = useMemo(() => {
    const set = new Set<string>();
    if (!isMyTurn) return set;
    for (const tile of state.myHand) {
      if (canPlayOnSide(tile, state.leftEnd) || canPlayOnSide(tile, state.rightEnd)) {
        set.add(tile.id);
      }
    }
    return set;
  }, [isMyTurn, state.myHand, state.leftEnd, state.rightEnd]);

  const selectedTile = state.myHand.find((t) => t.id === selectedTileId) ?? null;
  const canPlayLeft = selectedTile ? canPlayOnSide(selectedTile, state.leftEnd) : false;
  const canPlayRight = selectedTile ? canPlayOnSide(selectedTile, state.rightEnd) : false;

  const winnerId = state.winnerIds.length === 1 ? state.winnerIds[0]! : null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const handleTileTap = (tile: DominoTile) => {
    if (!isMyTurn || !playableIds.has(tile.id)) return;
    if (state.chain.length === 0) {
      triggerHaptic(10);
      sendGameAction({ type: "play", tileId: tile.id, side: "right" });
      return;
    }
    const leftOk = canPlayOnSide(tile, state.leftEnd);
    const rightOk = canPlayOnSide(tile, state.rightEnd);
    if (leftOk && !rightOk) {
      triggerHaptic(10);
      sendGameAction({ type: "play", tileId: tile.id, side: "left" });
    } else if (!leftOk && rightOk) {
      triggerHaptic(10);
      sendGameAction({ type: "play", tileId: tile.id, side: "right" });
    } else {
      triggerHaptic(6);
      setSelectedTileId(selectedTileId === tile.id ? null : tile.id);
    }
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[#0F172A]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Opponents & Timer */}
      <div className="relative z-10 mx-auto flex w-full max-w-2xl shrink-0 flex-wrap items-center justify-between gap-1.5 px-2.5 pt-1">
        <div className="flex flex-wrap gap-1.5">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            return (
              <div
                key={pid}
                className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 ${
                  state.phase === "playing" && currentTurnId === pid
                    ? "border-amber-400 bg-slate-800/95"
                    : "border-white/15 bg-slate-900/80"
                }`}
              >
                <GamePlayerAvatar
                  name={pid === viewerId ? "You" : pl?.name ?? "Player"}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={state.phase === "playing" && currentTurnId === pid}
                  isWinner={state.winnerIds.includes(pid)}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                />
                <div className="text-left">
                  <p className="max-w-[60px] truncate text-[10px] font-extrabold text-white">
                    {pid === viewerId ? "You" : pl?.name ?? "Player"}
                  </p>
                  <p className="text-[10px] font-bold text-amber-300">
                    🁣 {state.handCounts[pid] ?? 0}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "playing"}
        />
      </div>

      {/* 3D Wooden-Rail Felt Domino Table */}
      <div className="relative z-10 mx-auto my-1 flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center px-2.5">
        <div
          style={{
            background: boardTheme.tableFeltBg,
            transform: "perspective(900px) rotateX(6deg)"
          }}
          className="cb-table-rail flex w-full flex-col items-center rounded-[28px] border-[5px] border-[#613419] p-2.5 shadow-2xl sm:p-3.5"
        >
          <div className="mb-1.5 flex w-full items-center justify-between text-[10.5px] font-black text-emerald-100">
            <span className="rounded-full bg-black/35 px-2 py-0.5">Left: {state.leftEnd ?? "—"}</span>
            <span className="rounded-full bg-black/35 px-2 py-0.5 text-[#FFD43B]">Boneyard: {state.boneyardCount}</span>
            <span className="rounded-full bg-black/35 px-2 py-0.5">Right: {state.rightEnd ?? "—"}</span>
          </div>

          <div className="flex max-h-36 w-full flex-wrap items-center justify-center gap-1.5 overflow-y-auto py-1.5">
            {state.chain.length === 0 ? (
              <p className="text-xs font-bold text-emerald-100/85">
                Table is empty — play any domino to start!
              </p>
            ) : (
              state.chain.map((tile, idx) => (
                <div
                  key={`${tile.id}_${idx}`}
                  className="gm-domino-3d animate-gm-domino-drop flex items-center rounded-lg border border-slate-300 bg-[#FEFCE8] px-1 py-0.5"
                >
                  <PipFace value={tile.a} compact />
                  <div className="mx-0.5 h-5 w-[1.5px] bg-slate-400" />
                  <PipFace value={tile.b} compact />
                </div>
              ))
            )}
          </div>

          {selectedTile && isMyTurn && (
            <div className="mt-2 flex gap-2">
              {canPlayLeft && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "play", tileId: selectedTile.id, side: "left" });
                  }}
                  className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow"
                >
                  ⬅️ Play Left ({state.leftEnd})
                </button>
              )}
              {canPlayRight && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "play", tileId: selectedTile.id, side: "right" });
                  }}
                  className="rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow"
                >
                  Play Right ({state.rightEnd}) ➡️
                </button>
              )}
            </div>
          )}
        </div>

        <p className="mt-2 rounded-full bg-slate-900/90 px-3.5 py-1 text-xs font-bold text-slate-100 ring-1 ring-white/15">
          {state.lastEvent}
        </p>
      </div>

      {/* Viewer Hand */}
      <div className="gm-card-bottom-dock relative z-10 mx-auto w-full max-w-2xl shrink-0 px-2.5 pb-2">
        <div className="rounded-2xl border border-white/15 bg-slate-900/95 p-2 shadow-xl">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-200">
              Your Dominoes ({state.myHand.length})
            </span>
            {isMyTurn && playableIds.size === 0 && (
              <div className="flex gap-1.5">
                {state.config.allowDraw && state.boneyardCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      sendGameAction({ type: "draw" });
                    }}
                    className="rounded-xl bg-amber-400 px-3 py-1 text-xs font-black text-slate-950"
                  >
                    + Draw Tile ({state.boneyardCount})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      sendGameAction({ type: "pass" });
                    }}
                    className="rounded-xl bg-rose-500 px-3 py-1 text-xs font-black text-white"
                  >
                    Pass Turn
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {state.myHand.map((tile) => {
              const playable = playableIds.has(tile.id);
              const isSelected = selectedTileId === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={!playable}
                  onClick={() => handleTileTap(tile)}
                  aria-label={`Domino ${tile.a}-${tile.b}`}
                  className={`gm-domino-3d flex flex-col items-center rounded-xl border-2 bg-[#FEFCE8] p-1 transition-transform ${
                    isSelected
                      ? "-translate-y-2 border-amber-400 ring-2 ring-amber-300"
                      : playable
                        ? "cursor-pointer border-emerald-400 hover:-translate-y-1 active:scale-95"
                        : "cursor-default border-slate-400 opacity-50"
                  }`}
                >
                  <PipFace value={tile.a} />
                  <div className="my-0.5 h-[2px] w-8 bg-slate-400" />
                  <PipFace value={tile.b} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Dominoes Winner!"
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
