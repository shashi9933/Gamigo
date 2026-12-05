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
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Round Pill + Timer */}
      <div className="relative z-10 mx-auto flex w-full max-w-2xl items-center justify-between px-4 pt-2.5">
        <span className="rounded-full border border-[#FFD43B]/45 bg-[#230D40]/90 px-3 py-1 text-xs font-black text-[#FFD43B]">
          Blackjack 21 · Round {state.roundNumber}/{state.config.rounds}
        </span>
        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "betting" || state.phase === "playing"}
        />
      </div>

      {/* Dealer Pit + Player Seats */}
      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-4 px-3 py-2">
        <div className="flex flex-col items-center rounded-3xl border-2 border-[#00D9A0]/45 bg-[#04281D]/90 px-6 py-3 shadow-2xl">
          <p className="text-[11px] font-black uppercase tracking-wider text-[#6EE7B7]">
            Dealer {state.dealerTotal !== null ? `· ${state.dealerTotal}` : ""}
          </p>
          <div className="mt-2 flex items-center justify-center gap-2 min-h-[58px]">
            {state.dealerCards.length > 0 ? (
              state.dealerCards.map((c, idx) => (
                <PokerCard
                  key={`${idx}_${c ?? "hole"}`}
                  card={c}
                  size="md"
                  showdownReveal={state.phase !== "playing" && idx === 1}
                  dealDelayMs={idx * 90}
                />
              ))
            ) : (
              <span className="text-xs font-semibold text-white/60">
                Place bets to deal cards...
              </span>
            )}
          </div>
        </div>

        {/* Player Hands */}
        <div className="flex flex-wrap items-center justify-center gap-3">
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
                className={`flex min-w-[140px] flex-col items-center rounded-2xl border p-2.5 transition ${
                  active
                    ? "border-[#FFD43B] bg-[#261144]/95 ring-2 ring-[#FFD43B]/55"
                    : "border-white/15 bg-[#1B0933]/88"
                }`}
              >
                <div className="flex items-center gap-2">
                  <GamePlayerAvatar
                    name={pid === viewerId ? "You" : pl?.name ?? pid}
                    avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    isActive={active}
                    isWinner={ps.outcome === "win" || ps.outcome === "blackjack"}
                    isSpeaking={voiceSpeakingIds.includes(pid)}
                    voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                    subLabel={`$${ps.bankroll}`}
                    size="sm"
                  />
                  {ps.bet > 0 && (
                    <span className="rounded-full bg-[#FFD43B]/20 px-2 py-0.5 font-mono text-[10px] font-black text-[#FFD43B]">
                      Bet ${ps.bet}
                    </span>
                  )}
                </div>

                {ps.cards.length > 0 && (
                  <div className="mt-2 flex items-center -space-x-2">
                    {ps.cards.map((c, i) => (
                      <PokerCard key={c + i} card={c} size="sm" dealDelayMs={i * 75} />
                    ))}
                  </div>
                )}

                <div className="mt-1.5 flex items-center gap-1.5">
                  {evalP && (
                    <span className="rounded-full bg-black/50 px-2 py-0.5 font-mono text-[10px] font-black text-white">
                      Total: {evalP.total}
                    </span>
                  )}
                  {badge && (
                    <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-black ${badge.cls}`}>
                      {badge.label}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p className="rounded-full bg-[#230D40]/90 px-3.5 py-1 text-xs font-extrabold text-[#E9D5FF]">
          {state.lastEvent}
        </p>
      </div>

      {/* Bottom Action Controls */}
      {mySeat && (
        <div className="gm-card-bottom-dock relative z-20 mx-auto flex w-full max-w-lg flex-wrap items-center justify-center gap-2 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-4 pb-3 pt-1">
          {state.phase === "betting" && mySeat.bet === 0 && (
            <>
              <span className="text-xs font-extrabold text-[#FFD43B]">Pick Bet:</span>
              {([50, 100, 250] as const).map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    playSound("chip");
                    triggerHaptic(12);
                    sendGameAction({ type: "place_bet", amount: amt });
                  }}
                  className="inline-flex items-center gap-1 rounded-2xl bg-gradient-to-b from-[#FFD43B] to-[#F59E0B] px-4 py-2 text-xs font-black text-[#170B2B] shadow active:scale-95"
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
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#12C879] px-5 py-2.5 text-xs font-black text-[#052918] shadow active:scale-95"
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
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#38BDF8] px-5 py-2.5 text-xs font-black text-[#042130] shadow active:scale-95"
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
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FFD43B] px-4 py-2.5 text-xs font-black text-[#170B2B] shadow active:scale-95"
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
