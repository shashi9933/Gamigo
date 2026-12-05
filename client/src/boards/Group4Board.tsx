import { useEffect, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { Group4Group, Group4PublicState } from "@shared/games/group4/types";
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

interface Group4BoardProps {
  state: Group4PublicState;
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

const GROUP_STYLES: Record<Group4Group["color"], string> = {
  amber: "border-amber-300 bg-amber-400 text-slate-950",
  emerald: "border-emerald-300 bg-emerald-400 text-slate-950",
  cyan: "border-cyan-300 bg-cyan-400 text-slate-950",
  violet: "border-violet-300 bg-violet-400 text-slate-950"
};

export function Group4Board({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "violet-lounge",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: Group4BoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [selected, setSelected] = useState<string[]>([]);
  const prevFeedbackRef = useRef<string | null>(null);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const myProg = state.myProgress;

  useEffect(() => {
    setSelected([]);
    const fb = myProg?.lastFeedback ?? null;
    if (fb && fb !== prevFeedbackRef.current) {
      prevFeedbackRef.current = fb;
      playSound(fb === "correct" ? "tile" : "error");
    }
    if (state.phase === "match_over") {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
  }, [myProg?.solvedGroups.length, myProg?.mistakes, state.phase, myProg?.lastFeedback]);

  const toggleWord = (word: string) => {
    if (!myProg || myProg.finished) return;
    triggerHaptic(6);
    setSelected((prev) => {
      if (prev.includes(word)) return prev.filter((w) => w !== word);
      if (prev.length >= 4) return prev;
      return [...prev, word];
    });
  };

  const groupsToDisplay =
    state.phase === "match_over" && state.revealedGroups
      ? state.revealedGroups
      : (myProg?.solvedGroups ?? []);

  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#0D0B21]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-xl flex-col gap-2.5 px-3 py-2">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/85 px-3 py-2">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-violet-300">
              Group 4 · Create 4 Groups of 4 Words
            </p>
            <p className="text-xs font-bold text-slate-200">
              {myProg?.lastFeedback === "one_away"
                ? "🔥 One away! 3 of your 4 match."
                : state.lastEvent}
            </p>
          </div>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase === "playing"}
          />
        </div>

        {/* Live Standings */}
        <div className="flex flex-wrap gap-1.5">
          {state.leaderboard.map((entry) => {
            const pl = players.find((p) => p.id === entry.playerId);
            return (
              <div
                key={entry.playerId}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/80 px-2 py-1"
              >
                <GamePlayerAvatar
                  name={entry.playerId === viewerId ? "You" : pl?.name ?? "Solver"}
                  avatarUrl={resolvePlayerAvatarUrl(
                    entry.playerId,
                    viewerId,
                    viewerAvatarUrl,
                    players
                  )}
                  isActive={!entry.finished && state.phase === "playing"}
                  isWinner={state.winnerIds.includes(entry.playerId)}
                  isSpeaking={voiceSpeakingIds.includes(entry.playerId)}
                  voiceState={resolveAvatarVoiceState(
                    entry.playerId,
                    voicePeerIds,
                    voiceMutedIds
                  )}
                  size="sm"
                />
                <span className="text-[10px] font-black text-white">
                  {entry.playerId === viewerId ? "You" : pl?.name}: {entry.solvedCount}/4 ·{" "}
                  {entry.score}pt
                </span>
              </div>
            );
          })}
        </div>

        {/* Solved Group Banners */}
        {groupsToDisplay.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {groupsToDisplay.map((g) => (
              <div
                key={g.id}
                className={`rounded-2xl border-2 px-3 py-2 text-center shadow ${GROUP_STYLES[g.color]}`}
              >
                <p className="text-xs font-black uppercase tracking-wider">{g.title}</p>
                <p className="text-[11px] font-bold opacity-90">{g.words.join(" · ")}</p>
              </div>
            ))}
          </div>
        )}

        {/* Remaining 4x4 Word Tiles */}
        {state.phase === "playing" && myProg && !myProg.finished && (
          <>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {myProg.remainingWords.map((word) => {
                const isSel = selected.includes(word);
                return (
                  <button
                    key={word}
                    type="button"
                    onClick={() => toggleWord(word)}
                    className={`flex min-h-[54px] items-center justify-center rounded-xl border-2 px-1 py-2 text-center text-[11px] font-black uppercase tracking-tight transition-transform active:scale-95 sm:min-h-[60px] sm:text-xs ${
                      isSel
                        ? "border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.5)]"
                        : "border-slate-600 bg-slate-800/90 text-white hover:border-violet-400"
                    }`}
                  >
                    {word}
                  </button>
                );
              })}
            </div>

            {/* Mistakes Dots & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/90 px-3 py-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-300">Mistakes Left:</span>
                {Array.from({ length: myProg.maxMistakes }).map((_, idx) => {
                  const alive = idx < myProg.maxMistakes - myProg.mistakes;
                  return (
                    <span
                      key={idx}
                      className={`h-3 w-3 rounded-full ${
                        alive ? "bg-emerald-400" : "bg-rose-500/40"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "shuffle" })}
                  className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200"
                >
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={selected.length !== 4}
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "submit_group", words: selected });
                    setSelected([]);
                  }}
                  className="rounded-xl bg-violet-500 px-4 py-1.5 text-xs font-black text-white disabled:opacity-40"
                >
                  Submit ({selected.length}/4)
                </button>
              </div>
            </div>
          </>
        )}

        {state.phase === "playing" && myProg?.finished && (
          <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-4 text-center text-xs font-black text-cyan-300">
            {myProg.won
              ? "Solved! Waiting for other players to finish..."
              : "Out of lives! Waiting for other solvers..."}
          </div>
        )}
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Group 4 Results!"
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
