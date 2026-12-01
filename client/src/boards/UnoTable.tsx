import { useState } from "react";
import { AlertTriangle, RefreshCw, RotateCcw, ShieldAlert, Zap } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { UnoCard, UnoColor, UnoPublicState } from "@shared/games/uno/types";
import type { ThemeId } from "../utils/profile";
import { playSound, triggerHaptic } from "../utils/sound";

interface UnoTableProps {
  state: UnoPublicState;
  players: Player[];
  viewerId: string;
  theme: ThemeId;
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

const UNO_COLORS: UnoColor[] = ["red", "yellow", "green", "blue"];

const COLOR_SYMBOLS: Record<UnoColor | "wild", string> = {
  red: "▲",
  yellow: "●",
  green: "■",
  blue: "◆",
  wild: "★"
};

function cardBg(color: UnoColor | "wild"): string {
  switch (color) {
    case "red":
      return "bg-[var(--uno-red)] text-white";
    case "yellow":
      return "bg-[var(--uno-yellow)] text-slate-950";
    case "green":
      return "bg-[var(--uno-green)] text-white";
    case "blue":
      return "bg-[var(--uno-blue)] text-white";
    default:
      return "bg-gradient-to-br from-rose-500 via-amber-400 to-sky-500 text-white";
  }
}

function formatCardLabel(value: UnoCard["value"]): string {
  switch (value) {
    case "skip":
      return "⊘";
    case "reverse":
      return "⇄";
    case "draw2":
      return "+2";
    case "wild":
      return "WILD";
    case "wild4":
      return "+4";
    case "discard_all":
      return "ALL";
    case "targeted_draw2":
      return "🎯+2";
    default:
      return value;
  }
}

function isPlayableClient(state: UnoPublicState, card: UnoCard): boolean {
  if (state.pendingDrawCount > 0 && state.pendingDrawType) {
    if (state.config.stacking === "off") return false;
    if (state.config.stacking === "standard") {
      return state.pendingDrawType === "draw2"
        ? card.value === "draw2"
        : card.value === "wild4";
    }
    return state.pendingDrawType === "draw2"
      ? card.value === "draw2" || card.value === "wild4"
      : card.value === "wild4";
  }
  if (card.color === "wild") return true;
  if (card.color === state.activeColor) return true;
  return card.value === state.topCard.value;
}

export function UnoTable({
  state,
  players,
  viewerId,
  theme,
  sendGameAction,
  send
}: UnoTableProps) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [wildPickerCard, setWildPickerCard] = useState<{
    card: UnoCard;
    isJumpIn: boolean;
  } | null>(null);

  const meHost = Boolean(players.find((p) => p.id === viewerId)?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;
  const highContrast = theme === "high-contrast";

  const canPlayJumpIn = (card: UnoCard) =>
    state.phase === "playing" &&
    state.config.jumpInRule &&
    !isMyTurn &&
    state.pendingDrawCount === 0 &&
    !state.pendingAction &&
    card.color === state.topCard.color &&
    card.value === state.topCard.value;

  const handleCardTap = (card: UnoCard) => {
    const jumpIn = canPlayJumpIn(card);
    if (!isMyTurn && !jumpIn) return;

    const playable = jumpIn || isPlayableClient(state, card);
    if (!playable) return;

    if (selectedCardId !== card.id) {
      setSelectedCardId(card.id);
      triggerHaptic(8);
      return;
    }

    if (card.color === "wild") {
      setWildPickerCard({ card, isJumpIn: jumpIn });
      setSelectedCardId(null);
      return;
    }

    playSound("card");
    triggerHaptic(15);
    setSelectedCardId(null);
    sendGameAction({
      type: jumpIn ? "jump_in" : "play_card",
      cardId: card.id
    });
  };

  const handleChooseWildColor = (color: UnoColor) => {
    if (!wildPickerCard) return;
    playSound("card");
    triggerHaptic(15);
    sendGameAction({
      type: wildPickerCard.isJumpIn ? "jump_in" : "play_card",
      cardId: wildPickerCard.card.id,
      chosenColor: color
    });
    setWildPickerCard(null);
  };

  const showUnoButton =
    state.phase === "playing" &&
    state.myHand.length > 0 &&
    state.myHand.length <= 2 &&
    !state.unoCalled[viewerId];

  return (
    <div className="felt-surface relative flex flex-1 flex-col justify-between overflow-hidden">
      {/* Top Opponents Strip */}
      <div className="flex gap-2 overflow-x-auto px-3 pt-2 pb-1">
        {state.playerOrder.map((pid) => {
          if (pid === viewerId) return null;
          const p = players.find((pl) => pl.id === pid);
          const count = state.handCounts[pid] ?? 0;
          const isTurn = pid === currentTurnId && state.phase === "playing";
          const isCatchable = state.catchablePlayerIds.includes(pid);
          return (
            <div
              key={pid}
              className={`glass-panel flex shrink-0 items-center gap-2 rounded-2xl px-2.5 py-1.5 transition ${
                isTurn ? "ring-2 ring-[var(--accent)]" : ""
              }`}
            >
              <span className="text-lg">{p?.avatar ?? "👤"}</span>
              <div className="text-xs">
                <p className="max-w-[72px] truncate font-bold">{p?.name ?? pid}</p>
                <p className="font-mono text-[10px] text-[var(--text-muted)]">
                  {count} card{count === 1 ? "" : "s"}
                  {state.config.matchFormat !== "single_round" && ` · ${state.scores[pid] ?? 0}p`}
                </p>
              </div>
              {isCatchable && (
                <button
                  onClick={() => {
                    playSound("uno");
                    sendGameAction({ type: "catch_uno", targetId: pid });
                  }}
                  className="rounded-lg bg-rose-500 px-2 py-1 text-[10px] font-black text-white animate-bounce"
                >
                  CATCH!
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Center Table Pile & Event Prompts */}
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-3">
        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1">
            <RefreshCw
              className={`h-3.5 w-3.5 ${state.direction === -1 ? "-scale-x-100" : ""}`}
            />
            {state.direction === 1 ? "Clockwise" : "Counter-CW"}
          </span>
          <span
            className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-white shadow"
            style={{ backgroundColor: `var(--uno-${state.activeColor})` }}
          >
            {highContrast && COLOR_SYMBOLS[state.activeColor]}
            <span className="uppercase">{state.activeColor}</span>
          </span>
          {state.pendingDrawCount > 0 && (
            <span className="rounded-full bg-rose-600 px-2.5 py-1 text-white animate-pulse">
              +{state.pendingDrawCount} Stack
            </span>
          )}
        </div>

        {/* Draw Pile + Discard Pile */}
        <div className="flex items-center gap-5">
          <button
            disabled={!isMyTurn || Boolean(state.pendingAction)}
            onClick={() => {
              playSound("card");
              triggerHaptic(12);
              sendGameAction({ type: "draw_card" });
            }}
            className="flex h-32 w-22 flex-col items-center justify-center rounded-2xl border-2 border-white/25 shadow-2xl transition active:scale-95 disabled:opacity-50"
            style={{ background: "var(--card-back)" }}
          >
            <span className="text-xl font-black tracking-tight text-white">UNO</span>
            <span className="mt-1 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-bold text-white">
              {state.pendingDrawCount > 0 ? `Take +${state.pendingDrawCount}` : `Draw (${state.drawPileCount})`}
            </span>
          </button>

          <div
            key={state.topCard.id}
            className={`animate-card-pop relative flex h-32 w-22 flex-col items-center justify-center rounded-2xl border-4 border-white shadow-2xl ${cardBg(
              state.topCard.color
            )}`}
          >
            {highContrast && (
              <span className="absolute left-1.5 top-1 text-xs font-black">
                {COLOR_SYMBOLS[state.topCard.color]}
              </span>
            )}
            <span className="text-2xl font-black drop-shadow">
              {formatCardLabel(state.topCard.value)}
            </span>
            {highContrast && (
              <span className="absolute bottom-1 right-1.5 text-xs font-black">
                {COLOR_SYMBOLS[state.topCard.color]}
              </span>
            )}
          </div>
        </div>

        <p className="max-w-xs text-center text-xs font-medium text-[var(--text-muted)]">
          {isMyTurn ? "🟢 Your turn! Tap a card twice to play." : state.lastEvent ?? "Waiting..."}
        </p>

        {/* Pending Action Prompts */}
        {state.pendingAction?.type === "wild4_challenge" &&
          state.pendingAction.challengerId === viewerId && (
            <div className="glass-panel flex flex-col items-center gap-2 rounded-2xl p-3 text-center">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                <span>Wild +4 Played! Suspect a bluff?</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => sendGameAction({ type: "respond_wild4", accept: true })}
                  className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold"
                >
                  Accept (+{state.pendingDrawCount})
                </button>
                <button
                  onClick={() => sendGameAction({ type: "respond_wild4", accept: false })}
                  className="rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Challenge Bluff!
                </button>
              </div>
            </div>
          )}

        {state.pendingAction?.type === "drawn_playable" &&
          state.pendingAction.playerId === viewerId && (
            <div className="glass-panel flex items-center gap-2 rounded-2xl px-3 py-2 text-xs">
              <span className="font-bold">Drawn card is playable!</span>
              <button
                onClick={() => sendGameAction({ type: "pass_after_draw" })}
                className="rounded-xl bg-white/15 px-3 py-1 font-bold"
              >
                Keep & Pass
              </button>
            </div>
          )}

        {(state.pendingAction?.type === "swap_hand" ||
          state.pendingAction?.type === "target_draw2") &&
          state.pendingAction.playerId === viewerId && (
            <div className="glass-panel w-full max-w-xs rounded-2xl p-3 text-center">
              <p className="mb-2 text-xs font-bold">
                {state.pendingAction.type === "swap_hand"
                  ? "7 Rule: Pick a player to SWAP hands with"
                  : "Targeted +2: Pick a player to hit"}
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {state.playerOrder
                  .filter((id) => id !== viewerId)
                  .map((pid) => {
                    const p = players.find((pl) => pl.id === pid);
                    return (
                      <button
                        key={pid}
                        onClick={() =>
                          sendGameAction({
                            type:
                              state.pendingAction!.type === "swap_hand"
                                ? "choose_swap_target"
                                : "choose_draw_target",
                            targetId: pid
                          })
                        }
                        className="rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--accent-fg)]"
                      >
                        {p?.avatar} {p?.name} ({state.handCounts[pid]}c)
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

        {/* Round / Match Over */}
        {(state.phase === "round_over" || state.phase === "match_over") && (
          <div className="glass-panel w-full max-w-xs rounded-2xl p-3 text-center shadow-xl">
            <p className="text-sm font-black">
              🎉 {players.find((p) => p.id === state.roundWinnerId)?.name ?? "Winner"} won the{" "}
              {state.phase === "match_over" ? "Match" : "Round"}!
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{state.lastEvent}</p>
            <div className="mt-2.5 flex gap-2">
              {state.phase === "round_over" ? (
                <button
                  onClick={() => sendGameAction({ type: "next_round" })}
                  className="flex-1 rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-[var(--accent-fg)]"
                >
                  Next Round
                </button>
              ) : meHost ? (
                <button
                  onClick={() => send({ type: "return_to_lobby" })}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-[var(--accent-fg)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Back to Lobby
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Floating UNO! Button */}
      {showUnoButton && (
        <button
          onClick={() => {
            playSound("uno");
            triggerHaptic(25);
            sendGameAction({ type: "call_uno" });
          }}
          className="fixed bottom-40 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-sm font-black text-white shadow-2xl ring-4 ring-amber-400 animate-bounce active:scale-90"
        >
          UNO!
        </button>
      )}

      {/* Bottom 35% Thumb-Zone Fanned Scrollable Card Tray */}
      <div className="glass-panel px-2 pb-3 pt-2.5">
        <div className="mb-1 flex items-center justify-between px-2 text-[11px] font-semibold text-[var(--text-muted)]">
          <span>Your Hand ({state.myHand.length})</span>
          {selectedCardId && (
            <span className="text-[var(--accent-strong)]">Tap again to play!</span>
          )}
        </div>
        <div className="flex items-end gap-1.5 overflow-x-auto px-2 pb-1 pt-4">
          {state.myHand.length === 0 ? (
            <p className="w-full py-6 text-center text-xs text-[var(--text-muted)]">
              Spectating table
            </p>
          ) : (
            state.myHand.map((card) => {
              const jumpIn = canPlayJumpIn(card);
              const playable = (isMyTurn && isPlayableClient(state, card)) || jumpIn;
              const lifted = selectedCardId === card.id;
              return (
                <button
                  key={card.id}
                  onClick={() => handleCardTap(card)}
                  disabled={!playable}
                  className={`relative flex h-24 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-white/80 font-black shadow-lg transition-transform ${cardBg(
                    card.color
                  )} ${
                    lifted
                      ? "-translate-y-4 scale-105 ring-4 ring-white"
                      : playable
                        ? "hover:-translate-y-1.5"
                        : "opacity-45 grayscale-[30%]"
                  }`}
                >
                  {highContrast && (
                    <span className="absolute left-1 top-0.5 text-[10px]">
                      {COLOR_SYMBOLS[card.color]}
                    </span>
                  )}
                  <span className="text-lg">{formatCardLabel(card.value)}</span>
                  {jumpIn && (
                    <span className="absolute -top-2 right-0 flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-black">
                      <Zap className="h-2.5 w-2.5" /> JUMP
                    </span>
                  )}
                  {state.pendingAction?.type === "drawn_playable" &&
                    state.pendingAction.cardId === card.id && (
                      <span className="absolute -top-2 left-0 flex items-center rounded-full bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black text-black">
                        <ShieldAlert className="mr-0.5 h-2.5 w-2.5" /> NEW
                      </span>
                    )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Wild Color Picker Modal */}
      {wildPickerCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-xs rounded-3xl p-4 text-center">
            <h3 className="text-sm font-bold">Choose Wild Color</h3>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {UNO_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => handleChooseWildColor(c)}
                  className={`flex h-16 items-center justify-center gap-1.5 rounded-2xl font-black uppercase text-white shadow-lg active:scale-95 ${cardBg(
                    c
                  )}`}
                >
                  {highContrast && <span>{COLOR_SYMBOLS[c]}</span>}
                  <span>{c}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setWildPickerCard(null)}
              className="mt-3 text-xs font-semibold text-[var(--text-muted)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
