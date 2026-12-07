import { useEffect, useMemo, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { CheckersPublicState } from "@shared/games/checkers/types";
import { getLegalCheckersMoves } from "@shared/games/checkers/engine";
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

interface CheckersBoardProps {
  state: CheckersPublicState;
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

export function CheckersBoard({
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
}: CheckersBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [selected, setSelected] = useState<[number, number] | null>(state.chainPiece);
  const prevEventRef = useRef<string>(state.lastEvent);
  const prevPhaseRef = useRef(state.phase);
  const prevCapturesRef = useRef<number>(
    Object.values(state.captures ?? {}).reduce((a, b) => a + b, 0)
  );

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const mySlot: 1 | 2 = state.playerOrder[1] === viewerId ? 2 : 1;
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;

  const legalMoves = useMemo(() => {
    if (!isMyTurn) return [];
    return getLegalCheckersMoves(
      state.board,
      mySlot,
      state.config.mandatoryCapture,
      state.chainPiece
    );
  }, [isMyTurn, state.board, mySlot, state.config.mandatoryCapture, state.chainPiece]);

  const movableFromSet = useMemo(
    () => new Set(legalMoves.map((m) => `${m.from[0]}_${m.from[1]}`)),
    [legalMoves]
  );

  const destinationsForSelected = useMemo(() => {
    if (!selected) return new Map<string, boolean>();
    const map = new Map<string, boolean>();
    for (const m of legalMoves) {
      if (m.from[0] === selected[0] && m.from[1] === selected[1]) {
        map.set(`${m.to[0]}_${m.to[1]}`, m.capture !== null);
      }
    }
    return map;
  }, [legalMoves, selected]);

  useEffect(() => {
    setSelected(state.chainPiece);
    const totalCaptures = Object.values(state.captures ?? {}).reduce((a, b) => a + b, 0);
    if (state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      if (totalCaptures > prevCapturesRef.current) {
        playSound("capture");
      } else {
        playSound("wood_tap");
      }
    }
    prevCapturesRef.current = totalCaptures;
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over" && state.winnerId) {
      playSound(state.winnerId === viewerId ? "win" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.chainPiece, state.lastEvent, state.captures, state.phase, state.winnerId, viewerId]);

  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);
  const winnerPlayer = state.winnerId ? players.find((p) => p.id === state.winnerId) : null;

  const displayRows = mySlot === 2 ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayCols = mySlot === 2 ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const handleCellClick = (r: number, c: number) => {
    if (!isMyTurn) return;
    const key = `${r}_${c}`;
    if (selected && destinationsForSelected.has(key)) {
      triggerHaptic(12);
      sendGameAction({ type: "move", from: selected, to: [r, c] });
      setSelected(null);
      return;
    }
    if (movableFromSet.has(key)) {
      playSound("select");
      triggerHaptic(6);
      setSelected([r, c]);
      return;
    }
    if (!state.chainPiece) {
      setSelected(null);
    }
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#1B0D14]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Score Bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-rose-500/45 bg-[#2B1018]/90 px-2.5 py-1.5 shadow-lg">
          <GamePlayerAvatar
            name={p0Id === viewerId ? "You" : p0?.name ?? "Crimson"}
            avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p0Id}
            isWinner={state.winnerId === p0Id}
            isSpeaking={voiceSpeakingIds.includes(p0Id)}
            voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
          <div>
            <p className="text-[11px] font-black text-rose-300">Crimson</p>
            <p className="text-xs font-extrabold text-white">Captures: {state.captures[p0Id] ?? 0}</p>
          </div>
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "playing"}
        />

        <div className="flex items-center gap-2 rounded-2xl border border-slate-400/45 bg-[#1F1726]/90 px-2.5 py-1.5 shadow-lg">
          <div className="text-right">
            <p className="text-[11px] font-black text-slate-200">Obsidian</p>
            <p className="text-xs font-extrabold text-white">Captures: {state.captures[p1Id] ?? 0}</p>
          </div>
          <GamePlayerAvatar
            name={p1Id === viewerId ? "You" : p1?.name ?? "Obsidian"}
            avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p1Id}
            isWinner={state.winnerId === p1Id}
            isSpeaking={voiceSpeakingIds.includes(p1Id)}
            voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
        </div>
      </div>

      {/* 8x8 Draughts Board */}
      <div
        style={{ width: "min(94vw, 400px, calc(100dvh - 225px))" }}
        className="relative z-10 mx-auto my-1 flex flex-col items-center px-2"
      >
        <div className="gm-board-3d-frame w-full overflow-hidden rounded-2xl border-[4px] border-amber-500/60 bg-[#3E1F0D] p-1.5">
          <div className="grid grid-cols-8 overflow-hidden rounded-xl">
            {displayRows.map((r) =>
              displayCols.map((c) => {
                const isDark = (r + c) % 2 === 1;
                const cell = state.board[r]?.[c] ?? 0;
                const key = `${r}_${c}`;
                const isSelected = selected?.[0] === r && selected?.[1] === c;
                const canMoveFrom = movableFromSet.has(key);
                const destCapture = destinationsForSelected.get(key);
                const isDest = destCapture !== undefined;
                const isP1 = cell === 1 || cell === 3;
                const isKing = cell === 3 || cell === 4;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleCellClick(r, c)}
                    aria-label={`Row ${r + 1} Col ${c + 1}`}
                    className={`relative flex aspect-square items-center justify-center ${
                      isDark ? "bg-[#292524]" : "bg-[#FDE68A]"
                    }`}
                  >
                    {isDest && (
                      <span
                        className={`h-4 w-4 rounded-full ${
                          destCapture
                            ? "bg-emerald-400 ring-4 ring-emerald-200/60"
                            : "bg-amber-300/90 ring-2 ring-white/50"
                        }`}
                      />
                    )}
                    {cell !== 0 && (
                      <span
                        className={`flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 transition-transform ${
                          isSelected
                            ? "scale-110 border-amber-300 ring-2 ring-amber-400"
                            : canMoveFrom
                              ? "border-emerald-300"
                              : isP1
                                ? "border-rose-300/70"
                                : "border-slate-400/70"
                        }`}
                        style={{
                          background: isP1
                            ? "radial-gradient(circle at 30% 25%, #FB7185, #DC2626 60%, #7F1D1D)"
                            : "radial-gradient(circle at 30% 25%, #52525B, #18181B 65%, #09090B)"
                        }}
                      >
                        {isKing && <span className="text-xs font-black text-amber-300">♛</span>}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <p className="mt-2 rounded-full bg-[#2B1018]/90 px-3.5 py-1 text-xs font-bold text-amber-100 ring-1 ring-white/15">
          {state.chainPiece && isMyTurn
            ? "🔥 Multi-jump available! Continue jumping."
            : isMyTurn
              ? "Your turn — tap a piece to move"
              : state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Checkers Champion!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Draw"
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
