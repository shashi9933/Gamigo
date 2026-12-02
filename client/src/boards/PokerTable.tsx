import { useEffect, useState } from "react";
import { Clock, Eye, Rabbit } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { PokerPublicState } from "@shared/games/poker/types";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { SoundEmoteDock } from "../components/gameplay/shared/SoundEmoteDock";
import { GamePlayerAvatar } from "../components/gameplay/shared/GamePlayerAvatar";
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
  sendGameAction,
  send
}: PokerTableProps) {
  const [raiseAmount, setRaiseAmount] = useState(state.minRaiseTo);

  useEffect(() => {
    setRaiseAmount(state.minRaiseTo);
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
    <div className="relative flex flex-1 flex-col justify-between overflow-hidden bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Subtle Neon Spade Wall Glow */}
      <div
        aria-hidden="true"
        style={{ color: boardTheme.accentHex }}
        className="pointer-events-none absolute right-6 top-16 select-none text-5xl opacity-30 drop-shadow-[0_0_22px_rgba(255,255,255,0.45)]"
      >
        ♠
      </div>

      {/* Center Horizontal Oval Poker Table + Equal-Spaced Player Seats */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-1.5">
        <div className="relative mx-auto h-[265px] w-full max-w-[540px] sm:h-[315px]">
          <Poker3DTable state={state} highlightSet={highlightSet} boardTheme={boardTheme} />
          <PokerPlayerSeats
            state={state}
            players={players}
            viewerId={viewerId}
            viewerAvatarUrl={viewerAvatarUrl}
          />
        </div>

        {state.phase === "run_it_twice_vote" && viewerId in state.runItTwiceVotes && (
          <div className="gm-glass-card mx-3 rounded-2xl p-3 text-center">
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

        <div className="flex items-center gap-2 text-[11px] font-bold text-[#D8C9EA]">
          <span className="rounded-full bg-[#170B2B]/75 px-2.5 py-0.5 uppercase">
            {state.config.variant} · {state.config.format} · #{state.handNumber} (
            {state.currentSmallBlind}/{state.currentBigBlind})
          </span>
        </div>

        <SoundEmoteDock
          send={send}
          boardThemeId={boardThemeId}
          onChangeBoardTheme={onChangeBoardTheme}
        />
      </div>

      {/* Bottom You Seat + Private Hole Cards + Bet Slider + Action Bar */}
      <div className="relative z-20 flex flex-col gap-1.5 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent pt-1">
        {myState && (
          <div className="flex items-center justify-between gap-2 px-3">
            <div className="flex items-center gap-2.5">
              <GamePlayerAvatar
                name="You"
                avatarUrl={viewerAvatarUrl}
                isActive={isMyTurn}
                isWinner={topWinnerId === viewerId}
                subLabel={`$${myState.stack}`}
                size="sm"
              />
              <PokerPlayerCards
                holeCards={myState.holeCards}
                highlightSet={highlightSet}
              />
            </div>

            <div className="flex flex-col items-end gap-1">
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
        )}

        {canBetOrRaise && (
          <PokerBetControls
            minRaiseTo={state.minRaiseTo}
            maxRaiseTo={state.maxRaiseTo}
            currentBet={state.currentBet}
            potTotal={state.potTotal}
            step={state.currentSmallBlind}
            value={raiseAmount}
            onChange={setRaiseAmount}
          />
        )}

        <PokerActionBar
          isMyTurn={isMyTurn}
          callAmount={state.callAmount}
          currentBet={state.currentBet}
          canBetOrRaise={canBetOrRaise}
          raiseAmount={raiseAmount}
          canStraddle={state.canStraddle}
          unreadChat={unreadChat}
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
