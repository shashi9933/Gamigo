import { useEffect, useMemo, useRef } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { BattleshipPublicState } from "@shared/games/battleship/types";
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

interface BattleshipBoardProps {
  state: BattleshipPublicState;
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

const COLS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export function BattleshipBoard({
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
}: BattleshipBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevEventRef = useRef<string>(state.lastEvent);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isReady = state.readyIds.includes(viewerId);
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;

  const myShipCells = useMemo(() => {
    const map = new Map<string, { sunk: boolean }>();
    for (const ship of state.myFleet) {
      for (const [r, c] of ship.cells) {
        map.set(`${r}_${c}`, { sunk: ship.sunk });
      }
    }
    return map;
  }, [state.myFleet]);

  useEffect(() => {
    if (state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      if (state.phase === "playing" || state.lastShot) {
        playSound(
          state.lastShot?.sunkName
            ? "explosion"
            : state.lastShot?.hit
              ? "hit"
              : state.lastShot
                ? "splash"
                : "ready"
        );
      }
    }
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over" && state.winnerId) {
      playSound(state.winnerId === viewerId ? "win" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.lastEvent, state.lastShot, state.phase, state.winnerId, viewerId]);

  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);
  const winnerPlayer = state.winnerId ? players.find((p) => p.id === state.winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#020617]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Radar Header */}
      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-sky-400/40 bg-slate-900/90 px-2.5 py-1.5">
          <GamePlayerAvatar
            name={p0Id === viewerId ? "You" : p0?.name ?? "Admiral 1"}
            avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p0Id}
            isWinner={state.winnerId === p0Id}
            isSpeaking={voiceSpeakingIds.includes(p0Id)}
            voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
          <p className="text-[11px] font-black text-sky-200">{p0?.name ?? "P1"}</p>
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "playing"}
        />

        <div className="flex items-center gap-2 rounded-2xl border border-rose-400/40 bg-slate-900/90 px-2.5 py-1.5">
          <p className="text-[11px] font-black text-rose-200">{p1?.name ?? "P2"}</p>
          <GamePlayerAvatar
            name={p1Id === viewerId ? "You" : p1?.name ?? "Admiral 2"}
            avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p1Id}
            isWinner={state.winnerId === p1Id}
            isSpeaking={voiceSpeakingIds.includes(p1Id)}
            voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 mx-auto my-1 flex min-h-0 w-full max-w-2xl flex-1 flex-col items-center justify-center gap-1.5 px-2.5 overflow-hidden">
        {state.phase === "setup" ? (
          <div
            style={{ width: "min(92vw, 390px, calc(100dvh - 230px))" }}
            className="gm-board-3d-frame rounded-2xl border-2 border-sky-400/50 bg-slate-900/95 p-2.5 shadow-2xl"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                Deploy Your Fleet (8×8)
              </p>
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                {state.myFleet.length} Ships
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1">
              {Array.from({ length: 8 }).map((_, r) =>
                Array.from({ length: 8 }).map((__, c) => {
                  const hasShip = myShipCells.has(`${r}_${c}`);
                  return (
                    <div
                      key={`${r}_${c}`}
                      className={`flex aspect-square items-center justify-center rounded-md text-[10px] font-bold ${
                        hasShip
                          ? "bg-sky-500 text-white shadow-[inset_0_0_8px_rgba(255,255,255,0.45)]"
                          : "bg-slate-800/90 text-slate-600"
                      }`}
                    >
                      {hasShip ? "🚢" : ""}
                    </div>
                  );
                })
              )}
            </div>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                disabled={isReady}
                onClick={() => {
                  triggerHaptic(8);
                  sendGameAction({ type: "randomize_fleet" });
                }}
                className="flex-1 rounded-xl border border-sky-400/50 bg-slate-800 py-1.5 text-xs font-extrabold text-sky-200 disabled:opacity-50"
              >
                🔀 Shuffle Fleet
              </button>
              <button
                type="button"
                disabled={isReady}
                onClick={() => {
                  triggerHaptic(14);
                  sendGameAction({ type: "confirm_fleet" });
                }}
                className="flex-1 rounded-xl bg-emerald-500 py-1.5 text-xs font-black text-slate-950 shadow-lg disabled:opacity-50"
              >
                {isReady ? "Waiting Opponent…" : "✅ Battle Ready"}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid w-full items-center justify-items-center gap-2 sm:grid-cols-[1.25fr_0.9fr] landscape:grid-cols-[1.25fr_0.9fr]">
            {/* Enemy Attack Radar */}
            <div
              style={{ width: "min(86vw, 320px, calc(100dvh - 285px))" }}
              className="gm-board-3d-frame rounded-2xl border-2 border-rose-400/50 bg-slate-900/95 p-2 shadow-xl sm:!w-[min(46vw,340px,calc(100dvh-185px))] landscape:!w-[min(46vw,340px,calc(100dvh-185px))]"
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10.5px] font-black uppercase tracking-wider text-rose-300">
                  🎯 Enemy Radar {isMyTurn ? "(Tap!)" : ""}
                </span>
                <span className="text-[10px] font-bold text-slate-300">
                  Sunk: {state.opponentSunkShips.length}/{state.myFleet.length}
                </span>
              </div>
              <div className="grid grid-cols-8 gap-0.5 sm:gap-1">
                {state.myShots.map((row, r) =>
                  row.map((shot, c) => {
                    const canFire = isMyTurn && shot === 0;
                    return (
                      <button
                        key={`${r}_${c}`}
                        type="button"
                        disabled={!canFire}
                        onClick={() => {
                          if (!canFire) return;
                          triggerHaptic(12);
                          sendGameAction({ type: "fire", row: r, col: c });
                        }}
                        aria-label={`Fire ${COLS[c]}${r + 1}`}
                        className={`flex aspect-square items-center justify-center rounded text-[11px] font-black transition-transform ${
                          shot === 2
                            ? "bg-rose-600 text-white shadow-[0_0_10px_rgba(244,63,94,0.65)]"
                            : shot === 1
                              ? "bg-slate-700/80 text-sky-300"
                              : canFire
                                ? "cursor-pointer bg-sky-950/90 text-sky-400/50 ring-1 ring-sky-500/30 hover:scale-105 hover:bg-sky-800"
                                : "bg-slate-800/80 text-slate-600"
                        }`}
                      >
                        {shot === 2 ? "💥" : shot === 1 ? "•" : ""}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Compact My Fleet Status + Mini Board */}
            <div className="flex w-full max-w-[340px] items-center justify-between gap-2 rounded-xl border border-sky-400/35 bg-slate-900/90 p-2 sm:flex-col landscape:flex-col">
              <div className="flex min-w-0 flex-1 flex-col gap-1 sm:w-full landscape:w-full">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                  🛡️ Your Fleet
                </span>
                <div className="flex flex-wrap gap-1">
                  {state.myFleet.map((ship) => (
                    <span
                      key={ship.id}
                      className={`rounded-full px-1.5 py-0.5 text-[8.5px] font-bold ${
                        ship.sunk
                          ? "bg-rose-500/30 text-rose-200 line-through"
                          : "bg-sky-500/20 text-sky-200"
                      }`}
                    >
                      {ship.name} ({ship.size})
                    </span>
                  ))}
                </div>
              </div>
              <div className="grid w-[108px] shrink-0 grid-cols-8 gap-0.5 sm:w-[156px] landscape:w-[140px]">
                {Array.from({ length: 8 }).map((_, r) =>
                  Array.from({ length: 8 }).map((__, c) => {
                    const ship = myShipCells.get(`${r}_${c}`);
                    const oppShot = state.opponentShots[r]?.[c] ?? 0;
                    return (
                      <div
                        key={`my_${r}_${c}`}
                        className={`flex aspect-square items-center justify-center rounded-[2px] text-[7px] ${
                          oppShot === 2
                            ? "bg-rose-600 text-white"
                            : ship
                              ? "bg-sky-500"
                              : oppShot === 1
                                ? "bg-slate-700 text-slate-300"
                                : "bg-slate-800/80"
                        }`}
                      >
                        {oppShot === 2 ? "✕" : oppShot === 1 ? "•" : ""}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        <p className="max-w-[92vw] truncate rounded-full bg-slate-900/90 px-3 py-0.5 text-[11px] font-bold text-sky-100 ring-1 ring-white/15">
          {state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Naval Victory!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Admiral"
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
