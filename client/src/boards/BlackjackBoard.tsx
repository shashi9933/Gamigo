import { useEffect, useRef } from "react";
import { Coins, Flame, Hand, Plus } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { scoreBlackjackHand } from "@shared/games/blackjack/engine";
import type { BlackjackPublicState } from "@shared/games/blackjack/types";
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
import {
  computeOvalSeats,
  getOvalSeatPlacement
} from "../components/gameplay/shared/ovalTableLayout";
import { PokerCard } from "../components/gameplay/poker/PokerCard";
import "../theme/poker.css";

interface BlackjackBoardProps {
  state: BlackjackPublicState;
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

const OUTCOME_BADGE: Record<string, { label: string; cls: string }> = {
  blackjack: { label: "BLACKJACK 3:2!", cls: "bg-[#FFD43B] text-[#170B2B]" },
  win: { label: "WIN!", cls: "bg-[#12C879] text-[#052918]" },
  push: { label: "PUSH", cls: "bg-white/20 text-white" },
  bust: { label: "BUST", cls: "bg-[#FF304D] text-white" },
  lose: { label: "DEALER WINS", cls: "bg-rose-500/30 text-rose-200" }
};

export function BlackjackBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "emerald-jade",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: BlackjackBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const mySeat = state.players[viewerId];
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;

  useEffect(() => {
    if (state.phase === "round_over" && prevPhaseRef.current === "playing") {
      if (mySeat?.outcome === "win" || mySeat?.outcome === "blackjack") {
        playSound("win");
      } else if (mySeat?.outcome === "push") {
        playSound("draw");
      } else {
        playSound("loss");
      }
    }
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      playSound(state.matchWinnerIds.includes(viewerId) ? "win" : "loss");
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, mySeat?.outcome, state.matchWinnerIds, viewerId]);

  const seats = computeOvalSeats(state.playerOrder, viewerId, {
    rx: 44,
    ry: 40,
    cx: 50,
    cy: 52
  });

  const myEval = mySeat && mySeat.cards.length > 0 ? scoreBlackjackHand(mySeat.cards) : null;
  const myBadge = mySeat?.outcome ? OUTCOME_BADGE[mySeat.outcome] : null;
  const winnerId = state.matchWinnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Center 3D Oval Table Stage (matching Teen Patti architecture) */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-between px-2 pb-1 pt-1">
        <div className="poker-3d-stage relative mx-auto min-h-[130px] w-full max-w-[1080px] flex-1">
          {/* 3D Felt Oval holding Dealer Cards */}
          <div
            style={
              {
                left: "50%",
                top: "52%",
                background: boardTheme.tableFeltBg,
                "--poker-rim-border": boardTheme.tableRimBorder,
                "--poker-rim-glow": boardTheme.tableRimShadow
              } as React.CSSProperties
            }
            className="poker-oval-table absolute z-10 flex h-[56%] min-h-[112px] max-h-[340px] w-[64%] min-w-[215px] max-w-[640px] flex-col items-center justify-center rounded-[999px] px-4 text-center"
          >
            <div
              style={{ transform: "translateZ(20px) rotateX(-12deg)" }}
              className="flex flex-col items-center gap-1"
            >
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#FFD43B] ring-1 ring-[#FFD43B]/40">
                  R{state.roundNumber}/{state.config.rounds}
                </span>
                <span className="rounded-full border border-[#00D9A0]/45 bg-[#04241B]/90 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#6EE7B7]">
                  Dealer {state.dealerTotal !== null ? `· ${state.dealerTotal}` : ""}
                </span>
              </div>

              <div className="flex min-h-[48px] items-center justify-center -space-x-1.5 py-0.5 sm:min-h-[58px]">
                {state.dealerCards.length > 0 ? (
                  state.dealerCards.map((c, idx) => (
                    <PokerCard
                      key={`dealer_${state.roundNumber}_${idx}`}
                      card={c}
                      size="sm"
                      showdownReveal={state.phase !== "playing" && idx === 1}
                      flipDeal={Boolean(c) && idx !== 1}
                      dealDelayMs={idx * 90}
                    />
                  ))
                ) : (
                  <span className="py-2 text-[11px] font-bold text-white/75">
                    Place chip bets to deal cards...
                  </span>
                )}
              </div>

              <span className="hidden text-[9.5px] font-black uppercase tracking-[0.22em] text-[#FFD43B]/45 sm:inline">
                BLACKJACK PAYS 3 TO 2
              </span>
            </div>
          </div>

          {/* Radial Opponent Seats Outside Oval Rim */}
          {seats.map((seat) => {
            const pid = seat.playerId;
            const pl = players.find((p) => p.id === pid);
            const ps = state.players[pid]!;
            const evalP = ps.cards.length > 0 ? scoreBlackjackHand(ps.cards) : null;
            const badge = ps.outcome ? OUTCOME_BADGE[ps.outcome] : null;
            const active =
              (state.phase === "playing" && currentTurnId === pid) ||
              (state.phase === "betting" && ps.bet === 0);
            const { style: posStyle, isRightSide } = getOvalSeatPlacement(seat, 52);

            return (
              <div
                key={pid}
                style={posStyle}
                className={`absolute z-20 flex items-center gap-1.5 ${
                  isRightSide ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div className="flex flex-col items-center">
                  <GamePlayerAvatar
                    name={pl?.name ?? pid}
                    avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    isActive={active}
                    isWinner={ps.outcome === "win" || ps.outcome === "blackjack"}
                    isSpeaking={voiceSpeakingIds.includes(pid)}
                    voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                    size="sm"
                    hideName
                  />
                  <div className="mt-0.5 flex flex-col items-center rounded-xl bg-[#170B2B]/92 px-2 py-0.5 shadow">
                    <span className="max-w-[70px] truncate text-[10px] font-black text-white">
                      {pl?.name ?? pid}
                    </span>
                    <span className="font-mono text-[9px] font-black text-[#FFD43B]">
                      ${ps.bankroll}
                      {ps.bet > 0 ? ` · $${ps.bet}` : ""}
                    </span>
                  </div>
                </div>

                {(ps.cards.length > 0 || badge) && (
                  <div className="flex flex-col items-center gap-0.5">
                    {ps.cards.length > 0 && (
                      <div className="flex items-center -space-x-2">
                        {ps.cards.map((c, idx) => (
                          <PokerCard
                            key={`${pid}_${state.roundNumber}_${idx}`}
                            card={c}
                            size="xs"
                            angleClass={idx === 0 ? "-rotate-6" : idx === 1 ? "rotate-6" : ""}
                            flipDeal
                            dealDelayMs={idx * 75}
                          />
                        ))}
                      </div>
                    )}
                    {(evalP || badge) && (
                      <div className="flex items-center gap-1">
                        {evalP && (
                          <span className="rounded-full bg-black/75 px-1.5 py-px font-mono text-[9px] font-black text-white">
                            {evalP.total}
                          </span>
                        )}
                        {badge && (
                          <span className={`rounded-full px-1.5 py-px text-[8px] font-black ${badge.cls}`}>
                            {badge.label}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Status Pill + Timer */}
        <div className="relative z-20 flex items-center gap-2 py-0.5">
          <span className="max-w-[68vw] truncate rounded-full bg-[#230D40]/95 px-3 py-1 text-[11px] font-bold text-[#E9D5FF] ring-1 ring-white/15 sm:text-xs">
            {state.lastEvent}
          </span>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase === "betting" || state.phase === "playing"}
          />
        </div>
      </div>

      {/* Bottom Dock (Viewer Seat, Cards, and Betting/Play Actions — matching Teen Patti) */}
      {mySeat && (
        <div className="gm-card-bottom-dock relative z-20 mx-auto flex w-full max-w-[960px] shrink-0 flex-wrap items-center justify-between gap-2.5 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-3 pt-1 pb-[max(0.55rem,env(safe-area-inset-bottom))] sm:px-4">
          <div className="flex items-center gap-2.5">
            <GamePlayerAvatar
              name="You"
              avatarUrl={viewerAvatarUrl}
              isActive={
                (state.phase === "playing" && currentTurnId === viewerId) ||
                (state.phase === "betting" && mySeat.bet === 0)
              }
              isWinner={mySeat.outcome === "win" || mySeat.outcome === "blackjack"}
              isSpeaking={voiceSpeakingIds.includes(viewerId)}
              voiceState={resolveAvatarVoiceState(viewerId, voicePeerIds, voiceMutedIds)}
              subLabel={`$${mySeat.bankroll}${mySeat.bet > 0 ? ` · $${mySeat.bet}` : ""}`}
              size="sm"
              hideName
            />

            <div className="flex items-center -space-x-1.5 py-0.5">
              {mySeat.cards.map((c, idx) => (
                <div
                  key={`me_${state.roundNumber}_${idx}`}
                  className={`gm-card-fan-btn ${
                    idx === 0 ? "-rotate-6" : idx === mySeat.cards.length - 1 ? "rotate-6" : "-translate-y-0.5"
                  }`}
                >
                  <PokerCard
                    card={c}
                    size="sm"
                    flipDeal
                    dealDelayMs={idx * 75}
                  />
                </div>
              ))}
            </div>

            {(myEval || myBadge) && (
              <div className="flex flex-col items-start gap-0.5">
                {myEval && (
                  <span className="rounded-full bg-black/70 px-2 py-0.5 font-mono text-[11px] font-black text-white ring-1 ring-white/15">
                    {myEval.total}
                  </span>
                )}
                {myBadge && (
                  <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-black ${myBadge.cls}`}>
                    {myBadge.label}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {state.phase === "betting" && mySeat.bet === 0 && (
              <>
                <span className="text-[11px] font-extrabold text-[#FFD43B]">Bet:</span>
                {([50, 100, 250] as const).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      playSound("chip");
                      triggerHaptic(12);
                      sendGameAction({ type: "place_bet", amount: amt });
                    }}
                    className="poker-chip-disc inline-flex items-center gap-1 rounded-full border-2 border-white/80 bg-gradient-to-b from-[#FFD43B] to-[#F59E0B] px-3 py-1.5 text-xs font-black text-[#170B2B] transition-transform hover:-translate-y-0.5 active:scale-95"
                  >
                    <Coins className="h-3.5 w-3.5" />${amt}
                  </button>
                ))}
              </>
            )}

            {isMyTurn && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    playSound("card");
                    triggerHaptic(10);
                    sendGameAction({ type: "hit" });
                  }}
                  className="inline-flex items-center gap-1 rounded-2xl bg-[#12C879] px-4 py-2 text-xs font-black text-[#052918] shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Hit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound("chip");
                    triggerHaptic(10);
                    sendGameAction({ type: "stand" });
                  }}
                  className="inline-flex items-center gap-1 rounded-2xl bg-[#38BDF8] px-4 py-2 text-xs font-black text-[#042130] shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
                >
                  <Hand className="h-3.5 w-3.5" />
                  Stand
                </button>
                {mySeat.cards.length === 2 && mySeat.bankroll >= mySeat.bet && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("chip");
                      triggerHaptic(14);
                      sendGameAction({ type: "double_down" });
                    }}
                    className="inline-flex items-center gap-1 rounded-2xl bg-[#FFD43B] px-3.5 py-2 text-xs font-black text-[#170B2B] shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    Double
                  </button>
                )}
              </>
            )}

            {state.phase === "round_over" && isHost && (
              <button
                type="button"
                onClick={() => sendGameAction({ type: "next_round" })}
                className="gm-create-btn rounded-2xl px-4 py-2 text-xs font-black"
              >
                Next Round Betting
              </button>
            )}
          </div>
        </div>
      )}

      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
        title={state.phase === "match_over" ? "Blackjack Champion!" : "Round Settled!"}
        winnerName={winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Dealer"}
        winnerAvatarUrl={
          winnerId ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players) : null
        }
        subtitle={state.lastEvent}
        primaryActionLabel={state.phase === "round_over" && isHost ? "Next Round" : undefined}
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
