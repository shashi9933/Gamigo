import { useEffect, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { CodenamesPublicState } from "@shared/games/codenames/types";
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

interface CodenamesBoardProps {
  state: CodenamesPublicState;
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

function roleTileStyle(role: string, revealed: boolean): string {
  if (role === "red") {
    return revealed
      ? "border-rose-300 bg-rose-600 text-white shadow-[0_0_12px_rgba(244,63,94,0.5)]"
      : "border-rose-400/70 bg-rose-950/75 text-rose-100";
  }
  if (role === "blue") {
    return revealed
      ? "border-sky-300 bg-sky-600 text-white shadow-[0_0_12px_rgba(56,189,248,0.5)]"
      : "border-sky-400/70 bg-sky-950/75 text-sky-100";
  }
  if (role === "assassin") {
    return revealed
      ? "border-rose-500 bg-black text-rose-400 ring-2 ring-rose-500"
      : "border-slate-500 bg-slate-950 text-rose-300";
  }
  if (role === "neutral") {
    return revealed
      ? "border-amber-300/60 bg-amber-800/80 text-amber-100"
      : "border-amber-400/40 bg-amber-950/60 text-amber-200";
  }
  return "border-slate-600/80 bg-slate-800/90 text-slate-100 hover:border-cyan-400";
}

export function CodenamesBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "cyber-cyan",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: CodenamesBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [clueWord, setClueWord] = useState("");
  const [clueCount, setClueCount] = useState(2);
  const prevEventRef = useRef(state.lastEvent);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const myTeam = state.teams[viewerId];
  const spymasterId = state.spymasters[state.currentTeam];
  const myTeamCount = state.playerOrder.filter((id) => state.teams[id] === myTeam).length;
  const isMyTeamTurn = state.phase !== "match_over" && myTeam === state.currentTeam;
  const canGiveClue = state.phase === "clue" && viewerId === spymasterId;
  const canGuess =
    state.phase === "guess" &&
    isMyTeamTurn &&
    (myTeamCount === 1 || viewerId !== spymasterId);

  useEffect(() => {
    if (state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      playSound("tile");
    }
    if (state.phase === "match_over") {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
  }, [state.lastEvent, state.phase]);

  const handleGiveClue = () => {
    const clean = clueWord.trim().replace(/\s+/g, "").toUpperCase();
    if (!clean) return;
    triggerHaptic(10);
    sendGameAction({ type: "give_clue", word: clean, count: clueCount });
    setClueWord("");
  };

  const winnerTeamLabel = state.winnerTeam
    ? `${state.winnerTeam.toUpperCase()} Team Wins!`
    : "Match Complete";
  const firstWinner = state.winnerIds[0] ?? null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#0B1120]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col gap-2.5 px-3 py-2">
        {/* Top Scoreboard & Timer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/85 px-3 py-2">
          <div className="flex items-center gap-3">
            <div
              className={`rounded-xl px-2.5 py-1 text-xs font-black ${
                state.currentTeam === "red" && state.phase !== "match_over"
                  ? "bg-rose-600 text-white ring-2 ring-rose-300"
                  : "bg-rose-950/70 text-rose-200"
              }`}
            >
              RED: {state.remaining.red} left
            </div>
            <div
              className={`rounded-xl px-2.5 py-1 text-xs font-black ${
                state.currentTeam === "blue" && state.phase !== "match_over"
                  ? "bg-sky-600 text-white ring-2 ring-sky-300"
                  : "bg-sky-950/70 text-sky-200"
              }`}
            >
              BLUE: {state.remaining.blue} left
            </div>
          </div>

          <div className="flex items-center gap-2">
            {state.isSpymaster && (
              <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-[10px] font-black uppercase text-amber-300">
                Spymaster Key
              </span>
            )}
            <TurnTimer
              turnDeadline={turnDeadline}
              pausedRemainingMs={null}
              isPlaying={state.phase !== "match_over"}
            />
          </div>
        </div>

        {/* Players Strip */}
        <div className="flex flex-wrap gap-1.5">
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const team = state.teams[pid];
            const isSpy = state.spymasters[team] === pid;
            return (
              <div
                key={pid}
                className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 ${
                  team === "red"
                    ? "border-rose-500/40 bg-rose-950/50"
                    : "border-sky-500/40 bg-sky-950/50"
                }`}
              >
                <GamePlayerAvatar
                  name={pid === viewerId ? "You" : pl?.name ?? "Agent"}
                  avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                  isActive={state.currentTeam === team && state.phase !== "match_over"}
                  isWinner={state.winnerIds.includes(pid)}
                  isSpeaking={voiceSpeakingIds.includes(pid)}
                  voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                  size="sm"
                />
                <div className="leading-tight">
                  <p className="max-w-[70px] truncate text-[10px] font-extrabold text-white">
                    {pid === viewerId ? "You" : pl?.name ?? "Agent"}
                  </p>
                  <p className="text-[9px] font-bold uppercase text-slate-300">
                    {team} {isSpy ? "· Spy" : ""}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Clue / Status Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/80 px-3 py-2">
          <div>
            {state.activeClue ? (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase text-slate-400">Clue:</span>
                <span className="rounded-lg bg-amber-400 px-2.5 py-0.5 text-sm font-black tracking-wide text-slate-950">
                  {state.activeClue.word} ({state.activeClue.count})
                </span>
                <span className="text-xs font-extrabold text-cyan-300">
                  {state.activeClue.remainingGuesses} left
                </span>
              </div>
            ) : (
              <p className="text-xs font-bold text-slate-200">{state.lastEvent}</p>
            )}
          </div>

          {canGuess && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                sendGameAction({ type: "end_turn" });
              }}
              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-black text-slate-950 active:scale-95"
            >
              End Turn
            </button>
          )}
        </div>

        {/* 5x5 Word Grid */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {state.cards.map((card) => (
            <button
              key={card.index}
              type="button"
              disabled={!canGuess || card.revealed}
              onClick={() => {
                triggerHaptic(10);
                sendGameAction({ type: "guess_card", index: card.index });
              }}
              className={`relative flex min-h-[54px] flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 text-center transition-transform sm:min-h-[64px] ${roleTileStyle(
                card.role,
                card.revealed
              )} ${canGuess && !card.revealed ? "cursor-pointer active:scale-95" : "cursor-default"} ${
                card.revealed ? "opacity-85" : ""
              }`}
            >
              <span
                className={`break-words text-[10px] font-black uppercase tracking-tight sm:text-xs ${
                  card.revealed ? "line-through decoration-2" : ""
                }`}
              >
                {card.word}
              </span>
              {card.role === "assassin" && (
                <span className="mt-0.5 text-[9px] font-extrabold text-rose-400">
                  ASSASSIN
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Spymaster Clue Input */}
        {canGiveClue && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-400/40 bg-slate-900/90 p-2.5">
            <input
              type="text"
              value={clueWord}
              maxLength={24}
              onChange={(e) => setClueWord(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleGiveClue();
              }}
              placeholder="One-word Spymaster clue..."
              className="min-w-[140px] flex-1 rounded-xl border border-slate-600 bg-slate-950 px-3 py-2 text-xs font-bold uppercase text-white outline-none focus:border-amber-400"
            />
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setClueCount(n)}
                  className={`h-8 w-8 rounded-lg text-xs font-black ${
                    clueCount === n
                      ? "bg-amber-400 text-slate-950"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleGiveClue}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 active:scale-95"
            >
              Send Clue
            </button>
          </div>
        )}
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title={winnerTeamLabel}
        winnerName={
          state.winnerTeam ? `${state.winnerTeam.toUpperCase()} Squad` : "Draw"
        }
        winnerAvatarUrl={
          firstWinner
            ? resolvePlayerAvatarUrl(firstWinner, viewerId, viewerAvatarUrl, players)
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
