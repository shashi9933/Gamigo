import { useEffect, useRef, useState } from "react";
import { Clock, Crown, SlidersHorizontal } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { PokerPublicState } from "@shared/games/poker/types";
import { useVoiceSpeakingIds, type VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { PokerPlayerSeats } from "../components/gameplay/poker/PokerPlayerSeats";
import { Poker3DTable } from "../components/gameplay/poker/Poker3DTable";
import { PokerTableEditorModal } from "../components/gameplay/poker/PokerTableEditorModal";
import { PokerPlayerCards } from "../components/gameplay/poker/PokerPlayerCards";
import { PokerBetControls } from "../components/gameplay/poker/PokerBetControls";
import { HandStrengthIndicator } from "../components/gameplay/poker/HandStrengthIndicator";
import { PokerActionBar } from "../components/gameplay/poker/PokerActionBar";

interface PokerTableProps {
  state: PokerPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  roomCode?: string;
  maxPlayers?: number;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  onOpenInvite?: () => void;
  unreadChat?: boolean;
  onOpenChat: () => void;
  voice?: VoiceChatController;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

export function PokerTable({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  roomCode,
  maxPlayers = 8,
  boardThemeId = "emerald-jade",
  onChangeBoardTheme,
  onOpenInvite,
  unreadChat = false,
  onOpenChat,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: PokerTableProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const [raiseAmount, setRaiseAmount] = useState(state.minRaiseTo);
  const [betSliderOpen, setBetSliderOpen] = useState(false);
  const [showTableEditor, setShowTableEditor] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const pendingTimerRef = useRef<number | null>(null);
  const prevPhaseRef = useRef(state.phase);
  const prevHandRef = useRef(state.handNumber);

  useEffect(() => {
    setRaiseAmount(state.minRaiseTo);
    setBetSliderOpen(false);
    setActionPending(false);
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  }, [state.minRaiseTo, state.street, state.handNumber, state.currentTurnPlayerId, state.phase]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
    };
  }, []);

  // Play win chime when winner pops in, and card-deal sound when next hand deals
  useEffect(() => {
    if (state.phase === "hand_over" && prevPhaseRef.current !== "hand_over") {
      playSound("win");
    }
    if (state.handNumber > prevHandRef.current && state.phase === "playing") {
      playSound("card");
      triggerHaptic(10);
    }
    prevPhaseRef.current = state.phase;
    prevHandRef.current = state.handNumber;
  }, [state.phase, state.handNumber]);

  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const myState = state.players[viewerId];
  const isMyTurn =
    state.phase === "playing" &&
    state.currentTurnPlayerId === viewerId &&
    !actionPending;
  const highlightSet = new Set(state.winningCardsHighlight);

  const act = (action: Record<string, unknown>, sound: "chip" | "card" = "chip") => {
    if (actionPending) return;
    setActionPending(true);
    if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
    pendingTimerRef.current = window.setTimeout(() => {
      pendingTimerRef.current = null;
      setActionPending(false);
    }, 1500);
    playSound(sound);
    triggerHaptic(15);
    sendGameAction(action);
  };

  const canBetOrRaise =
    isMyTurn &&
    Boolean(myState) &&
    (myState?.stack ?? 0) > state.callAmount &&
    state.maxRaiseTo > state.currentBet;

  const topWinner = state.showdownWinners[0];
  const topWinnerId = topWinner?.playerIds[0] ?? state.matchWinnerIds[0] ?? null;
  const topWinnerPlayer = topWinnerId
    ? players.find((p) => p.id === topWinnerId)
    : null;

  const boardTheme = getBoardTheme(boardThemeId);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {meHost && (
        <button
          type="button"
          onClick={() => setShowTableEditor(true)}
          className="absolute left-2 top-1.5 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#00D9A0]/55 bg-[#09271F]/90 px-2.5 py-1 text-[11px] font-extrabold text-[#7CFFE0] shadow-[0_6px_18px_rgba(0,0,0,0.45)] transition hover:bg-[#0D382C] active:scale-95 sm:left-3"
          title="Edit Table — add bots, seat players, or invite"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#00D9A0]" />
          <span>Edit Table</span>
        </button>
      )}

      {/* Center Horizontal Oval Poker Table + Equal-Spaced Player Seats */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-between px-2 pb-1.5 pt-9 sm:pt-10">
        <div className="poker-3d-stage relative mx-auto min-h-[192px] w-full max-w-[1140px] flex-1">
          <Poker3DTable
            state={state}
            viewerId={viewerId}
            highlightSet={highlightSet}
            boardTheme={boardTheme}
            tableTagline={`${state.config.variant} · ${state.config.format} · #${state.handNumber} (${state.currentSmallBlind}/${state.currentBigBlind})`}
          />
          <PokerPlayerSeats
            state={state}
            players={players}
            viewerId={viewerId}
            viewerAvatarUrl={viewerAvatarUrl}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            voiceSpeakingIds={voiceSpeakingIds}
          />
        </div>

        {state.phase === "run_it_twice_vote" && viewerId in state.runItTwiceVotes && (
          <div className="gm-glass-card mx-3 mt-1 rounded-2xl p-3 text-center">
            <p className="text-xs font-extrabold text-[#FFD43B]">
              All-In! Vote to Run It Twice?
            </p>
            {state.runItTwiceVotes[viewerId] === null ? (
              <div className="mt-2 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => act({ type: "respond_run_it_twice", agree: true })}
                  className="rounded-xl bg-[#00D9A0] px-3 py-1.5 text-xs font-black text-[#05291C]"
                >
                  Run Twice
                </button>
                <button
                  type="button"
                  onClick={() => act({ type: "respond_run_it_twice", agree: false })}
                  className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Run Once
                </button>
              </div>
            ) : (
              <p className="mt-1 text-[11px] text-[#D8C9EA]">Waiting on opponents...</p>
            )}
          </div>
        )}

        {/* Inline On-Tap Raise Bar (opens only when raising) */}
        {canBetOrRaise && betSliderOpen && (
          <div className="z-30 mx-auto mt-1 w-full max-w-[440px] px-2">
            <PokerBetControls
              minRaiseTo={state.minRaiseTo}
              maxRaiseTo={state.maxRaiseTo}
              currentBet={state.currentBet}
              potTotal={state.potTotal}
              step={state.currentSmallBlind}
              value={raiseAmount}
              onChange={setRaiseAmount}
              onClose={() => setBetSliderOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Horizontal Bottom Dock: Compact row on Portrait, 3-Column Dock on Landscape */}
      <div className="gm-card-bottom-dock relative z-20 mx-auto grid w-full max-w-[1060px] grid-cols-1 items-end gap-2 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-3 pb-2.5 pt-1 sm:grid-cols-[auto_1fr_auto] sm:gap-4 sm:px-5 landscape:grid-cols-[auto_1fr_auto] landscape:gap-3 landscape:px-4">
        <div className="flex items-center justify-center gap-3 sm:contents landscape:contents">
          {myState ? (
            <div className="flex shrink-0 items-center justify-center sm:pb-1 landscape:pb-1">
              <GamePlayerAvatar
                name="You"
                avatarUrl={viewerAvatarUrl}
                isActive={isMyTurn}
                isWinner={topWinnerId === viewerId}
                isSpeaking={voiceSpeakingIds.includes(viewerId)}
                voiceState={resolveAvatarVoiceState(viewerId, voicePeerIds, voiceMutedIds)}
                subLabel={`$${myState.stack}`}
                size="sm"
              />
            </div>
          ) : (
            <div className="hidden sm:block landscape:block" />
          )}

          {myState ? (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <PokerPlayerCards
                key={`my_hand_${state.handNumber}`}
                holeCards={myState.holeCards}
                highlightSet={highlightSet}
              />

              <div className="flex flex-col items-start gap-1">
                <HandStrengthIndicator label={state.myHandStrengthLabel} />
                {isMyTurn && myState.timeBankRemaining > 0 && (
                  <button
                    type="button"
                    onClick={() => act({ type: "use_time_bank" })}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FFD43B]/20 px-2.5 py-0.5 text-[10px] font-extrabold text-[#FFD43B]"
                  >
                    <Clock className="h-3 w-3" />+{myState.timeBankRemaining}s Bank
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="py-2 text-center text-xs font-semibold text-[#D8C9EA]">
              Spectating table
            </div>
          )}
        </div>

        <PokerActionBar
          isMyTurn={isMyTurn}
          callAmount={state.callAmount}
          currentBet={state.currentBet}
          canBetOrRaise={canBetOrRaise}
          raiseAmount={raiseAmount}
          maxRaiseTo={state.maxRaiseTo}
          betSliderOpen={betSliderOpen}
          canStraddle={state.canStraddle}
          onFold={() => act({ type: "fold" }, "card")}
          onCheck={() => act({ type: "check" })}
          onCall={() => act({ type: "call" })}
          onBetOrRaise={() => {
            if (!betSliderOpen) {
              setBetSliderOpen(true);
              triggerHaptic(8);
              return;
            }
            setBetSliderOpen(false);
            act({
              type: state.currentBet === 0 ? "bet" : "raise",
              amount: raiseAmount
            });
          }}
          onAllIn={() => {
            setBetSliderOpen(false);
            act({
              type: state.currentBet === 0 ? "bet" : "raise",
              amount: state.maxRaiseTo
            });
          }}
          onStraddle={() => act({ type: "straddle" })}
        />
      </div>

      {/* Animated Winner Banner on Hand Completion (comes in & fades away before auto-deal) */}
      {state.phase === "hand_over" && (
        <>
          <div
            key={`poker_winner_${state.handNumber}`}
            className="animate-poker-winner-toast pointer-events-none fixed inset-x-0 top-[24%] z-30 flex justify-center px-3"
          >
            <div className="flex max-w-[min(92vw,340px)] flex-col items-center rounded-[26px] border-2 border-[#FFD43B]/80 bg-[#1B0A35]/95 px-5 py-3.5 text-center shadow-[0_18px_48px_rgba(0,0,0,0.8),0_0_32px_rgba(255,212,59,0.35)]">
              <div className="flex items-center gap-1.5 rounded-full bg-[#FFD43B]/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#FFD43B]">
                <Crown className="h-3 w-3 fill-[#FFD43B]" />
                <span>Hand #{state.handNumber} Winner</span>
              </div>

              <div className="mt-2 flex items-center gap-2.5">
                {topWinnerId && (
                  <img
                    src={resolvePlayerAvatarUrl(topWinnerId, viewerId, viewerAvatarUrl)}
                    alt={topWinnerPlayer?.name ?? "Winner"}
                    className="h-11 w-11 rounded-full object-cover ring-2 ring-[#FFD43B]"
                  />
                )}
                <div className="text-left">
                  <p className="font-display text-lg font-black leading-tight text-white">
                    {topWinnerPlayer?.name ?? "Winner"}
                  </p>
                  <p className="text-xs font-bold text-[#19E58B]">
                    {state.showdownWinners
                      .map((w) => `$${w.amount} · ${w.handDescription}`)
                      .join(" | ") || (state.lastEvent ?? "Took the pot!")}
                  </p>
                </div>
              </div>

              <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-[#D8C9EA]/80">
                Dealing next hand...
              </p>
            </div>
          </div>

          {state.config.format === "cash" &&
            myState &&
            myState.stack < state.config.startingStack && (
              <div className="pointer-events-auto fixed bottom-24 left-1/2 z-30 -translate-x-1/2">
                <button
                  type="button"
                  onClick={() => act({ type: "rebuy" })}
                  className="rounded-full border border-[#00D9A0]/60 bg-[#05291C]/95 px-3.5 py-1.5 text-xs font-black text-[#00D9A0] shadow-xl active:scale-95"
                >
                  Rebuy to ${state.config.startingStack}
                </button>
              </div>
            )}
        </>
      )}

      <PokerTableEditorModal
        open={showTableEditor}
        onClose={() => setShowTableEditor(false)}
        roomCode={roomCode}
        maxPlayers={maxPlayers}
        players={players}
        viewerId={viewerId}
        viewerAvatarUrl={viewerAvatarUrl}
        send={send}
        onOpenInvite={onOpenInvite}
      />

      {/* Tournament Champion Modal (only when entire match finishes) */}
      <GameResultModal
        open={state.phase === "match_over"}
        title="Tournament Champion!"
        winnerName={topWinnerPlayer?.name ?? "Winner"}
        winnerAvatarUrl={
          topWinnerId
            ? resolvePlayerAvatarUrl(topWinnerId, viewerId, viewerAvatarUrl)
            : null
        }
        subtitle={
          state.showdownWinners
            .map((w) => `$${w.amount} — ${w.handDescription}`)
            .join(" | ") || (state.lastEvent ?? "Match complete")
        }
        isHost={meHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
