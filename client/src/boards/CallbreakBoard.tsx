import { useEffect, useRef } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { CallbreakCard, CallbreakPublicState, CallbreakSuit } from "@shared/games/callbreak/types";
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

interface CallbreakBoardProps {
  state: CallbreakPublicState;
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

const SUIT_GLYPH: Record<CallbreakSuit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣"
};

function rankLabel(rank: number): string {
  if (rank === 14) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  return String(rank);
}

function CardFace({ card }: { card: CallbreakCard }) {
  const red = card.suit === "hearts" || card.suit === "diamonds";
  return (
    <div className="flex flex-col items-center justify-between leading-none">
      <span className={`text-sm font-black ${red ? "text-rose-600" : "text-slate-900"}`}>
        {rankLabel(card.rank)}
      </span>
      <span className={`text-lg ${red ? "text-rose-600" : "text-slate-900"}`}>
        {SUIT_GLYPH[card.suit]}
      </span>
    </div>
  );
}

export function CallbreakBoard({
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
}: CallbreakBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevEventRef = useRef(state.lastEvent);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.currentTurnId === viewerId;
  const legalSet = new Set(state.legalCardIds);

  useEffect(() => {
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
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#071917]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-2.5 px-3 py-2">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/85 px-3 py-2">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
              Callbreak · Round {state.round}/{state.maxRounds} · Trick {state.trickNumber}/13 · ♠ Trump
            </p>
            <p className="text-xs font-bold text-slate-200">{state.lastEvent}</p>
          </div>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase === "bid" || state.phase === "play"}
          />
        </div>

        {/* Seats Strip */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const bid = state.bids[pid];
            const won = state.tricksWon[pid] ?? 0;
            return (
              <div
                key={pid}
                className={`flex items-center gap-1.5 rounded-xl border p-1.5 ${
                  state.currentTurnId === pid
                    ? "border-amber-400 bg-slate-800/95"
                    : "border-white/15 bg-slate-900/80"
                }`}
              >
                <GamePlayerAvatar
                  name={pid === viewerId ? "You" : pl?.name ?? "Player"}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={state.currentTurnId === pid}
                  isWinner={state.winnerIds.includes(pid)}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[10px] font-black text-white">
                    {pid === viewerId ? "You" : pl?.name ?? "Player"}
                  </p>
                  <p className="text-[10px] font-bold text-emerald-300">
                    {won}/{bid ?? "?"} · {state.scores[pid] ?? 0}pt
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Felt Trick Zone */}
        <div className="flex min-h-[148px] flex-col items-center justify-center rounded-3xl border-2 border-emerald-400/35 bg-emerald-950/75 p-4 shadow-inner">
          {state.phase === "bid" && isMyTurn ? (
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs font-black uppercase text-amber-300">
                Choose your Callbreak Bid (Tricks to win)
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      sendGameAction({ type: "bid", amount: n });
                    }}
                    className="h-10 w-10 rounded-xl border border-amber-300/60 bg-amber-400 text-sm font-black text-slate-950 active:scale-95"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ) : state.phase === "round_over" ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="text-sm font-black text-amber-300">
                Round {state.round} Complete!
              </p>
              <button
                type="button"
                onClick={() => sendGameAction({ type: "next_round" })}
                className="rounded-xl bg-emerald-400 px-5 py-2 text-xs font-black text-slate-950"
              >
                Deal Round {state.round + 1} →
              </button>
            </div>
          ) : state.currentTrick.length === 0 ? (
            <p className="text-xs font-bold text-emerald-200/70">
              {state.phase === "bid" ? "Waiting for bids..." : "Lead a card to start the trick!"}
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3">
              {state.currentTrick.map((play) => {
                const pl = players.find((p) => p.id === play.playerId);
                return (
                  <div key={play.playerId} className="flex flex-col items-center gap-1">
                    <div className="flex h-16 w-12 items-center justify-center rounded-xl border-2 border-slate-300 bg-white shadow-lg">
                      <CardFace card={play.card} />
                    </div>
                    <span className="text-[10px] font-bold text-emerald-100">
                      {play.playerId === viewerId ? "You" : pl?.name ?? "Seat"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Viewer Hand */}
        <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-2.5">
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-slate-300">
            <span>Your Hand ({state.myHand.length})</span>
            {state.phase === "play" && isMyTurn && (
              <span className="text-amber-300">Tap a highlighted card to play</span>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {state.myHand.map((card) => {
              const playable = state.phase === "play" && isMyTurn && legalSet.has(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!playable}
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "play_card", cardId: card.id });
                  }}
                  className={`flex h-16 w-11 items-center justify-center rounded-xl border-2 bg-white shadow transition-transform sm:h-[70px] sm:w-12 ${
                    playable
                      ? "-translate-y-1 cursor-pointer border-cyan-400 ring-2 ring-cyan-300/60 active:scale-95"
                      : state.phase === "play" && isMyTurn
                        ? "cursor-default border-slate-300 opacity-45"
                        : "cursor-default border-slate-300"
                  }`}
                >
                  <CardFace card={card} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Callbreak Champion!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Tie"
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
