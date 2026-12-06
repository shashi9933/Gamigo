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
  turnTimerSeconds = 30,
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
      playSound(mySeat?.outcome === "win" || mySeat?.outcome === "blackjack" ? "win" : "card");
    }
    if (state.phase === "match_over") {
      playSound("win");
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, mySeat?.outcome]);

  const winnerId = state.matchWinnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Round Pill + Timer */}
      <div className="relative z-20 mx-auto flex w-full max-w-4xl shrink-0 items-center justify-between px-3 pt-1.5 sm:px-4">
        <span className="rounded-full border border-[#FFD43B]/45 bg-[#1C0A34]/90 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FFD43B] shadow">
          Blackjack 21 · Round {state.roundNumber}/{state.config.rounds}
        </span>
        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "betting" || state.phase === "playing"}
        />
      </div>

      {/* 3D Oval Casino Table Stage — Dealer on Felt, Player Hands Cleanly Framed Below */}
      <div className="poker-3d-stage relative flex min-h-0 flex-1 w-full flex-col items-center justify-between gap-1.5 overflow-hidden px-2 py-1 sm:gap-2 sm:px-4 sm:py-2">
        {/* 3D Perspective Dealer Oval */}
        <div
          style={
            {
              background: boardTheme.tableFeltBg,
              boxShadow:
                "0 8px 0 #38180a, 0 0 0 2.5px var(--poker-rim-border, #FFD43B), 0 18px 38px rgba(0,0,0,0.72), inset 0 6px 20px rgba(255,255,255,0.16), inset 0 -12px 24px rgba(0,0,0,0.65)",
              "--poker-rim-border": boardTheme.tableRimBorder,
              transform: "perspective(920px) rotateX(12deg)"
            } as React.CSSProperties
          }
          className="relative z-10 flex w-[min(94vw,740px)] shrink-0 flex-col items-center justify-center gap-1 rounded-[999px] border-[5px] border-[#592b18] px-4 py-2 transition-[background,box-shadow] duration-300 sm:gap-1.5 sm:border-[6px] sm:px-8 sm:py-3"
        >
          {/* Inner casino arc trim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 rounded-[999px] border border-[#FFD43B]/25 bg-[radial-gradient(ellipse_at_50%_38%,rgba(255,255,255,0.12),transparent_70%)] shadow-inner"
          />

          {/* Top Dealer Zone */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="flex items-center gap-2 rounded-full border border-[#00D9A0]/45 bg-[#04241B]/90 px-2.5 py-0.5 shadow">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#6EE7B7]">
                Dealer {state.dealerTotal !== null ? `· ${state.dealerTotal}` : ""}
              </span>
            </div>
            <div className="mt-1 flex min-h-[46px] items-center justify-center -space-x-1.5 sm:min-h-[56px]">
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
          </div>

          {/* Center Blackjack Felt Watermark & Event */}
          <div className="pointer-events-none relative z-10 flex flex-col items-center text-center">
            <span className="hidden text-[9.5px] font-black uppercase tracking-[0.22em] text-[#FFD43B]/45 sm:inline">
              BLACKJACK PAYS 3 TO 2
            </span>
            <span className="max-w-[82vw] truncate rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] font-extrabold text-[#E9D5FF] sm:text-[11px]">
              {state.lastEvent}
            </span>
          </div>
        </div>

        {/* Player Hands Strip Cleanly Below Felt (Zero Felt Overlap or Bottom Clipping) */}
        <div className="relative z-20 flex min-h-0 w-full max-w-4xl flex-1 flex-wrap items-center justify-center gap-2 overflow-y-auto px-1 py-0.5 sm:gap-3">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const ps = state.players[pid]!;
            const evalP = ps.cards.length > 0 ? scoreBlackjackHand(ps.cards) : null;
            const badge = ps.outcome ? OUTCOME_BADGE[ps.outcome] : null;
            const active =
              (state.phase === "playing" && currentTurnId === pid) ||
              (state.phase === "betting" && ps.bet === 0);

            return (
              <div
                key={pid}
                className={`flex min-w-[116px] flex-col items-center rounded-2xl border px-2 py-1.5 shadow-lg backdrop-blur transition-all duration-200 sm:min-w-[132px] sm:px-2.5 ${
                  active
                    ? "border-[#FFD43B] bg-[#261144]/95 ring-2 ring-[#FFD43B]/65"
                    : "border-white/15 bg-[#120724]/88"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <GamePlayerAvatar
                    name={pid === viewerId ? "You" : pl?.name ?? pid}
                    avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    isActive={active}
                    isWinner={ps.outcome === "win" || ps.outcome === "blackjack"}
                    isSpeaking={voiceSpeakingIds.includes(pid)}
                    voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                    size="sm"
                    hideName
                  />
                  <div className="leading-tight">
                    <p className="max-w-[68px] truncate text-[10.5px] font-black text-white">
                      {pid === viewerId ? "You" : pl?.name ?? pid}
                    </p>
                    <p className="font-mono text-[9.5px] font-black text-[#FFD43B]">
                      ${ps.bankroll}
                      {ps.bet > 0 ? ` · $${ps.bet}` : ""}
                    </p>
                  </div>
                </div>

                {ps.cards.length > 0 && (
                  <div className="mt-1 flex items-center -space-x-2">
                    {ps.cards.map((c, i) => (
                      <PokerCard
                        key={`${pid}_${state.roundNumber}_${i}`}
                        card={c}
                        size="xs"
                        flipDeal
                        dealDelayMs={i * 75}
                      />
                    ))}
                  </div>
                )}

                {(evalP || badge) && (
                  <div className="mt-1 flex items-center gap-1">
                    {evalP && (
                      <span className="rounded-full bg-black/65 px-2 py-0.5 font-mono text-[9.5px] font-black text-white">
                        {evalP.total}
                      </span>
                    )}
                    {badge && (
                      <span className={`rounded-full px-1.5 py-0.5 text-[8.5px] font-black ${badge.cls}`}>
                        {badge.label}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Action Controls */}
      {mySeat && (
        <div className="gm-card-bottom-dock relative z-20 mx-auto flex w-full max-w-2xl shrink-0 flex-wrap items-center justify-center gap-2 bg-gradient-to-t from-[#120624] via-[#120624]/95 to-transparent px-4 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          {state.phase === "betting" && mySeat.bet === 0 && (
            <>
              <span className="text-xs font-extrabold text-[#FFD43B]">Place Bet:</span>
              {([50, 100, 250] as const).map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    playSound("chip");
                    triggerHaptic(12);
                    sendGameAction({ type: "place_bet", amount: amt });
                  }}
                  className="poker-chip-disc inline-flex items-center gap-1 rounded-full border-2 border-white/80 bg-gradient-to-b from-[#FFD43B] to-[#F59E0B] px-4 py-2 text-xs font-black text-[#170B2B] transition-transform hover:-translate-y-0.5 active:scale-95"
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
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#12C879] px-5 py-2.5 text-xs font-black text-[#052918] shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                Hit
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("chip");
                  triggerHaptic(10);
                  sendGameAction({ type: "stand" });
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#38BDF8] px-5 py-2.5 text-xs font-black text-[#042130] shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
              >
                <Hand className="h-4 w-4" />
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
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FFD43B] px-4 py-2.5 text-xs font-black text-[#170B2B] shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
                >
                  <Flame className="h-4 w-4" />
                  Double
                </button>
              )}
            </>
          )}

          {state.phase === "round_over" && isHost && (
            <button
              type="button"
              onClick={() => sendGameAction({ type: "next_round" })}
              className="gm-create-btn rounded-2xl px-5 py-2.5 text-xs font-black"
            >
              Next Round Betting
            </button>
          )}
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
