import { useEffect, useMemo, useRef } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { OthelloPublicState } from "@shared/games/othello/types";
import { getLegalOthelloMoves } from "@shared/games/othello/engine";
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

interface OthelloBoardProps {
  state: OthelloPublicState;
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

export function OthelloBoard({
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
}: OthelloBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevEventRef = useRef<string>(state.lastEvent);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const mySlot: 1 | 2 = state.playerOrder[1] === viewerId ? 2 : 1;
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;

  const legalMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!isMyTurn) return map;
    for (const m of getLegalOthelloMoves(state.board, mySlot)) {
      map.set(`${m.row}_${m.col}`, m.flips.length);
    }
    return map;
  }, [isMyTurn, state.board, mySlot]);

  useEffect(() => {
    if (state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      playSound("wood_tap");
    }
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      const won = state.winnerIds.includes(viewerId);
      const draw = state.winnerIds.length !== 1;
      playSound(won ? "win" : draw ? "draw" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.lastEvent, state.phase, state.winnerIds, viewerId]);

  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);

  const winnerId = state.winnerIds.length === 1 ? state.winnerIds[0]! : null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#022C22]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-slate-400/40 bg-[#064E3B]/90 px-2.5 py-1.5 shadow-lg">
          <GamePlayerAvatar
            name={p0Id === viewerId ? "You" : p0?.name ?? "Obsidian"}
            avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p0Id}
            isWinner={state.winnerIds.includes(p0Id)}
            isSpeaking={voiceSpeakingIds.includes(p0Id)}
            voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
          <div>
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-950 ring-1 ring-white/70" />
            <p className="text-xs font-black text-white">{state.counts.p1}</p>
          </div>
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "playing"}
        />

        <div className="flex items-center gap-2 rounded-2xl border border-emerald-300/40 bg-[#064E3B]/90 px-2.5 py-1.5 shadow-lg">
          <div className="text-right">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-white ring-1 ring-slate-400" />
            <p className="text-xs font-black text-white">{state.counts.p2}</p>
          </div>
          <GamePlayerAvatar
            name={p1Id === viewerId ? "You" : p1?.name ?? "Pearl"}
            avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p1Id}
            isWinner={state.winnerIds.includes(p1Id)}
            isSpeaking={voiceSpeakingIds.includes(p1Id)}
            voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
        </div>
      </div>

      <div
        style={{ width: "min(94vw, 400px, calc(100dvh - 225px))" }}
        className="relative z-10 mx-auto my-1 flex flex-col items-center px-2"
      >
        <div className="gm-board-3d-frame w-full rounded-2xl border-[4px] border-emerald-400/50 bg-[#065F46] p-2">
          <div className="grid grid-cols-8 gap-1">
            {state.board.map((row, r) =>
              row.map((cell, c) => {
                const key = `${r}_${c}`;
                const flipCount = legalMap.get(key);
                const isLast = state.lastMove?.row === r && state.lastMove?.col === c;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!isMyTurn || flipCount === undefined}
                    onClick={() => {
                      if (!isMyTurn || flipCount === undefined) return;
                      triggerHaptic(10);
                      sendGameAction({ type: "place", row: r, col: c });
                    }}
                    aria-label={`Othello R${r + 1} C${c + 1}`}
                    className={`relative flex aspect-square items-center justify-center rounded-md bg-[#047857] shadow-inner transition-colors ${
                      flipCount !== undefined && isMyTurn
                        ? "cursor-pointer hover:bg-emerald-600"
                        : "cursor-default"
                    }`}
                  >
                    {cell !== 0 ? (
                      <span
                        className={`h-[80%] w-[80%] rounded-full transition-all duration-300 ${
                          isLast ? "ring-2 ring-amber-300" : ""
                        }`}
                        style={{
                          background:
                            cell === 1
                              ? "radial-gradient(circle at 30% 25%, #475569, #0F172A 65%, #020617)"
                              : "radial-gradient(circle at 30% 25%, #FFFFFF, #E2E8F0 65%, #94A3B8)",
                          boxShadow: "0 3px 6px rgba(0,0,0,0.5)"
                        }}
                      />
                    ) : (
                      flipCount !== undefined &&
                      state.config.showHints && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-200/30 text-[10px] font-black text-emerald-100 ring-1 ring-emerald-200/60">
                          {flipCount}
                        </span>
                      )
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <p className="mt-2 rounded-full bg-[#064E3B]/90 px-3.5 py-1 text-xs font-bold text-emerald-100 ring-1 ring-white/15">
          {isMyTurn
            ? `Your turn (${mySlot === 1 ? "Black" : "White"}) — tap a hinted square`
            : state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title={state.winnerIds.length === 1 ? "Othello Master!" : "Tie Game!"}
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Draw"
        }
        winnerAvatarUrl={
          winnerId ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players) : null
        }
        subtitle={state.lastEvent}
        isHost={isHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
