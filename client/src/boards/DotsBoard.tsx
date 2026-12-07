import { useEffect, useRef } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { DotsPublicState } from "@shared/games/dots/types";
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

interface DotsBoardProps {
  state: DotsPublicState;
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

const SEAT_COLORS = ["#38BDF8", "#F472B6", "#19E58B", "#FFD43B"];

export function DotsBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "cyber-cyan",
  turnDeadline = null,
  turnTimerSeconds = 30,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: DotsBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevBoxesCountRef = useRef(0);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;
  const n = state.config.gridSize;

  const colorFor = (pid: string | null) => {
    if (!pid) return "rgba(255,255,255,0.14)";
    const idx = state.playerOrder.indexOf(pid);
    return SEAT_COLORS[(idx === -1 ? 0 : idx) % SEAT_COLORS.length]!;
  };

  useEffect(() => {
    const claimed = Object.values(state.scores).reduce((a, b) => a + b, 0);
    if (claimed > prevBoxesCountRef.current) {
      playSound("turn");
      triggerHaptic(14);
    } else if (state.lastEdge) {
      playSound("wood_tap");
    }
    prevBoxesCountRef.current = claimed;
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      const won = state.winnerIds.includes(viewerId);
      const draw = state.winnerIds.length !== 1;
      playSound(won ? "win" : draw ? "draw" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.lastEdge, state.scores, state.phase, state.winnerIds, viewerId]);

  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const claim = (kind: "h" | "v", row: number, col: number) => {
    if (!isMyTurn) return;
    triggerHaptic(8);
    sendGameAction({ type: "claim_edge", kind, row, col });
  };

  const spacing = 100 / n;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Players + Timer */}
      <div className="relative z-10 mx-auto flex w-full max-w-lg flex-wrap items-center justify-center gap-2 px-3 pt-2">
        {state.playerOrder.map((pid, idx) => {
          const pl = players.find((p) => p.id === pid);
          const col = SEAT_COLORS[idx % SEAT_COLORS.length]!;
          return (
            <div
              key={pid}
              style={{ borderColor: `${col}88` }}
              className="flex items-center gap-2 rounded-2xl border bg-[#230D40]/90 px-2.5 py-1"
            >
              <GamePlayerAvatar
                name={pid === viewerId ? "You" : pl?.name ?? pid}
                avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                isActive={state.phase === "playing" && state.currentTurnId === pid}
                isWinner={state.winnerIds.includes(pid)}
                isSpeaking={voiceSpeakingIds.includes(pid)}
                voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                size="sm"
              />
              <div>
                <span
                  style={{ backgroundColor: col }}
                  className="inline-block h-2 w-4 rounded-full"
                />
                <p className="font-mono text-xs font-black text-white">
                  {state.scores[pid] ?? 0} box
                </p>
              </div>
            </div>
          );
        })}
        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "playing"}
        />
      </div>

      {/* Interactive SVG Dots & Edges */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-2 py-1">
        <div
          style={{ width: "min(90vw, 370px, calc(100dvh - 230px))" }}
          className="aspect-square rounded-[26px] border-2 border-[#BD83FF]/45 bg-[#190933]/94 p-3 shadow-2xl"
        >
          <svg viewBox="-8 -8 116 116" className="h-full w-full overflow-visible">
            {/* Claimed Boxes */}
            {state.boxes.map((row, r) =>
              row.map((owner, c) =>
                owner ? (
                  <rect
                    key={`box_${r}_${c}`}
                    x={c * spacing + 2}
                    y={r * spacing + 2}
                    width={spacing - 4}
                    height={spacing - 4}
                    rx={3}
                    fill={colorFor(owner)}
                    fillOpacity={0.34}
                  />
                ) : null
              )
            )}

            {/* Horizontal Edges */}
            {state.hEdges.map((row, r) =>
              row.map((owner, c) => {
                const open = !owner && isMyTurn;
                const isLast =
                  state.lastEdge?.kind === "h" &&
                  state.lastEdge.row === r &&
                  state.lastEdge.col === c;
                return (
                  <g
                    key={`h_${r}_${c}`}
                    onClick={open ? () => claim("h", r, c) : undefined}
                    className={open ? "cursor-pointer group" : undefined}
                  >
                    <line
                      x1={c * spacing + 2}
                      y1={r * spacing}
                      x2={(c + 1) * spacing - 2}
                      y2={r * spacing}
                      stroke="transparent"
                      strokeWidth={11}
                    />
                    <line
                      x1={c * spacing + 1.5}
                      y1={r * spacing}
                      x2={(c + 1) * spacing - 1.5}
                      y2={r * spacing}
                      stroke={owner ? colorFor(owner) : "rgba(255,255,255,0.22)"}
                      strokeWidth={owner ? (isLast ? 4.2 : 3.2) : 2}
                      strokeLinecap="round"
                      strokeDasharray={owner ? undefined : "2 2"}
                    />
                  </g>
                );
              })
            )}

            {/* Vertical Edges */}
            {state.vEdges.map((row, r) =>
              row.map((owner, c) => {
                const open = !owner && isMyTurn;
                const isLast =
                  state.lastEdge?.kind === "v" &&
                  state.lastEdge.row === r &&
                  state.lastEdge.col === c;
                return (
                  <g
                    key={`v_${r}_${c}`}
                    onClick={open ? () => claim("v", r, c) : undefined}
                    className={open ? "cursor-pointer group" : undefined}
                  >
                    <line
                      x1={c * spacing}
                      y1={r * spacing + 2}
                      x2={c * spacing}
                      y2={(r + 1) * spacing - 2}
                      stroke="transparent"
                      strokeWidth={11}
                    />
                    <line
                      x1={c * spacing}
                      y1={r * spacing + 1.5}
                      x2={c * spacing}
                      y2={(r + 1) * spacing - 1.5}
                      stroke={owner ? colorFor(owner) : "rgba(255,255,255,0.22)"}
                      strokeWidth={owner ? (isLast ? 4.2 : 3.2) : 2}
                      strokeLinecap="round"
                      strokeDasharray={owner ? undefined : "2 2"}
                    />
                  </g>
                );
              })
            )}

            {/* Grid Dots */}
            {Array.from({ length: n + 1 }).map((_, r) =>
              Array.from({ length: n + 1 }).map((__, c) => (
                <circle
                  key={`dot_${r}_${c}`}
                  cx={c * spacing}
                  cy={r * spacing}
                  r={2.8}
                  fill="#FFFFFF"
                />
              ))
            )}
          </svg>
        </div>

        <p className="mt-2 rounded-full bg-[#230D40]/90 px-3.5 py-1 text-xs font-extrabold text-[#E9D5FF] ring-1 ring-white/15">
          {isMyTurn ? "Tap any dashed line to connect!" : state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Dots & Boxes Winner!"
        winnerName={
          state.winnerIds.length > 1
            ? "Shared Victory!"
            : winnerPlayer
              ? winnerPlayer.id === viewerId
                ? "You"
                : winnerPlayer.name
              : "Winner"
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
