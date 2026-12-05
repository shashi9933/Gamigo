import { useEffect, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { RummyCard, RummyPublicState, RummySuit } from "@shared/games/rummy/types";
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

const SUIT_GLYPH: Record<RummySuit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣"
};

function rankLabel(rank: number): string {
  if (rank === 1) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  return String(rank);
}

function CardTile({ card }: { card: RummyCard }) {
  const red = card.suit === "hearts" || card.suit === "diamonds";
  return (
    <div className="flex flex-col items-center leading-none">
      <span className={`text-sm font-black ${red ? "text-rose-600" : "text-slate-900"}`}>
        {rankLabel(card.rank)}
      </span>
      <span className={`text-lg ${red ? "text-rose-600" : "text-slate-900"}`}>
        {SUIT_GLYPH[card.suit]}
      </span>
    </div>
  );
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
  const meldedIds = new Set(state.myMelds.flatMap((m) => m.cards.map((c) => c.id)));
  const knockSet = new Set(state.knockDiscardIds);
  const ginSet = new Set(state.ginDiscardIds);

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
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#051B14]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-2.5 px-3 py-2">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/85 px-3 py-2">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
              Gin Rummy · Round {state.round} · Goal: {state.config.targetPoints} pts
            </p>
            <p className="text-xs font-bold text-slate-200">{state.lastEvent}</p>
          </div>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase === "play"}
          />
        </div>

        {/* Player Scores */}
        <div className="flex flex-wrap gap-1.5">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            return (
              <div
                key={pid}
                className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 ${
                  state.currentTurnId === pid && state.phase === "play"
                    ? "border-amber-400 bg-slate-800/95"
                    : "border-white/15 bg-slate-900/80"
                }`}
              >
                <GamePlayerAvatar
                  name={pid === viewerId ? "You" : pl?.name ?? "Player"}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={state.currentTurnId === pid && state.phase === "play"}
                  isWinner={state.winnerIds.includes(pid)}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                />
                <span className="text-[10px] font-black text-white">
                  {pid === viewerId ? "You" : pl?.name ?? "Player"}: {state.scores[pid] ?? 0}pt (
                  {state.handCounts[pid] ?? 0} cards)
                </span>
              </div>
            );
          })}
        </div>

        {/* Center Deck / Discard / Round Reveal */}
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-emerald-400/35 bg-emerald-950/75 p-4">
          {state.phase === "round_over" && state.lastReveal ? (
            <div className="flex w-full flex-col items-center gap-2 text-center">
              <p className="text-sm font-black text-amber-300">
                {state.lastReveal.wasGin
                  ? "GIN!"
                  : state.lastReveal.wasUndercut
                    ? "UNDERCUT!"
                    : "Round Finished"}{" "}
                (+{state.lastReveal.pointsAwarded} pts)
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {state.playerOrder.map((pid) => {
                  const pl = players.find((p) => p.id === pid);
                  return (
                    <span
                      key={pid}
                      className="rounded-lg bg-slate-900/80 px-2.5 py-1 text-xs font-bold text-white"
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
                className="rounded-xl bg-emerald-400 px-5 py-2 text-xs font-black text-slate-950"
              >
                Next Round →
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-6">
              <button
                type="button"
                disabled={!isMyTurn || state.turnStep !== "draw"}
                onClick={() => {
                  triggerHaptic(10);
                  sendGameAction({ type: "draw_stock" });
                }}
                className={`flex h-24 w-16 flex-col items-center justify-center rounded-xl border-2 bg-indigo-950 shadow-lg transition ${
                  isMyTurn && state.turnStep === "draw"
                    ? "cursor-pointer border-cyan-400 ring-2 ring-cyan-300/60 hover:-translate-y-1"
                    : "border-indigo-400/50 opacity-85"
                }`}
              >
                <span className="text-xs font-black text-cyan-300">STOCK</span>
                <span className="text-lg font-black text-white">{state.stockCount}</span>
              </button>

              <button
                type="button"
                disabled={!isMyTurn || state.turnStep !== "draw" || !state.topDiscard}
                onClick={() => {
                  triggerHaptic(10);
                  sendGameAction({ type: "draw_discard" });
                }}
                className={`flex h-24 w-16 flex-col items-center justify-center rounded-xl border-2 bg-white shadow-lg transition ${
                  isMyTurn && state.turnStep === "draw" && state.topDiscard
                    ? "cursor-pointer border-amber-400 ring-2 ring-amber-300/60 hover:-translate-y-1"
                    : "border-slate-300"
                }`}
              >
                {state.topDiscard ? (
                  <CardTile card={state.topDiscard} />
                ) : (
                  <span className="text-[10px] font-bold text-slate-400">EMPTY</span>
                )}
              </button>
            </div>
          )}

          {isMyTurn && (
            <p className="text-xs font-black text-amber-300">
              {state.turnStep === "draw"
                ? "Your Turn: Draw from Stock or Discard pile"
                : "Tap a card to select -> Discard or Knock / GIN!"}
            </p>
          )}
        </div>

        {/* Viewer Hand & Melds Summary */}
        <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-black text-white">
              Melds: {state.myMelds.length} · Deadwood:{" "}
              <span
                className={state.myDeadwood <= 10 ? "text-emerald-400" : "text-amber-300"}
              >
                {state.myDeadwood} pts
              </span>
            </span>
            {selectedCardId && isMyTurn && state.turnStep === "discard" && (
              <div className="flex gap-1.5">
                {selectedCardId !== state.drawnFromDiscardId && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      sendGameAction({ type: "discard", cardId: selectedCardId });
                    }}
                    className="rounded-lg bg-cyan-400 px-3 py-1 text-xs font-black text-slate-950"
                  >
                    Discard
                  </button>
                )}
                {knockSet.has(selectedCardId) && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(15);
                      sendGameAction({ type: "knock", discardCardId: selectedCardId });
                    }}
                    className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-black text-slate-950"
                  >
                    {ginSet.has(selectedCardId) ? "Declare GIN!" : "Knock!"}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-1.5">
            {state.myHand.map((card) => {
              const inMeld = meldedIds.has(card.id);
              const isSelected = selectedCardId === card.id;
              const canKnockCard = knockSet.has(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!isMyTurn || state.turnStep !== "discard"}
                  onClick={() =>
                    setSelectedCardId(isSelected ? null : card.id)
                  }
                  className={`relative flex h-16 w-11 items-center justify-center rounded-xl border-2 bg-white shadow transition-transform sm:h-[70px] sm:w-12 ${
                    isSelected
                      ? "-translate-y-2 border-amber-400 ring-2 ring-amber-300"
                      : inMeld
                        ? "border-emerald-400"
                        : "border-slate-300"
                  }`}
                >
                  <CardTile card={card} />
                  {inMeld && (
                    <span className="absolute -bottom-1.5 rounded bg-emerald-500 px-1 text-[8px] font-black text-slate-950">
                      MELD
                    </span>
                  )}
                  {canKnockCard && (
                    <span className="absolute -top-1.5 rounded bg-amber-400 px-1 text-[8px] font-black text-slate-950">
                      {ginSet.has(card.id) ? "GIN" : "KNK"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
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
