import { useEffect, useRef } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { RpsMove, RpsPublicState } from "@shared/games/rps/types";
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

interface RpsBoardProps {
  state: RpsPublicState;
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

const MOVE_META: Record<RpsMove, { emoji: string; label: string; color: string }> = {
  rock: { emoji: "✊", label: "Rock", color: "from-[#3B82F6] to-[#1D4ED8]" },
  paper: { emoji: "✋", label: "Paper", color: "from-[#F59E0B] to-[#D97706]" },
  scissors: { emoji: "✌️", label: "Scissors", color: "from-[#F43F5E] to-[#BE123C]" },
  lizard: { emoji: "🦎", label: "Lizard", color: "from-[#10B981] to-[#047857]" },
  spock: { emoji: "🖖", label: "Spock", color: "from-[#8B5CF6] to-[#5B21B6]" }
};

export function RpsBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "sunset-rose",
  turnDeadline = null,
  turnTimerSeconds = 30,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: RpsBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isSeated = state.playerOrder.includes(viewerId);
  const availableMoves: RpsMove[] =
    state.config.variant === "spock"
      ? ["rock", "paper", "scissors", "lizard", "spock"]
      : ["rock", "paper", "scissors"];

  useEffect(() => {
    if (state.phase !== "picking" && prevPhaseRef.current === "picking") {
      const iWon = state.roundWinnerIds.includes(viewerId);
      const isTie = state.roundWinnerIds.length === 0;
      playSound(iWon ? "win" : isTie ? "draw" : "loss");
      triggerHaptic(18);
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.roundWinnerIds, viewerId]);

  const winnerId = state.matchWinnerIds[0] ?? state.roundWinnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between px-4 pt-3">
        <span className="rounded-full border border-[#FFD43B]/45 bg-[#230D40]/90 px-3 py-1 text-xs font-black text-[#FFD43B]">
          Round {state.roundNumber} · First to {state.config.targetWins}
        </span>
        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "picking"}
        />
      </div>

      {/* Arena Center */}
      <div className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-3">
        <div className="flex flex-wrap items-center justify-center gap-3">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const locked = state.pickedIds.includes(pid);
            const revealed = state.revealedPicks[pid];
            const isRoundWin = state.roundWinnerIds.includes(pid);

            return (
              <div
                key={pid}
                className={`flex min-w-[104px] flex-col items-center rounded-2xl border p-3 transition ${
                  isRoundWin
                    ? "border-[#FFD43B] bg-[#FFD43B]/15 ring-2 ring-[#FFD43B]/60"
                    : "border-white/15 bg-[#200B3D]/90"
                }`}
              >
                <GamePlayerAvatar
                  name={pid === viewerId ? "You" : pl?.name ?? pid}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={state.phase === "picking" && !locked}
                  isWinner={isRoundWin}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                />

                <div className="mt-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-black/40 text-2xl">
                  {state.phase === "picking"
                    ? pid === viewerId && state.myPick
                      ? MOVE_META[state.myPick].emoji
                      : locked
                        ? "🔒"
                        : "⏳"
                    : revealed
                      ? MOVE_META[revealed].emoji
                      : "—"}
                </div>

                <span className="mt-1.5 font-mono text-xs font-black text-[#19E58B]">
                  {state.scores[pid] ?? 0} / {state.config.targetWins} W
                </span>
              </div>
            );
          })}
        </div>

        {/* Secret Throw Picker */}
        {state.phase === "picking" && isSeated && (
          <div className="w-full max-w-md space-y-2 rounded-3xl border border-[#BD83FF]/35 bg-[#200B3D]/94 p-3.5 text-center shadow-2xl">
            <p className="text-xs font-extrabold text-[#E9D5FF]">
              {state.myPick
                ? `Locked in ${MOVE_META[state.myPick].emoji} ${MOVE_META[state.myPick].label}! Waiting on others...`
                : "Tap your secret move:"}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {availableMoves.map((move) => {
                const meta = MOVE_META[move];
                const chosen = state.myPick === move;
                return (
                  <button
                    key={move}
                    type="button"
                    disabled={Boolean(state.myPick)}
                    onClick={() => {
                      playSound("card");
                      triggerHaptic(12);
                      sendGameAction({ type: "pick", move });
                    }}
                    className={`flex flex-col items-center rounded-2xl border px-4 py-2.5 text-white shadow-lg transition active:scale-95 bg-gradient-to-b ${meta.color} ${
                      chosen
                        ? "border-[#FFD43B] ring-2 ring-[#FFD43B] scale-105"
                        : state.myPick
                          ? "border-white/10 opacity-45"
                          : "border-white/40 hover:-translate-y-0.5"
                    }`}
                  >
                    <span className="text-2xl leading-none">{meta.emoji}</span>
                    <span className="mt-1 text-[11px] font-black">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
        title={state.phase === "match_over" ? "Showdown Champion!" : "Round Result!"}
        winnerName={
          state.roundWinnerIds.length === 0
            ? "Tie Round!"
            : winnerPlayer
              ? winnerPlayer.id === viewerId
                ? "You"
                : winnerPlayer.name
              : "Winner"
        }
        winnerAvatarUrl={
          winnerId ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players) : null
        }
        subtitle={state.lastEvent}
        primaryActionLabel={
          state.phase === "round_over" && isHost ? "Next Throw" : undefined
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
