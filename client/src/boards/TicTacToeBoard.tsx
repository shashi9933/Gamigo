import { useEffect, useRef } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { TicTacToePublicState } from "@shared/games/tictactoe/types";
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

interface TicTacToeBoardProps {
  state: TicTacToePublicState;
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

export function TicTacToeBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "violet-lounge",
  turnDeadline = null,
  turnTimerSeconds = 30,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: TicTacToeBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;
  const isUltimate = state.config.mode === "ultimate";

  useEffect(() => {
    if (state.phase !== "playing" && prevPhaseRef.current === "playing" && state.roundWinnerId) {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.roundWinnerId]);

  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);
  const winnerId = state.matchWinnerId ?? state.roundWinnerId;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;
  const winLineSet = new Set(state.winningSubLine);

  const place = (boardIndex: number, cellIndex: number) => {
    if (!isMyTurn) return;
    playSound("wood_tap");
    triggerHaptic(10);
    sendGameAction({ type: "place", boardIndex, cellIndex });
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Score Header */}
      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-[#22D3EE]/45 bg-[#230D40]/90 px-2.5 py-1.5">
          <GamePlayerAvatar
            name={p0Id === viewerId ? "You" : p0?.name ?? "P1"}
            avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p0Id}
            isWinner={winnerId === p0Id}
            isSpeaking={voiceSpeakingIds.includes(p0Id)}
            voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
          <div>
            <span className="font-display text-xs font-black text-[#22D3EE]">X</span>
            <p className="font-mono text-sm font-black text-white">
              {state.scores[p0Id] ?? 0}/{Math.ceil(state.config.bestOf / 2)}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <span className="rounded-full border border-[#BD83FF]/35 bg-[#2A114B]/90 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#FFD43B]">
            {isUltimate ? "Ultimate 9×9" : "Classic 3×3"} · R{state.roundNumber}
          </span>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase === "playing"}
          />
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-[#F472B6]/45 bg-[#230D40]/90 px-2.5 py-1.5">
          <div className="text-right">
            <span className="font-display text-xs font-black text-[#FF4D8D]">O</span>
            <p className="font-mono text-sm font-black text-white">
              {state.scores[p1Id] ?? 0}/{Math.ceil(state.config.bestOf / 2)}
            </p>
          </div>
          <GamePlayerAvatar
            name={p1Id === viewerId ? "You" : p1?.name ?? "P2"}
            avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p1Id}
            isWinner={winnerId === p1Id}
            isSpeaking={voiceSpeakingIds.includes(p1Id)}
            voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
        </div>
      </div>

      {/* Board */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-2 py-1">
        {!isUltimate ? (
          <div
            style={{ width: "min(88vw, 340px, calc(100dvh - 230px))" }}
            className="grid aspect-square grid-cols-3 gap-2 rounded-[26px] border-2 border-[#BD83FF]/45 bg-[#200B3D]/92 p-2.5 shadow-2xl"
          >
            {state.boards[0]!.map((cell, cIdx) => {
              const playable = isMyTurn && cell === 0;
              const isWinCell = winLineSet.has(cIdx);
              return (
                <button
                  key={cIdx}
                  type="button"
                  disabled={!playable}
                  onClick={() => place(0, cIdx)}
                  className={`flex items-center justify-center rounded-2xl border text-5xl font-black transition active:scale-95 ${
                    isWinCell
                      ? "border-[#FFD43B] bg-[#FFD43B]/20 ring-2 ring-[#FFD43B]"
                      : playable
                        ? "border-[#BD83FF]/35 bg-[#2E1356] hover:bg-[#3A196E]"
                        : "border-white/10 bg-[#17092E]"
                  }`}
                >
                  {cell === 1 ? (
                    <span className="text-[#22D3EE] drop-shadow-[0_0_12px_rgba(34,211,238,0.65)]">
                      ✕
                    </span>
                  ) : cell === 2 ? (
                    <span className="text-[#FF4D8D] drop-shadow-[0_0_12px_rgba(255,77,141,0.65)]">
                      ◯
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            style={{ width: "min(94vw, 390px, calc(100dvh - 230px))" }}
            className="grid aspect-square grid-cols-3 gap-1.5 rounded-[24px] border-2 border-[#BD83FF]/45 bg-[#1B0933]/95 p-2 shadow-2xl"
          >
            {state.boards.map((subBoard, bIdx) => {
              const subWinner = state.subWinners[bIdx]!;
              const isForced =
                state.phase === "playing" &&
                (state.forcedBoard === null || state.forcedBoard === bIdx) &&
                subWinner === 0;
              const isMacroWin = winLineSet.has(bIdx);

              return (
                <div
                  key={bIdx}
                  className={`relative grid grid-cols-3 gap-0.5 rounded-xl border p-1 transition ${
                    isMacroWin
                      ? "border-[#FFD43B] bg-[#FFD43B]/20 ring-2 ring-[#FFD43B]"
                      : isForced && isMyTurn
                        ? "border-[#19E58B] bg-[#19E58B]/10 ring-1 ring-[#19E58B]"
                        : "border-white/15 bg-[#130624]"
                  }`}
                >
                  {subBoard.map((cell, cIdx) => {
                    const playable = isMyTurn && isForced && cell === 0;
                    return (
                      <button
                        key={cIdx}
                        type="button"
                        disabled={!playable}
                        onClick={() => place(bIdx, cIdx)}
                        className={`flex aspect-square items-center justify-center rounded text-xs font-black transition ${
                          playable
                            ? "bg-[#2C1252] hover:bg-[#3B1B6E] active:scale-90"
                            : "bg-black/35"
                        }`}
                      >
                        {cell === 1 ? (
                          <span className="text-[#22D3EE]">✕</span>
                        ) : cell === 2 ? (
                          <span className="text-[#FF4D8D]">◯</span>
                        ) : null}
                      </button>
                    );
                  })}

                  {subWinner !== 0 && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-[#130624]/82 text-3xl font-black">
                      {subWinner === 1 ? (
                        <span className="text-[#22D3EE]">✕</span>
                      ) : subWinner === 2 ? (
                        <span className="text-[#FF4D8D]">◯</span>
                      ) : (
                        <span className="text-sm text-[#D8C9EA]">TIE</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <p className="mt-2.5 rounded-full bg-[#230D40]/90 px-3.5 py-1 text-xs font-extrabold text-[#E9D5FF] ring-1 ring-white/15">
          {isMyTurn ? "Your turn!" : state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
        title={state.phase === "match_over" ? "Tic-Tac-Toe Winner!" : "Round Complete!"}
        winnerName={winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Draw"}
        winnerAvatarUrl={
          winnerId ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players) : null
        }
        subtitle={state.lastEvent}
        primaryActionLabel={
          state.phase === "round_over" && isHost ? "Next Round" : undefined
        }
        onPrimaryAction={
          state.phase === "round_over" && isHost
            ? () => sendGameAction({ type: "next_round" })
            : undefined
        }
        isHost={isHost}
        onRematch={state.phase === "match_over" ? () => send({ type: "rematch" }) : undefined}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
