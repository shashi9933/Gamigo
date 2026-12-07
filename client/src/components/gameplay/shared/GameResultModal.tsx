import { useEffect, useState, type ReactNode } from "react";
import { Check, Coins, Crown, DoorOpen, Flame, Hand, Play, RotateCcw, Star, UserPlus } from "lucide-react";
import type { GameId } from "@shared/engine";
import { useLastMatchReward } from "../../../hooks/useCareerStats";
import { useRoomActionBridge } from "../../../utils/roomActionBridge";
import { ConfettiCanvas } from "./ConfettiCanvas";

const QUICK_NEXT_GAMES: { id: GameId; label: string; icon: string }[] = [
  { id: "uno", label: "UNO", icon: "🃏" },
  { id: "ludo", label: "Ludo", icon: "🎲" },
  { id: "poker", label: "Poker", icon: "♠️" },
  { id: "snakes", label: "Snakes", icon: "🐍" },
  { id: "imposter", label: "Imposter", icon: "🎭" },
  { id: "spyfall", label: "Spyfall", icon: "🕵️" },
  { id: "wordle", label: "Wordle", icon: "🟩" },
  { id: "scribble", label: "Scribble", icon: "🎨" }
];

interface GameResultModalProps {
  open: boolean;
  title: string;
  winnerName: string | null;
  winnerAvatarUrl?: string | null;
  subtitle: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  reviewActionLabel?: string;
  onReviewAction?: () => void;
  isHost: boolean;
  onRematch?: () => void;
  onBackToLobby: () => void;
  extraContent?: ReactNode;
}

export function GameResultModal({
  open,
  title,
  winnerName,
  winnerAvatarUrl,
  subtitle,
  primaryActionLabel,
  onPrimaryAction,
  reviewActionLabel,
  onReviewAction,
  isHost,
  onRematch,
  onBackToLobby,
  extraContent
}: GameResultModalProps) {
  const lastReward = useLastMatchReward();
  const roomActions = useRoomActionBridge();
  const [sentGg, setSentGg] = useState(false);

  useEffect(() => {
    if (!open) {
      setSentGg(false);
    }
  }, [open]);

  if (!open) return null;
  const showReward = Boolean(lastReward && Date.now() - lastReward.recordedAt < 10 * 60_000);

  const rematchVoters = roomActions.postMatchVotes.rematchPlayerIds ?? [];
  const nextGameVotes = roomActions.postMatchVotes.nextGameVotes ?? {};
  const myVotedRematch = Boolean(
    roomActions.viewerId && rematchVoters.includes(roomActions.viewerId)
  );

  const nextGameOptions = QUICK_NEXT_GAMES.filter(
    (g) => g.id !== roomActions.selectedGame
  )
    .map((g) => ({
      ...g,
      voters: nextGameVotes[g.id] ?? []
    }))
    .sort((a, b) => b.voters.length - a.voters.length)
    .slice(0, 6);

  const topVotedNextGame = nextGameOptions.find((g) => g.voters.length > 0) ?? null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
      <div className="gm-glass-card relative max-h-[90vh] w-full max-w-xs overflow-y-auto rounded-[26px] p-5 text-center">
        <ConfettiCanvas />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FFE885]/60 bg-gradient-to-b from-[#FFE055] to-[#F57C00] shadow-[0_0_24px_rgba(255,212,59,0.65)]">
          <Crown className="h-6 w-6 fill-[#4B2300] text-[#FFF8CC]" />
        </div>

        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#FFD43B]/15 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#FFD43B]">
          <span>{title}</span>
        </div>

        {winnerAvatarUrl && (
          <div className="mt-3 flex flex-col items-center">
            <div className="relative">
              <img
                src={winnerAvatarUrl}
                alt={winnerName ?? "Winner"}
                className="h-20 w-20 rounded-full object-cover ring-4 ring-[#FFD43B] shadow-[0_0_28px_rgba(255,212,59,0.65)]"
              />
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-[#FFE885] bg-gradient-to-r from-[#FF9E24] to-[#FFD43B] px-2.5 py-0.5 text-[10px] font-black text-[#170B2B] shadow">
                Winner
              </span>
            </div>
            {winnerName && (
              <p className="mt-3 font-display text-xl font-bold text-white">
                {winnerName}
              </p>
            )}
          </div>
        )}

        <p className="mt-1.5 text-xs font-semibold text-[#D8C9EA]">{subtitle}</p>

        {showReward && lastReward && (
          <div className="mt-3 space-y-1.5 rounded-2xl border border-[#BD83FF]/30 bg-[#170B2B]/90 px-3 py-2">
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-black">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#942EFF]/30 px-2 py-0.5 text-[#E9D5FF]">
                <Star className="h-3 w-3 fill-[#FFD43B] text-[#FFD43B]" />+
                {lastReward.pointsEarned} Pts
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFD43B]/20 px-2 py-0.5 text-[#FFD43B]">
                <Coins className="h-3 w-3" />+{lastReward.coinsEarned}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#19E58B]/20 px-2 py-0.5 text-[#19E58B]">
                +{lastReward.xpEarned} XP
              </span>
              {lastReward.newStreak >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FF9E24]/25 px-2 py-0.5 text-[#FF9E24]">
                  <Flame className="h-3 w-3 fill-[#FF9E24]" />
                  {lastReward.newStreak} Streak
                </span>
              )}
            </div>
            {lastReward.mvpBadge && (
              <div className="rounded-xl border border-[#FFD43B]/35 bg-[#2A144D] px-2.5 py-1.5 text-[11px] font-extrabold text-[#FFD43B]">
                {lastReward.mvpBadge.emoji} MVP Highlight: {lastReward.mvpBadge.title}
                <span className="ml-1 text-[10px] font-bold text-[#A7F3D0]">
                  (+{lastReward.mvpBadge.bonusCoins} Coins · +{lastReward.mvpBadge.bonusXp} XP)
                </span>
              </div>
            )}
            {lastReward.newlyUnlockedAchievements.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
                {lastReward.newlyUnlockedAchievements.map((ach) => (
                  <span
                    key={ach.id}
                    className="rounded-full bg-[#19E58B]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#19E58B]"
                  >
                    {ach.badge} Unlocked: {ach.title} (+{ach.rewardCoins})
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {extraContent && <div className="mt-3">{extraContent}</div>}

        {roomActions.send && (
          <div className="mt-3 space-y-2 rounded-2xl border border-[#BD83FF]/25 bg-[#170B2B]/85 p-2.5 text-left">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#BD83FF]">
                Quick Vote Next
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    roomActions.send?.({
                      type: "vote_post_match",
                      kind: "rematch"
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold transition active:scale-95 ${
                    myVotedRematch
                      ? "border-[#12C879] bg-[#12C879]/25 text-[#19E58B]"
                      : "border-white/20 bg-white/10 text-white hover:bg-white/15"
                  }`}
                >
                  {myVotedRematch ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Flame className="h-3 w-3 text-[#FFD43B]" />
                  )}
                  <span>Rematch</span>
                  {rematchVoters.length > 0 && (
                    <span className="rounded-full bg-black/40 px-1.5 text-[9.5px] text-[#FFD43B]">
                      {rematchVoters.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  disabled={sentGg}
                  onClick={() => {
                    setSentGg(true);
                    roomActions.send?.({
                      type: "reaction",
                      emoji: "👏",
                      soundId: "clapping",
                      label: "GG!"
                    });
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold transition active:scale-95 ${
                    sentGg
                      ? "border-[#FFD43B]/50 bg-[#FFD43B]/20 text-[#FFD43B]"
                      : "border-white/20 bg-white/10 text-white hover:bg-white/15"
                  }`}
                >
                  <Hand className="h-3 w-3" />
                  <span>{sentGg ? "GG!" : "GG"}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {nextGameOptions.map((g) => {
                const votedByMe = Boolean(
                  roomActions.viewerId && g.voters.includes(roomActions.viewerId)
                );
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      roomActions.send?.({
                        type: "vote_post_match",
                        kind: "next_game",
                        game: g.id
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10.5px] font-extrabold transition active:scale-95 ${
                      votedByMe
                        ? "border-[#FFD43B] bg-[#942EFF]/45 text-white shadow"
                        : g.voters.length > 0
                          ? "border-[#BD83FF]/50 bg-[#2A144D] text-[#E9D5FF]"
                          : "border-white/12 bg-black/30 text-[#D8C9EA] hover:bg-white/10"
                    }`}
                  >
                    <span>{g.icon}</span>
                    <span>{g.label}</span>
                    {g.voters.length > 0 && (
                      <span className="rounded-full bg-[#FFD43B] px-1.5 text-[9px] font-black text-[#170B2B]">
                        {g.voters.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {primaryActionLabel && onPrimaryAction && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="gm-create-btn w-full rounded-2xl py-2.5 text-sm font-extrabold"
            >
              {primaryActionLabel}
            </button>
          )}
          {reviewActionLabel && onReviewAction && (
            <button
              type="button"
              onClick={onReviewAction}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#FFD43B]/60 bg-[#34145B] py-2.5 text-xs font-black text-[#FFD43B] shadow active:scale-95"
            >
              <span>{reviewActionLabel}</span>
            </button>
          )}
          {(isHost || !roomActions.isSpectator) && onRematch && (
            <button
              type="button"
              onClick={onRematch}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#12C879] py-2.5 text-sm font-black text-[#052918] shadow active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              1-Tap Rematch
              {rematchVoters.length > 0 ? ` (${rematchVoters.length} voted)` : ""}
            </button>
          )}
          {isHost && topVotedNextGame && roomActions.send && (
            <button
              type="button"
              onClick={() =>
                roomActions.send?.({
                  type: "switch_next_game",
                  game: topVotedNextGame.id
                })
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#FF9E24] to-[#FFD43B] py-2.5 text-xs font-black text-[#170B2B] shadow active:scale-95"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Play {topVotedNextGame.icon} {topVotedNextGame.label} Next ({topVotedNextGame.voters.length}{" "}
              {topVotedNextGame.voters.length === 1 ? "vote" : "votes"})
            </button>
          )}
          {isHost && (
            <button
              type="button"
              onClick={onBackToLobby}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-white/15 py-2.5 text-xs font-extrabold text-white active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Back to Lobby
            </button>
          )}
          {!isHost && (
            <>
              <div className="rounded-xl border border-white/12 bg-black/25 px-3 py-1.5 text-[11px] font-semibold text-[#D8C9EA]">
                Waiting for <span className="font-extrabold text-[#FFD43B]">{roomActions.hostName}</span> or tap <span className="font-extrabold text-[#19E58B]">1-Tap Rematch</span> above
              </div>
              {roomActions.isSpectator && roomActions.send && (
                <button
                  type="button"
                  onClick={() =>
                    roomActions.send?.({
                      type: "queue_next_round",
                      queued: !roomActions.joinNextRoundQueued
                    })
                  }
                  className={`flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-black active:scale-95 ${
                    roomActions.joinNextRoundQueued
                      ? "border border-[#19E58B]/50 bg-[#12C879]/20 text-[#19E58B]"
                      : "bg-[#12C879] text-[#052918]"
                  }`}
                >
                  {roomActions.joinNextRoundQueued ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Queued for Next Round ✓
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5" />
                      Join Next Round
                    </>
                  )}
                </button>
              )}
              {roomActions.onLeaveRoom && (
                <button
                  type="button"
                  onClick={roomActions.onLeaveRoom}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-rose-400/35 bg-rose-500/15 py-2 text-xs font-bold text-rose-200 active:scale-95"
                >
                  <DoorOpen className="h-3.5 w-3.5" />
                  Leave Room
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
