import { useEffect, useState } from "react";
import { Clock, Eye, Rabbit, SlidersHorizontal, X } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { PokerPublicState } from "@shared/games/poker/types";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { SoundEmoteDock } from "../components/gameplay/shared/SoundEmoteDock";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { PokerPlayerSeats } from "../components/gameplay/poker/PokerPlayerSeats";
import { Poker3DTable } from "../components/gameplay/poker/Poker3DTable";
import { PokerPlayerCards } from "../components/gameplay/poker/PokerPlayerCards";
import { PokerBetControls } from "../components/gameplay/poker/PokerBetControls";
import { HandStrengthIndicator } from "../components/gameplay/poker/HandStrengthIndicator";
import { PokerActionBar } from "../components/gameplay/poker/PokerActionBar";

interface PokerTableProps {
  state: PokerPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  unreadChat?: boolean;
  onOpenChat: () => void;
  voice?: VoiceChatController;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  voiceSpeakingIds?: string[];
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

export function PokerTable({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "emerald-jade",
  onChangeBoardTheme,
  unreadChat = false,
  onOpenChat,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  voiceSpeakingIds = [],
  sendGameAction,
  send
}: PokerTableProps) {
  const [raiseAmount, setRaiseAmount] = useState(state.minRaiseTo);
  const [betPopoverOpen, setBetPopoverOpen] = useState(true);

  useEffect(() => {
    setRaiseAmount(state.minRaiseTo);
    setBetPopoverOpen(true);
  }, [state.minRaiseTo, state.street, state.handNumber, state.currentTurnPlayerId]);

  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const myState = state.players[viewerId];
  const isMyTurn = state.phase === "playing" && state.currentTurnPlayerId === viewerId;
  const highlightSet = new Set(state.winningCardsHighlight);

  const act = (action: Record<string, unknown>, sound: "chip" | "card" = "chip") => {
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
  const topWinnerId = topWinner?.playerIds[0] ?? null;
  const topWinnerPlayer = topWinnerId
    ? players.find((p) => p.id === topWinnerId)
    : null;

  const boardTheme = getBoardTheme(boardThemeId);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Center Horizontal Oval Poker Table + Equal-Spaced Player Seats */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-2">
        <div className="relative mx-auto min-h-[185px] w-full max-w-[780px] flex-1 max-h-[310px]">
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

        <div className="mt-1.5">
          <SoundEmoteDock
            send={send}
            voice={voice}
            boardThemeId={boardThemeId}
            onChangeBoardTheme={onChangeBoardTheme}
          />
        </div>
      </div>

      {/* 3-Column Horizontal Bottom Dock: Your Avatar | Hole Cards | Floating Bet Popover + 2x2 Action Cluster */}
      <div className="gm-card-bottom-dock relative z-20 mx-auto grid w-full max-w-[1060px] grid-cols-1 items-end gap-2 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-3 pb-2.5 pt-1 sm:grid-cols-[auto_1fr_auto] sm:gap-4 sm:px-5 landscape:grid-cols-[auto_1fr_auto] landscape:gap-3 landscape:px-4">
        {myState ? (
          <div className="flex items-center justify-center sm:pb-1 landscape:pb-1">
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
          <div className="flex flex-wrap items-center justify-center gap-3">
            <PokerPlayerCards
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
              {canBetOrRaise && !betPopoverOpen && (
                <button
                  type="button"
                  onClick={() => setBetPopoverOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#BD83FF]/40 bg-[#34145B] px-2.5 py-0.5 text-[10px] font-extrabold text-[#FFD43B] shadow active:scale-95"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Adjust Bet
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="py-3 text-center text-xs font-semibold text-[#D8C9EA]">
            Spectating table
          </div>
        )}

        <div className="relative flex flex-col items-end">
          {canBetOrRaise && betPopoverOpen && (
            <div className="absolute bottom-full right-0 z-30 mb-2 w-[264px] rounded-2xl shadow-[0_14px_34px_rgba(0,0,0,0.75)]">
              <button
                type="button"
                onClick={() => setBetPopoverOpen(false)}
                className="absolute -right-1.5 -top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-white/25 bg-[#170B2B] text-white shadow"
                aria-label="Minimize bet slider"
              >
                <X className="h-3 w-3" />
              </button>
              <PokerBetControls
                minRaiseTo={state.minRaiseTo}
                maxRaiseTo={state.maxRaiseTo}
                currentBet={state.currentBet}
                potTotal={state.potTotal}
                step={state.currentSmallBlind}
                value={raiseAmount}
                onChange={setRaiseAmount}
              />
            </div>
          )}

          <PokerActionBar
            isMyTurn={isMyTurn}
            callAmount={state.callAmount}
            currentBet={state.currentBet}
            canBetOrRaise={canBetOrRaise}
            raiseAmount={raiseAmount}
            canStraddle={state.canStraddle}
            unreadChat={unreadChat}
            voiceActive={Boolean(voice?.inVoice || voicePeerIds.length > 0)}
            onFold={() => act({ type: "fold" }, "card")}
            onCheck={() => act({ type: "check" })}
            onCall={() => act({ type: "call" })}
            onBetOrRaise={() =>
              act({
                type: state.currentBet === 0 ? "bet" : "raise",
                amount: raiseAmount
              })
            }
            onStraddle={() => act({ type: "straddle" })}
            onOpenChat={onOpenChat}
          />
        </div>
      </div>

      {/* Showdown / Hand Over Modal */}
      <GameResultModal
        open={state.phase === "hand_over" || state.phase === "match_over"}
        title={state.phase === "match_over" ? "Tournament Champion!" : "Hand Complete"}
        winnerName={topWinnerPlayer?.name ?? "Winner"}
        winnerAvatarUrl={
          topWinnerId
            ? resolvePlayerAvatarUrl(topWinnerId, viewerId, viewerAvatarUrl)
            : null
        }
        subtitle={
          state.showdownWinners
            .map((w) => `$${w.amount} — ${w.handDescription}`)
            .join(" | ") || (state.lastEvent ?? "Hand complete")
        }
        primaryActionLabel={state.phase === "hand_over" ? "Deal Next Hand" : undefined}
        onPrimaryAction={
          state.phase === "hand_over"
            ? () => act({ type: "next_hand" }, "card")
            : undefined
        }
        isHost={meHost}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
        extraContent={
          <div className="flex flex-wrap justify-center gap-1.5">
            {state.canRabbitHunt && (
              <button
                type="button"
                onClick={() => act({ type: "rabbit_hunt" }, "card")}
                className="inline-flex items-center gap-1 rounded-xl bg-sky-500/20 px-2.5 py-1.5 text-xs font-bold text-sky-300"
              >
                <Rabbit className="h-3.5 w-3.5" />
                Rabbit Hunt
              </button>
            )}
            {myState && !myState.revealedAtShowdown && myState.holeCards && (
              <button
                type="button"
                onClick={() => act({ type: "toggle_show_cards", show: true }, "card")}
                className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-xs font-bold text-white"
              >
                <Eye className="h-3.5 w-3.5" />
                Show Cards
              </button>
            )}
            {state.config.format === "cash" &&
              myState &&
              myState.stack < state.config.startingStack && (
                <button
                  type="button"
                  onClick={() => act({ type: "rebuy" })}
                  className="rounded-xl bg-[#00D9A0]/25 px-2.5 py-1.5 text-xs font-bold text-[#00D9A0]"
                >
                  Rebuy to ${state.config.startingStack}
                </button>
              )}
          </div>
        }
      />
    </div>
  );
}
