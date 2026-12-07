import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Layers, SkipForward } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { formatBluffRank } from "@shared/games/bluff/engine";
import { BLUFF_RANKS, type BluffPublicState, type BluffRank } from "@shared/games/bluff/types";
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
import {
  computeOvalSeats,
  getOvalSeatPlacement
} from "../components/gameplay/shared/ovalTableLayout";
import "../theme/poker.css";

interface BluffBoardProps {
  state: BluffPublicState;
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

export function BluffBoard({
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
}: BluffBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [selectedCards, setSelectedCards] = useState<string[]>([]);
  const [claimRank, setClaimRank] = useState<BluffRank>("A");
  const prevPileRef = useRef(state.pileCount);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;

  useEffect(() => {
    setSelectedCards([]);
  }, [state.pileCount, state.claimedRank, state.phase, currentTurnId]);

  useEffect(() => {
    if (state.pileCount !== prevPileRef.current) {
      playSound("card");
    }
    prevPileRef.current = state.pileCount;
    if (state.lastChallenge?.caughtBluffing) {
      playSound("uno");
      triggerHaptic(22);
    }
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      playSound(state.winnerId === viewerId ? "win" : state.winnerId ? "loss" : "draw");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.pileCount, state.lastChallenge, state.phase, state.winnerId, viewerId]);

  const toggleCard = (card: string) => {
    if (!isMyTurn) return;
    triggerHaptic(6);
    setSelectedCards((prev) => {
      if (prev.includes(card)) return prev.filter((c) => c !== card);
      if (prev.length >= 4) return [...prev.slice(1), card];
      return [...prev, card];
    });
  };

  const seats = computeOvalSeats(state.playerOrder, viewerId, {
    rx: 44,
    ry: 40,
    cx: 50,
    cy: 52
  });

  const winnerPlayer = state.winnerId ? players.find((p) => p.id === state.winnerId) : null;
  const rankLabel = state.claimedRank ? formatBluffRank(state.claimedRank) : null;
  const lastActor = state.lastPlay
    ? players.find((p) => p.id === state.lastPlay!.playerId)
    : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Center Table */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-between px-2 pb-1 pt-1">
        <div className="poker-3d-stage relative mx-auto min-h-[130px] w-full max-w-[1080px] flex-1">
          {/* Felt Oval */}
          <div
            style={{
              left: "50%",
              top: "52%",
              background: boardTheme.tableFeltBg,
              "--poker-rim-border": boardTheme.tableRimBorder,
              "--poker-rim-glow": boardTheme.tableRimShadow
            } as React.CSSProperties}
            className="poker-oval-table absolute z-10 flex h-[52%] min-h-[106px] max-h-[340px] w-[58%] min-w-[196px] max-w-[620px] flex-col items-center justify-center rounded-[999px] px-4 py-2 text-center"
          >
            <div style={{ transform: "translateZ(20px) rotateX(-12deg)" }} className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-black text-[#FFD43B] ring-1 ring-[#FFD43B]/45">
                  <Layers className="h-3.5 w-3.5" />
                  {state.pileCount} Cards in Pile
                </span>
                {rankLabel && (
                  <span className="rounded-full bg-[#942EFF] px-2.5 py-0.5 text-[11px] font-black text-white shadow">
                    Rank: {rankLabel}
                  </span>
                )}
              </div>

              {state.pileCount > 0 ? (
                <div className="flex items-center -space-x-3.5 py-1.5">
                  {Array.from({ length: Math.min(5, state.pileCount) }).map((_, i) => (
                    <PokerCard
                      key={`pile_${i}`}
                      card={null}
                      size="sm"
                      angleClass={
                        i === 0
                          ? "-rotate-12"
                          : i === 1
                            ? "-rotate-6"
                            : i === 3
                              ? "rotate-6"
                              : i === 4
                                ? "rotate-12"
                                : ""
                      }
                    />
                  ))}
                </div>
              ) : (
                <p className="py-2 text-xs font-bold text-white/75">
                  Empty table — lead any rank!
                </p>
              )}

              {state.lastChallenge && (
                <div
                  className={`rounded-2xl border px-3 py-1 text-[11px] font-black shadow-lg ${
                    state.lastChallenge.caughtBluffing
                      ? "border-[#FF304D] bg-[#450A14]/95 text-[#FF8FA3]"
                      : "border-[#19E58B] bg-[#063826]/95 text-[#6EE7B7]"
                  }`}
                >
                  {state.lastChallenge.caughtBluffing ? "🚨 CAUGHT BLUFFING!" : "✓ HONEST PLAY!"}{" "}
                  Revealed {state.lastChallenge.revealedCards.join(" ")}
                </div>
              )}
            </div>
          </div>

          {/* Opponent Seats */}
          {seats.map((seat) => {
            const pid = seat.playerId;
            const pl = players.find((p) => p.id === pid);
            const count = state.handCounts[pid] ?? 0;
            const { style: posStyle, isRightSide } = getOvalSeatPlacement(seat, 52);

            return (
              <div
                key={pid}
                style={posStyle}
                className={`absolute z-20 flex items-center gap-1.5 ${
                  isRightSide ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <GamePlayerAvatar
                  name={pl?.name ?? pid}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={state.phase === "playing" && currentTurnId === pid}
                  isWinner={state.winnerId === pid}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  badgeText={count}
                  size="sm"
                />
              </div>
            );
          })}
        </div>

        {/* Status + Call Bluff CTA */}
        <div className="relative z-20 flex flex-wrap items-center justify-center gap-2 px-2 py-1">
          <span className="rounded-full bg-[#230D40]/95 px-3 py-1 text-xs font-bold text-[#E9D5FF] ring-1 ring-white/15">
            {state.lastEvent}
          </span>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase !== "match_over"}
          />
          {state.lastPlay?.canChallenge && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(18);
                sendGameAction({ type: "call_bluff" });
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF304D] to-[#F97316] px-4 py-1.5 text-xs font-black text-white shadow-[0_0_20px_rgba(255,48,77,0.6)] active:scale-95"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Call {lastActor?.id === viewerId ? "" : `${lastActor?.name ?? "Player"}'s `}Bluff! (
              {state.lastPlay.count}× {formatBluffRank(state.lastPlay.claimedRank)})
            </button>
          )}
        </div>
      </div>

      {/* Bottom Hand + Claim Dock */}
      <div className="gm-card-bottom-dock relative z-20 mx-auto w-full max-w-[980px] space-y-2 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-3 pb-3 pt-1">
        {isMyTurn && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#BD83FF]/30 bg-[#200B3D]/92 px-3 py-2">
            {!state.claimedRank && (
              <div className="flex flex-wrap items-center justify-center gap-1">
                <span className="mr-1 text-[10px] font-black uppercase text-[#FFD43B]">
                  Claim:
                </span>
                {BLUFF_RANKS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setClaimRank(r)}
                    className={`rounded-lg px-2 py-0.5 text-xs font-black transition ${
                      claimRank === r
                        ? "bg-[#FFD43B] text-[#170B2B]"
                        : "bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    {formatBluffRank(r)}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={selectedCards.length === 0}
                onClick={() => {
                  triggerHaptic(12);
                  sendGameAction({
                    type: "play_cards",
                    cards: selectedCards,
                    ...(state.claimedRank ? {} : { claimedRank: claimRank })
                  });
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#12C879] px-3.5 py-1.5 text-xs font-black text-[#052918] shadow active:scale-95 disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                Play {selectedCards.length || ""} as{" "}
                {formatBluffRank(state.claimedRank ?? claimRank)}
              </button>

              {state.claimedRank && (
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "pass" })}
                  className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-extrabold text-white active:scale-95"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Pass
                </button>
              )}
            </div>
          </div>
        )}

        <div className="no-scrollbar flex items-end justify-start overflow-x-auto px-3 pb-1 pt-3 sm:justify-center">
          {state.myHand.map((card, idx) => {
            const selected = selectedCards.includes(card);
            const tilt = (idx - (state.myHand.length - 1) / 2) * 1.4;
            return (
              <button
                key={card}
                type="button"
                disabled={!isMyTurn}
                onClick={() => toggleCard(card)}
                style={{
                  zIndex: selected ? 40 : idx + 1,
                  transform: selected
                    ? "translate3d(0, -14px, 0) scale(1.06)"
                    : `rotate(${tilt.toFixed(1)}deg)`
                }}
                className={`gm-card-fan-btn relative shrink-0 ${
                  idx > 0 ? "-ml-2 sm:-ml-1.5" : ""
                } ${isMyTurn ? "cursor-pointer hover:-translate-y-2.5" : "cursor-default"}`}
              >
                <PokerCard card={card} size="md" highlighted={selected} dealDelayMs={Math.min(idx * 22, 220)} />
              </button>
            );
          })}
        </div>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Bluff Champion!"
        winnerName={winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Winner"}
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
