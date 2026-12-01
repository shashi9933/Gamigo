import { useEffect, useState } from "react";
import { BookOpen, Clock, Coins, Eye, Rabbit, RotateCcw, Sparkles, X } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { PokerPublicState } from "@shared/games/poker/types";
import { playSound, triggerHaptic } from "../utils/sound";

interface PokerTableProps {
  state: PokerPublicState;
  players: Player[];
  viewerId: string;
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

const SUIT_SYMBOL: Record<string, { sym: string; red: boolean }> = {
  s: { sym: "♠", red: false },
  h: { sym: "♥", red: true },
  d: { sym: "♦", red: true },
  c: { sym: "♣", red: false }
};

function PlayingCard({
  card,
  highlighted = false,
  small = false,
  rabbit = false
}: {
  card: string | null;
  highlighted?: boolean;
  small?: boolean;
  rabbit?: boolean;
}) {
  if (!card) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-white/20 shadow ${
          small ? "h-10 w-7" : "h-14 w-10"
        }`}
        style={{ background: "var(--card-back)" }}
      />
    );
  }
  const rank = card[0] === "T" ? "10" : card[0];
  const suitInfo = SUIT_SYMBOL[card[1] ?? "s"] ?? { sym: "♠", red: false };
  return (
    <div
      className={`animate-card-pop flex flex-col items-center justify-center rounded-xl border bg-white font-black shadow-md ${
        small ? "h-10 w-7 text-[11px]" : "h-15 w-11 text-sm"
      } ${suitInfo.red ? "text-rose-600" : "text-slate-900"} ${
        highlighted
          ? "border-amber-400 ring-2 ring-amber-400 scale-105"
          : rabbit
            ? "border-dashed border-sky-400 opacity-85"
            : "border-slate-300"
      }`}
    >
      <span className="leading-none">{rank}</span>
      <span className="leading-none">{suitInfo.sym}</span>
    </div>
  );
}

const HAND_RANKINGS = [
  { name: "Royal / Straight Flush", ex: "A♠ K♠ Q♠ J♠ T♠" },
  { name: "Four of a Kind", ex: "K♠ K♥ K♦ K♣ 9♠" },
  { name: "Full House (Note: < Flush in 6+)", ex: "Q♠ Q♥ Q♦ 7♣ 7♠" },
  { name: "Flush", ex: "A♥ J♥ 8♥ 4♥ 2♥" },
  { name: "Straight", ex: "9♠ 8♦ 7♣ 6♥ 5♠" },
  { name: "Three of a Kind", ex: "T♠ T♥ T♦ A♣ 4♠" },
  { name: "Two Pair", ex: "J♠ J♦ 5♣ 5♥ A♠" },
  { name: "One Pair", ex: "A♠ A♦ K♣ 8♥ 3♠" },
  { name: "High Card", ex: "A♠ Q♦ 9♣ 6♥ 2♠" }
];

export function PokerTable({
  state,
  players,
  viewerId,
  sendGameAction,
  send
}: PokerTableProps) {
  const [raiseAmount, setRaiseAmount] = useState(state.minRaiseTo);
  const [showCheatSheet, setShowCheatSheet] = useState(false);

  useEffect(() => {
    setRaiseAmount(state.minRaiseTo);
  }, [state.minRaiseTo, state.street, state.handNumber, state.currentTurnPlayerId]);

  const meHost = Boolean(players.find((p) => p.id === viewerId)?.isHost);
  const myState = state.players[viewerId];
  const isMyTurn = state.phase === "playing" && state.currentTurnPlayerId === viewerId;
  const highlightSet = new Set(state.winningCardsHighlight);

  const act = (action: Record<string, unknown>, sound: "chip" | "card" = "chip") => {
    playSound(sound);
    triggerHaptic(15);
    sendGameAction(action);
  };

  const presetValues = [
    { label: "Min", val: state.minRaiseTo },
    {
      label: "½ Pot",
      val: Math.min(
        state.maxRaiseTo,
        Math.max(state.minRaiseTo, state.currentBet + Math.floor(state.potTotal * 0.5))
      )
    },
    {
      label: "Pot",
      val: Math.min(
        state.maxRaiseTo,
        Math.max(state.minRaiseTo, state.currentBet + state.potTotal)
      )
    },
    { label: "All-In", val: state.maxRaiseTo }
  ];

  const canBetOrRaise =
    isMyTurn &&
    myState &&
    myState.stack > state.callAmount &&
    state.maxRaiseTo > state.currentBet;

  return (
    <div className="felt-surface relative flex flex-1 flex-col justify-between overflow-hidden">
      {/* Top Info & Seats */}
      <div className="space-y-2 px-3 pt-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <span className="rounded-lg bg-[var(--accent)]/25 px-2 py-0.5 font-bold uppercase text-[var(--accent-strong)]">
              {state.config.variant} · {state.config.format}
            </span>
            <span className="font-mono font-semibold text-[var(--text-muted)]">
              #{state.handNumber} ({state.currentSmallBlind}/{state.currentBigBlind})
            </span>
          </div>
          <button
            onClick={() => setShowCheatSheet(true)}
            className="flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1 text-xs font-semibold"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Ranks
          </button>
        </div>

        {/* Seats Strip */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {state.playerOrder.map((pid, idx) => {
            if (pid === viewerId) return null;
            const pl = players.find((p) => p.id === pid);
            const ps = state.players[pid]!;
            const isTurn = state.currentTurnPlayerId === pid && state.phase === "playing";
            return (
              <div
                key={pid}
                className={`glass-panel flex shrink-0 items-center gap-2 rounded-2xl px-2.5 py-1.5 ${
                  isTurn ? "ring-2 ring-[var(--accent)]" : ""
                } ${ps.folded || ps.busted ? "opacity-50" : ""}`}
              >
                <div className="text-xs">
                  <div className="flex items-center gap-1 font-bold">
                    <span>{pl?.avatar ?? "👤"}</span>
                    <span className="max-w-[66px] truncate">{pl?.name ?? pid}</span>
                    {idx === state.dealerIndex && (
                      <span className="rounded-full bg-amber-400 px-1 text-[9px] font-black text-black">
                        D
                      </span>
                    )}
                    {idx === state.smallBlindIndex && (
                      <span className="rounded bg-sky-500/30 px-1 text-[9px] font-bold">SB</span>
                    )}
                    {idx === state.bigBlindIndex && (
                      <span className="rounded bg-indigo-500/30 px-1 text-[9px] font-bold">BB</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                    <span>🪙 {ps.stack}</span>
                    {ps.betThisStreet > 0 && (
                      <span className="text-amber-300">Bet {ps.betThisStreet}</span>
                    )}
                    {ps.lastActionText && <span>· {ps.lastActionText}</span>}
                  </div>
                </div>
                <div className="flex gap-0.5">
                  {(ps.holeCards ?? (ps.folded || ps.busted ? [] : [null, null])).map(
                    (c, cIdx) => (
                      <PlayingCard
                        key={cIdx}
                        card={c}
                        small
                        highlighted={Boolean(c && highlightSet.has(c))}
                      />
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Center Pot, Board & Showdown Area */}
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-black">
            <Coins className="h-4 w-4 text-amber-400" />
            <span>Pot {state.potTotal}</span>
          </div>
          {state.sidePots.length > 1 &&
            state.sidePots.map((sp, i) => (
              <span key={i} className="rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-semibold">
                {i === 0 ? "Main" : `Side ${i}`}: {sp.amount}
              </span>
            ))}
        </div>

        {/* Community Board */}
        <div className="flex items-center justify-center gap-1.5">
          {Array.from({ length: 5 }).map((_, idx) => {
            const card = state.communityCards[idx] ?? null;
            const rabbitCard = !card
              ? state.rabbitCards[idx - state.communityCards.length] ?? null
              : null;
            if (card) {
              return (
                <PlayingCard
                  key={`b_${idx}`}
                  card={card}
                  highlighted={highlightSet.has(card)}
                />
              );
            }
            if (rabbitCard) {
              return <PlayingCard key={`r_${idx}`} card={rabbitCard} rabbit />;
            }
            return (
              <div
                key={`e_${idx}`}
                className="h-15 w-11 rounded-xl border border-dashed border-white/15 bg-black/15"
              />
            );
          })}
        </div>

        {/* Second Board (Run-It-Twice) */}
        {state.secondBoardCards.length > 0 && (
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
              Run 2:
            </span>
            {state.secondBoardCards.map((c, idx) => (
              <PlayingCard
                key={`s2_${idx}`}
                card={c}
                small
                highlighted={highlightSet.has(c)}
              />
            ))}
          </div>
        )}

        {/* Run-It-Twice Vote */}
        {state.phase === "run_it_twice_vote" && viewerId in state.runItTwiceVotes && (
          <div className="glass-panel rounded-2xl p-3 text-center">
            <p className="text-xs font-bold">All-In! Run remaining cards twice?</p>
            {state.runItTwiceVotes[viewerId] === null ? (
              <div className="mt-2 flex justify-center gap-2">
                <button
                  onClick={() => act({ type: "respond_run_it_twice", agree: true })}
                  className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Yes, Run Twice
                </button>
                <button
                  onClick={() => act({ type: "respond_run_it_twice", agree: false })}
                  className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold"
                >
                  Run Once
                </button>
              </div>
            ) : (
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">Waiting on other players...</p>
            )}
          </div>
        )}

        {/* Hand / Match Over Controls */}
        {(state.phase === "hand_over" || state.phase === "match_over") && (
          <div className="glass-panel w-full max-w-sm space-y-2 rounded-2xl p-3 text-center">
            {state.showdownWinners.map((w, i) => (
              <div key={i} className="text-xs">
                <span className="font-bold text-amber-300">
                  {w.playerIds
                    .map((id) => players.find((p) => p.id === id)?.name ?? id)
                    .join(" & ")}
                </span>{" "}
                won <strong>{w.amount}</strong> ({w.handDescription})
              </div>
            ))}

            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {state.canRabbitHunt && (
                <button
                  onClick={() => act({ type: "rabbit_hunt" }, "card")}
                  className="flex items-center gap-1 rounded-xl bg-sky-500/20 px-2.5 py-1.5 text-xs font-bold text-sky-300"
                >
                  <Rabbit className="h-3.5 w-3.5" />
                  Rabbit Hunt
                </button>
              )}
              {myState && !myState.revealedAtShowdown && myState.holeCards && (
                <button
                  onClick={() => act({ type: "toggle_show_cards", show: true }, "card")}
                  className="flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-xs font-bold"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Show Cards
                </button>
              )}
              {state.config.format === "cash" &&
                myState &&
                myState.stack < state.config.startingStack && (
                  <button
                    onClick={() => act({ type: "rebuy" })}
                    className="rounded-xl bg-emerald-500/25 px-2.5 py-1.5 text-xs font-bold text-emerald-300"
                  >
                    Rebuy to {state.config.startingStack}
                  </button>
                )}
              {state.phase === "hand_over" ? (
                <button
                  onClick={() => act({ type: "next_hand" }, "card")}
                  className="rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-fg)]"
                >
                  Deal Next Hand
                </button>
              ) : meHost ? (
                <button
                  onClick={() => send({ type: "return_to_lobby" })}
                  className="flex items-center gap-1 rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-fg)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Lobby
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Bottom 35% Thumb-Zone: My Hand + Hand Strength Aid + Bet Controls */}
      <div className="glass-panel space-y-2 px-3 pb-3 pt-2.5">
        {myState && (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {(myState.holeCards ?? []).map((c, i) => (
                  <PlayingCard
                    key={i}
                    card={c}
                    small
                    highlighted={highlightSet.has(c)}
                  />
                ))}
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <span>🪙 {myState.stack}</span>
                  {state.playerOrder.indexOf(viewerId) === state.dealerIndex && (
                    <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-black text-black">
                      D
                    </span>
                  )}
                </div>
                {state.myHandStrengthLabel && (
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                    <Sparkles className="h-3 w-3" />
                    {state.myHandStrengthLabel}
                  </p>
                )}
              </div>
            </div>

            {isMyTurn && myState.timeBankRemaining > 0 && (
              <button
                onClick={() => act({ type: "use_time_bank" })}
                className="flex items-center gap-1 rounded-xl bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300"
              >
                <Clock className="h-3.5 w-3.5" />
                +{myState.timeBankRemaining}s
              </button>
            )}
          </div>
        )}

        {/* Bet Slider & Presets */}
        {canBetOrRaise && (
          <div className="space-y-1.5">
            <div className="grid grid-cols-4 gap-1.5">
              {presetValues.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setRaiseAmount(p.val)}
                  className="rounded-xl bg-[var(--bg-elevated)] py-1 text-[11px] font-bold active:scale-95"
                >
                  {p.label}
                </button>
              ))}
            </div>
            {state.maxRaiseTo > state.minRaiseTo && (
              <input
                type="range"
                min={state.minRaiseTo}
                max={state.maxRaiseTo}
                step={Math.max(1, state.currentSmallBlind)}
                value={raiseAmount}
                onChange={(e) => setRaiseAmount(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            )}
          </div>
        )}

        {/* Primary Thumb Action Buttons */}
        <div className="flex gap-2">
          <button
            disabled={!isMyTurn}
            onClick={() => act({ type: "fold" }, "card")}
            className="flex-1 rounded-2xl bg-rose-600/85 py-3 text-sm font-extrabold text-white disabled:opacity-35 active:scale-95"
          >
            Fold
          </button>

          {state.callAmount === 0 ? (
            <button
              disabled={!isMyTurn}
              onClick={() => act({ type: "check" })}
              className="flex-1 rounded-2xl bg-sky-600 py-3 text-sm font-extrabold text-white disabled:opacity-35 active:scale-95"
            >
              Check
            </button>
          ) : (
            <button
              disabled={!isMyTurn}
              onClick={() => act({ type: "call" })}
              className="flex-1 rounded-2xl bg-sky-600 py-3 text-sm font-extrabold text-white disabled:opacity-35 active:scale-95"
            >
              Call {state.callAmount}
            </button>
          )}

          {canBetOrRaise && (
            <button
              onClick={() =>
                act({
                  type: state.currentBet === 0 ? "bet" : "raise",
                  amount: raiseAmount
                })
              }
              className="flex-[1.3] rounded-2xl bg-emerald-600 py-3 text-sm font-extrabold text-white active:scale-95"
            >
              {state.currentBet === 0 ? "Bet" : "Raise"} {raiseAmount}
            </button>
          )}

          {state.canStraddle && (
            <button
              onClick={() => act({ type: "straddle" })}
              className="rounded-2xl bg-amber-500 px-3 py-3 text-xs font-black text-black active:scale-95"
            >
              Straddle
            </button>
          )}
        </div>
      </div>

      {/* Hand Rankings Cheat-Sheet Drawer */}
      {showCheatSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="glass-panel max-h-[75dvh] w-full max-w-sm overflow-y-auto rounded-t-3xl p-4 sm:rounded-3xl">
            <div className="flex items-center justify-between pb-2">
              <h3 className="text-sm font-bold">Poker Hand Rankings (Best → Worst)</h3>
              <button
                onClick={() => setShowCheatSheet(false)}
                className="rounded-full p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              {HAND_RANKINGS.map((r, i) => (
                <div
                  key={r.name}
                  className="flex items-center justify-between rounded-xl bg-black/25 px-3 py-2"
                >
                  <span className="font-bold">
                    {i + 1}. {r.name}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">{r.ex}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
