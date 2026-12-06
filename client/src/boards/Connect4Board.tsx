import { useEffect, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { Connect4PublicState } from "@shared/games/connect4/types";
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

interface Connect4BoardProps {
  state: Connect4PublicState;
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

export function Connect4Board({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "cyber-cyan",
  turnDeadline = null,
  turnTimerSeconds = 30,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: Connect4BoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const prevSeqRef = useRef<number>(state.lastDrop?.seq ?? 0);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;

  useEffect(() => {
    const seq = state.lastDrop?.seq ?? 0;
    if (seq > prevSeqRef.current) {
      prevSeqRef.current = seq;
      playSound("wood_tap");
      if (state.phase !== "playing" && state.roundWinnerId) {
        playSound("win");
        triggerHaptic([15, 25, 20]);
      }
    }
  }, [state.lastDrop?.seq, state.phase, state.roundWinnerId]);

  const winSet = new Set(state.winningCells.map(([r, c]) => `${r}_${c}`));
  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);

  const winnerId = state.matchWinnerId ?? state.roundWinnerId;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const handleDrop = (col: number) => {
    if (!isMyTurn) return;
    if (state.board[0]![col] !== 0) return;
    triggerHaptic(10);
    sendGameAction({ type: "drop", col });
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Player Scoreboard */}
      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-[#FF4D6D]/45 bg-[#230D40]/90 px-2.5 py-1.5 shadow-lg">
          <GamePlayerAvatar
            name={p0Id === viewerId ? "You" : p0?.name ?? "P1"}
            avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p0Id}
            isWinner={winnerId === p0Id}
            isSpeaking={voiceSpeakingIds.includes(p0Id)}
            voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
          <div className="text-left">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#FF304D] ring-1 ring-white/70" />
            <p className="font-mono text-sm font-black text-white">
              {state.scores[p0Id] ?? 0}/{Math.ceil(state.config.bestOf / 2)}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <span className="rounded-full border border-[#BD83FF]/35 bg-[#2A114B]/90 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#FFD43B]">
            Round {state.roundNumber} · BO{state.config.bestOf}
          </span>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase === "playing"}
          />
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-[#FFD43B]/45 bg-[#230D40]/90 px-2.5 py-1.5 shadow-lg">
          <div className="text-right">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#FFD43B] ring-1 ring-white/70" />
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

      {/* Interactive 7x6 Glossy Rack */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-2 py-1">
        <div
          style={{ width: "min(94vw, 430px, calc((100dvh - 225px) * 1.15))" }}
          className="rounded-[24px] border-2 border-[#60A5FA]/50 bg-gradient-to-b from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A] p-2 shadow-[0_18px_42px_rgba(0,0,0,0.75),inset_0_2px_3px_rgba(255,255,255,0.45)]"
        >
          <div className="grid grid-cols-7 gap-1.5">
            {state.board.map((row, rIdx) =>
              row.map((cell, cIdx) => {
                const isLast =
                  state.lastDrop?.row === rIdx && state.lastDrop?.col === cIdx;
                const isWin = winSet.has(`${rIdx}_${cIdx}`);
                const canClickCol = isMyTurn && state.board[0]![cIdx] === 0;
                const colHover = hoverCol === cIdx && canClickCol && cell === 0 && rIdx === 0;

                return (
                  <button
                    key={`${rIdx}_${cIdx}`}
                    type="button"
                    disabled={!canClickCol}
                    onMouseEnter={() => setHoverCol(cIdx)}
                    onMouseLeave={() => setHoverCol(null)}
                    onClick={() => handleDrop(cIdx)}
                    aria-label={`Drop disc in column ${cIdx + 1}`}
                    className={`relative aspect-square w-full rounded-full transition-transform duration-150 ${
                      canClickCol ? "cursor-pointer active:scale-95" : "cursor-default"
                    }`}
                    style={{
                      background:
                        cell === 1
                          ? "radial-gradient(circle at 32% 28%, #FF8FA3 0%, #FF304D 52%, #9F0A24 100%)"
                          : cell === 2
                            ? "radial-gradient(circle at 32% 28%, #FFF3A1 0%, #FFD43B 54%, #B87600 100%)"
                            : colHover
                              ? "rgba(255,255,255,0.22)"
                              : "radial-gradient(circle at 50% 60%, #09122E 0%, #0F172A 100%)",
                      boxShadow:
                        cell !== 0
                          ? isWin
                            ? "0 0 0 3px #FFFFFF, 0 0 18px #FFD43B, inset 0 2px 4px rgba(255,255,255,0.7)"
                            : "inset 0 2px 3px rgba(255,255,255,0.6), 0 3px 6px rgba(0,0,0,0.55)"
                          : "inset 0 4px 8px rgba(0,0,0,0.75)",
                      transform: isLast ? "scale(1.04)" : undefined
                    }}
                  />
                );
              })
            )}
          </div>
        </div>

        <p className="mt-2.5 rounded-full bg-[#230D40]/90 px-3.5 py-1 text-xs font-extrabold text-[#E9D5FF] ring-1 ring-white/15">
          {isMyTurn ? "Your turn — tap any open column!" : state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
        title={state.phase === "match_over" ? "Connect 4 Champion!" : "Round Complete!"}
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
