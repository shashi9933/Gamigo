import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Layers, Sparkles } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { RummyCard, RummyPublicState } from "@shared/games/rummy/types";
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

interface RummyBoardProps {
  state: RummyPublicState;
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

function toPokerCardCode(card: RummyCard): string {
  const rank =
    card.rank === 1
      ? "A"
      : card.rank === 10
        ? "T"
        : card.rank === 11
          ? "J"
          : card.rank === 12
            ? "Q"
            : card.rank === 13
              ? "K"
              : String(card.rank);
  return `${rank}${card.suit[0]}`;
}

export function RummyBoard({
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
}: RummyBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const prevEventRef = useRef(state.lastEvent);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.phase === "play" && state.currentTurnId === viewerId;
  const meldedIds = useMemo(
    () => new Set(state.myMelds.flatMap((m) => m.cards.map((c) => c.id))),
    [state.myMelds]
  );
  const knockSet = useMemo(() => new Set(state.knockDiscardIds), [state.knockDiscardIds]);
  const ginSet = useMemo(() => new Set(state.ginDiscardIds), [state.ginDiscardIds]);

  const seats = useMemo(
    () =>
      computeOvalSeats(state.playerOrder, viewerId, {
        rx: 43,
        ry: 40,
        cx: 50,
        cy: 51
      }),
    [state.playerOrder, viewerId]
  );

  useEffect(() => {
    setSelectedCardId(null);
    if (state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      playSound("card");
    }
    if (state.phase === "match_over") {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
  }, [state.lastEvent, state.phase]);

  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#051B14]">
      <ArenaBackground theme={boardTheme} />

      {/* Top HUD Bar */}
      <div className="relative z-20 mx-auto flex w-full max-w-5xl shrink-0 items-center justify-between gap-2 px-3 pt-1.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 rounded-full border border-[#FFD43B]/35 bg-[#100822]/90 px-3 py-1 shadow-lg backdrop-blur">
          <span className="shrink-0 text-[11px] font-black uppercase tracking-wider text-emerald-300">
            Gin Rummy · R{state.round} · Target {state.config.targetPoints}
          </span>
          <span className="hidden truncate border-l border-white/15 pl-2 text-[10px] font-bold text-slate-200 sm:inline">
            {state.lastEvent}
          </span>
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "play"}
        />
      </div>

      {/* 3D Oval Table Stage */}
      <div className="poker-3d-stage relative min-h-0 flex-1 w-full overflow-hidden">
        {/* Opponent Seats Around Oval */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {seats.map((seat) => {
            const pid = seat.playerId;
            const pl = players.find((p) => p.id === pid);
            const count = state.handCounts[pid] ?? 0;
            const isTurn = state.currentTurnId === pid && state.phase === "play";
            const { style: posStyle, isRightSide, isTopSeat } = getOvalSeatPlacement(seat, 51);
            return (
              <div
                key={pid}
                style={posStyle}
                className={`pointer-events-auto absolute flex items-center gap-1.5 transition-transform duration-200 ${
                  isTopSeat
                    ? "flex-row"
                    : isRightSide
                      ? "flex-row-reverse"
                      : "flex-row"
                }`}
              >
                <GamePlayerAvatar
                  name={pl?.name ?? "Player"}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={isTurn}
                  isWinner={state.winnerIds.includes(pid)}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                  hideName
                />
                <div
                  className={`flex flex-col rounded-2xl border px-2.5 py-1 shadow-lg backdrop-blur ${
                    isTurn
                      ? "border-amber-400 bg-slate-900/95"
                      : "border-white/15 bg-[#120926]/85"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="max-w-[78px] truncate text-[11px] font-black text-white">
                      {pl?.name ?? "Player"}
                    </span>
                    <span className="text-[10px] font-black text-[#FFD43B]">
                      {state.scores[pid] ?? 0}pt
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-emerald-300">
                      {count} cards
                    </span>
                    <div className="hidden items-center sm:flex">
                      {Array.from({ length: Math.min(4, count) }).map((_, i) => (
                        <div key={i} className={i > 0 ? "-ml-4 scale-75" : "scale-75"}>
                          <PokerCard card={null} size="xs" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 3D Casino Oval Felt */}
        <div
          style={
            {
              left: "50%",
              top: "51%",
              background: boardTheme.tableFeltBg,
              "--poker-rim-border": boardTheme.tableRimBorder,
              "--poker-rim-glow": boardTheme.tableRimShadow
            } as CSSProperties
          }
          className="poker-oval-table absolute z-10 flex h-[62%] min-h-[175px] max-h-[380px] w-[74%] min-w-[250px] max-w-[680px] flex-col items-center justify-center rounded-[999px] px-4 py-3 transition-[background,box-shadow] duration-300 sm:w-[66%]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2.5 rounded-[999px] border border-[#FFD43B]/25 bg-[radial-gradient(ellipse_at_50%_40%,rgba(255,255,255,0.12),transparent_70%)] shadow-inner sm:inset-3.5"
          />

          <div
            style={{ transform: "translateZ(18px) rotateX(-12deg)" }}
            className="relative z-10 flex w-full flex-col items-center justify-center gap-2.5"
          >
            {state.phase === "round_over" && state.lastReveal ? (
              <div className="flex w-[92%] max-w-md flex-col items-center gap-2 rounded-2xl border-2 border-[#FFD43B]/60 bg-[#120829]/95 p-3 text-center shadow-2xl">
                <p className="flex items-center gap-1.5 text-sm font-black text-amber-300">
                  <Sparkles className="h-4 w-4" />
                  {state.lastReveal.wasGin
                    ? "GIN!"
                    : state.lastReveal.wasUndercut
                      ? "UNDERCUT!"
                      : "Round Complete"}{" "}
                  (+{state.lastReveal.pointsAwarded} pts)
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {state.playerOrder.map((pid) => {
                    const pl = players.find((p) => p.id === pid);
                    return (
                      <span
                        key={pid}
                        className="rounded-xl bg-white/10 px-2.5 py-1 text-xs font-bold text-white"
                      >
                        {pid === viewerId ? "You" : pl?.name}: Deadwood{" "}
                        {state.lastReveal!.deadwood[pid] ?? 0}
                      </span>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "next_round" })}
                  className="rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-1.5 text-xs font-black text-slate-950 shadow active:scale-95"
                >
                  Deal Next Round →
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-center gap-6 sm:gap-10">
                  {/* 3D Stacked Stock Deck */}
                  <button
                    type="button"
                    disabled={!isMyTurn || state.turnStep !== "draw"}
                    onClick={() => {
                      playSound("card");
                      triggerHaptic(10);
                      sendGameAction({ type: "draw_stock" });
                    }}
                    className={`gm-card-fan-btn group relative flex flex-col items-center gap-1 ${
                      isMyTurn && state.turnStep === "draw"
                        ? "cursor-pointer hover:-translate-y-1.5 active:scale-95"
                        : "opacity-85"
                    }`}
                  >
                    <div className="relative">
                      <div className="pointer-events-none absolute -left-1 -top-1 opacity-75">
                        <PokerCard card={null} size="lg" />
                      </div>
                      <div
                        className={`rounded-xl ${
                          isMyTurn && state.turnStep === "draw"
                            ? "ring-2 ring-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.45)]"
                            : ""
                        }`}
                      >
                        <PokerCard card={null} size="lg" />
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-black text-cyan-300">
                      <Layers className="h-3 w-3" />
                      Stock ({state.stockCount})
                    </span>
                  </button>

                  {/* 3D Discard Pile */}
                  <button
                    type="button"
                    disabled={!isMyTurn || state.turnStep !== "draw" || !state.topDiscard}
                    onClick={() => {
                      playSound("card");
                      triggerHaptic(10);
                      sendGameAction({ type: "draw_discard" });
                    }}
                    className={`gm-card-fan-btn flex flex-col items-center gap-1 ${
                      isMyTurn && state.turnStep === "draw" && state.topDiscard
                        ? "cursor-pointer hover:-translate-y-1.5 active:scale-95"
                        : ""
                    }`}
                  >
                    {state.topDiscard ? (
                      <div
                        className={`rounded-xl ${
                          isMyTurn && state.turnStep === "draw"
                            ? "ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.45)]"
                            : ""
                        }`}
                      >
                        <PokerCard
                          key={state.topDiscard.id}
                          card={toPokerCardCode(state.topDiscard)}
                          size="lg"
                          flipDeal
                        />
                      </div>
                    ) : (
                      <div className="flex h-20 w-14 items-center justify-center rounded-xl border-2 border-dashed border-white/25 bg-black/25 text-[10px] font-bold text-white/60">
                        EMPTY
                      </div>
                    )}
                    <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-black text-amber-300">
                      Discard
                    </span>
                  </button>
                </div>

                <span className="rounded-full bg-black/45 px-3 py-0.5 text-[11px] font-extrabold text-amber-200">
                  {isMyTurn
                    ? state.turnStep === "draw"
                      ? "Draw from Stock or Discard pile"
                      : "Tap a card → Discard, Knock, or GIN!"
                    : state.lastEvent}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Interactive Hand & Meld Controls */}
      <div className="gm-card-bottom-dock relative z-20 mx-auto w-full max-w-4xl shrink-0 border-t border-white/10 bg-[#0A101E]/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:rounded-t-3xl sm:border sm:px-4">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <GamePlayerAvatar
              name="You"
              avatarUrl={viewerAvatarUrl}
              isActive={isMyTurn}
              isWinner={state.winnerIds.includes(viewerId)}
              size="sm"
              hideName
            />
            <div className="leading-tight">
              <p className="font-black text-white">
                You · <span className="text-[#FFD43B]">{state.scores[viewerId] ?? 0} pts</span>
              </p>
              <p className="text-[10.5px] font-bold text-slate-300">
                Melds: {state.myMelds.length} · Deadwood:{" "}
                <span className={state.myDeadwood <= 10 ? "text-emerald-400" : "text-amber-300"}>
                  {state.myDeadwood} pts
                </span>
              </p>
            </div>
          </div>

          {selectedCardId && isMyTurn && state.turnStep === "discard" && (
            <div className="flex items-center gap-2">
              {selectedCardId !== state.drawnFromDiscardId && (
                <button
                  type="button"
                  onClick={() => {
                    playSound("card");
                    triggerHaptic(10);
                    sendGameAction({ type: "discard", cardId: selectedCardId });
                  }}
                  className="rounded-xl bg-cyan-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow transition-transform active:scale-95"
                >
                  Discard Card
                </button>
              )}
              {knockSet.has(selectedCardId) && (
                <button
                  type="button"
                  onClick={() => {
                    playSound("win");
                    triggerHaptic(15);
                    sendGameAction({ type: "knock", discardCardId: selectedCardId });
                  }}
                  className="rounded-xl bg-gradient-to-r from-[#FFD43B] to-[#F59E0B] px-3.5 py-1.5 text-xs font-black text-[#170B2B] shadow transition-transform active:scale-95"
                >
                  {ginSet.has(selectedCardId) ? "Declare GIN!" : "Knock!"}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="no-scrollbar flex items-end justify-start overflow-x-auto px-3 pb-1 pt-3 sm:justify-center">
          {state.myHand.map((card, idx) => {
            const inMeld = meldedIds.has(card.id);
            const isSelected = selectedCardId === card.id;
            const canKnockCard = knockSet.has(card.id);
            const canClick = isMyTurn && state.turnStep === "discard";
            const tilt = (idx - (state.myHand.length - 1) / 2) * 1.4;
            return (
              <button
                key={card.id}
                type="button"
                disabled={!canClick}
                onClick={() => {
                  triggerHaptic(6);
                  setSelectedCardId(isSelected ? null : card.id);
                }}
                style={{
                  zIndex: isSelected ? 40 : idx + 1,
                  transform: isSelected
                    ? "translate3d(0, -14px, 0) scale(1.06)"
                    : `rotate(${tilt.toFixed(1)}deg)`
                }}
                className={`gm-card-fan-btn relative shrink-0 ${
                  idx > 0 ? "-ml-2 sm:-ml-1.5" : ""
                } ${canClick ? "cursor-pointer hover:-translate-y-2.5" : "cursor-default"}`}
              >
                <PokerCard
                  card={toPokerCardCode(card)}
                  size="md"
                  highlighted={isSelected || canKnockCard}
                  dealDelayMs={Math.min(idx * 25, 250)}
                />
                {inMeld && (
                  <span className="absolute -bottom-1 left-1/2 z-20 -translate-x-1/2 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[8px] font-black text-slate-950 shadow">
                    MELD
                  </span>
                )}
                {canKnockCard && (
                  <span className="absolute -top-1.5 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#FFD43B] px-1.5 py-0.5 text-[8px] font-black text-[#170B2B] shadow">
                    {ginSet.has(card.id) ? "GIN" : "KNK"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Gin Rummy Champion!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Winner"
        }
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players)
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
