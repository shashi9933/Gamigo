import { useEffect, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { CarromCoin, CarromPublicState, CarromShotFrame } from "@shared/games/carrom/types";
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

interface CarromBoardProps {
  state: CarromPublicState;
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

export function CarromBoard({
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
}: CarromBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const prevSeqRef = useRef<number>(state.lastShot?.seq ?? 0);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const amP1 = state.playerOrder[1] === viewerId;
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;

  const [visualStrikerX, setVisualStrikerX] = useState<number>(50);
  const [aimDrag, setAimDrag] = useState<{ vx: number; vy: number } | null>(null);
  const [animFrame, setAnimFrame] = useState<CarromShotFrame | null>(null);

  useEffect(() => {
    const shot = state.lastShot;
    if (!shot || shot.seq === prevSeqRef.current) return;
    prevSeqRef.current = shot.seq;
    playSound("whoosh");
    playSound("wood_tap");

    if (shot.frames.length === 0) {
      setAnimFrame(null);
      return;
    }

    let idx = 0;
    let timerId: number | null = null;
    const stepFrame = () => {
      if (idx >= shot.frames.length) {
        setAnimFrame(null);
        if (shot.pocketedIds.length > 0) {
          playSound("score");
        }
        if (state.phase === "match_over") {
          playSound(state.winnerIds.includes(viewerId) ? "win" : "loss");
          triggerHaptic([15, 25, 20]);
        }
        return;
      }
      setAnimFrame(shot.frames[idx]!);
      idx += 1;
      timerId = window.setTimeout(stepFrame, 24);
    };

    stepFrame();
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [state.lastShot, state.phase, state.winnerIds, viewerId]);

  const toVisual = (bx: number, by: number): [number, number] =>
    amP1 ? [100 - bx, 100 - by] : [bx, by];

  const coinsToRender: CarromCoin[] = state.coins.map((c) => {
    const fCoin = animFrame?.coins.find((fc) => fc.id === c.id);
    return fCoin ? { ...c, x: fCoin.x, y: fCoin.y, pocketed: fCoin.pocketed } : c;
  });

  const activeTurnSlot = state.currentTurnId === state.playerOrder[1] ? 1 : 0;
  const idleBoardStrikerY = activeTurnSlot === 0 ? 84 : 16;
  const idleBoardStrikerX = amP1 && isMyTurn ? 100 - visualStrikerX : visualStrikerX;

  const strikerPos = animFrame
    ? animFrame.striker.visible
      ? toVisual(animFrame.striker.x, animFrame.striker.y)
      : null
    : toVisual(isMyTurn ? idleBoardStrikerX : 50, idleBoardStrikerY);

  const clientToBoardSvg = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [50, 84];
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * 100;
    const vy = ((clientY - rect.top) / rect.height) * 100;
    return [vx, vy];
  };

  const computeShotVector = () => {
    if (!aimDrag) return null;
    const dx = visualStrikerX - aimDrag.vx;
    const dy = 84 - aimDrag.vy;
    const dist = Math.hypot(dx, dy);
    if (dist < 3) return null;
    const power = Math.min(1, Math.max(0.18, dist / 28));
    // Normalize aim so dragging downward (or pulling back) shoots forward
    const vx = dx;
    const vy = dy;
    const boardDx = amP1 ? -vx : vx;
    const boardDy = amP1 ? -vy : vy;
    const angleDeg = (Math.atan2(boardDy, boardDx) * 180) / Math.PI;
    const boardStrikerX = amP1 ? 100 - visualStrikerX : visualStrikerX;
    return {
      boardStrikerX,
      angleDeg,
      power,
      previewX: visualStrikerX + (vx / dist) * (14 + power * 20),
      previewY: 84 + (vy / dist) * (14 + power * 20)
    };
  };

  const shotVec = computeShotVector();

  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);
  const winnerId = state.winnerIds.length === 1 ? state.winnerIds[0]! : null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#1D0F07]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200/40 bg-[#32190B]/90 px-2.5 py-1.5 shadow-lg">
          <GamePlayerAvatar
            name={p0Id === viewerId ? "You" : p0?.name ?? "White"}
            avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p0Id}
            isWinner={state.winnerIds.includes(p0Id)}
            isSpeaking={voiceSpeakingIds.includes(p0Id)}
            voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
          <div>
            <p className="text-[11px] font-black text-white">⚪ White</p>
            <p className="text-xs font-extrabold text-amber-300">
              {state.scores[p0Id] ?? 0} / {state.config.targetPoints}
            </p>
          </div>
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "playing"}
        />

        <div className="flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-[#32190B]/90 px-2.5 py-1.5 shadow-lg">
          <div className="text-right">
            <p className="text-[11px] font-black text-slate-200">⚫ Black</p>
            <p className="text-xs font-extrabold text-amber-300">
              {state.scores[p1Id] ?? 0} / {state.config.targetPoints}
            </p>
          </div>
          <GamePlayerAvatar
            name={p1Id === viewerId ? "You" : p1?.name ?? "Black"}
            avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p1Id}
            isWinner={state.winnerIds.includes(p1Id)}
            isSpeaking={voiceSpeakingIds.includes(p1Id)}
            voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
        </div>
      </div>

      {/* Carrom Wooden Board */}
      <div
        style={{ width: "min(94vw, 390px, calc(100dvh - 230px))" }}
        className="relative z-10 mx-auto my-1 flex flex-col items-center px-2"
      >
        <div className="gm-board-3d-frame w-full rounded-[26px] border-[6px] border-[#5C2B10] bg-[#3E1C09] p-1.5">
          <svg
            ref={svgRef}
            viewBox="0 0 100 100"
            className="w-full touch-none select-none rounded-2xl bg-[#FEF3C7]"
            onPointerDown={(e) => {
              if (!isMyTurn || animFrame) return;
              const [vx, vy] = clientToBoardSvg(e.clientX, e.clientY);
              if (Math.hypot(vx - visualStrikerX, vy - 84) <= 14) {
                e.currentTarget.setPointerCapture(e.pointerId);
                setAimDrag({ vx, vy });
              }
            }}
            onPointerMove={(e) => {
              if (!aimDrag) return;
              const [vx, vy] = clientToBoardSvg(e.clientX, e.clientY);
              setAimDrag({ vx, vy });
            }}
            onPointerUp={() => {
              if (!aimDrag) return;
              const vec = computeShotVector();
              setAimDrag(null);
              if (vec) {
                triggerHaptic(14);
                sendGameAction({
                  type: "shoot",
                  strikerX: vec.boardStrikerX,
                  angleDeg: vec.angleDeg,
                  power: vec.power
                });
              }
            }}
          >
            {/* Outer Playing Border */}
            <rect
              x="4"
              y="4"
              width="92"
              height="92"
              rx="6"
              fill="#FDE68A"
              stroke="#92400E"
              strokeWidth="1.2"
            />

            {/* 4 Corner Pockets */}
            {[
              [7.5, 7.5],
              [92.5, 7.5],
              [7.5, 92.5],
              [92.5, 92.5]
            ].map(([px, py], i) => (
              <circle
                key={i}
                cx={px}
                cy={py}
                r="4.9"
                fill="#1C1917"
                stroke="#78350F"
                strokeWidth="0.7"
              />
            ))}

            {/* Baselines */}
            <line x1="18" y1="84" x2="82" y2="84" stroke="#B45309" strokeWidth="1" strokeDasharray="1.5 1.5" />
            <line x1="18" y1="16" x2="82" y2="16" stroke="#B45309" strokeWidth="1" strokeDasharray="1.5 1.5" />
            <circle cx="18" cy="84" r="2.2" fill="#DC2626" opacity="0.6" />
            <circle cx="82" cy="84" r="2.2" fill="#DC2626" opacity="0.6" />

            {/* Center Rose Circle */}
            <circle cx="50" cy="50" r="14" fill="none" stroke="#DC2626" strokeWidth="0.7" opacity="0.7" />
            <circle cx="50" cy="50" r="3.5" fill="#DC2626" opacity="0.35" />

            {/* Coins */}
            {coinsToRender
              .filter((c) => !c.pocketed)
              .map((coin) => {
                const [cx, cy] = toVisual(coin.x, coin.y);
                const fill =
                  coin.kind === "queen"
                    ? "#E11D48"
                    : coin.kind === "white"
                      ? "#F8FAFC"
                      : "#18181B";
                const stroke =
                  coin.kind === "queen"
                    ? "#FFE4E6"
                    : coin.kind === "white"
                      ? "#475569"
                      : "#71717A";
                return (
                  <g key={coin.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="2.6"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="0.55"
                    />
                    <circle cx={cx} cy={cy} r="1.2" fill="none" stroke={stroke} strokeWidth="0.3" opacity="0.6" />
                  </g>
                );
              })}

            {/* Aim Guide */}
            {shotVec && aimDrag && (
              <>
                <line
                  x1={visualStrikerX}
                  y1={84}
                  x2={aimDrag.vx}
                  y2={aimDrag.vy}
                  stroke="#F59E0B"
                  strokeWidth="0.9"
                  strokeDasharray="1.5 1"
                />
                <line
                  x1={visualStrikerX}
                  y1={84}
                  x2={shotVec.previewX}
                  y2={shotVec.previewY}
                  stroke="#0284C7"
                  strokeWidth="1.2"
                  strokeDasharray="2 1.5"
                />
              </>
            )}

            {/* Striker */}
            {strikerPos && (
              <g>
                <circle
                  cx={strikerPos[0]}
                  cy={strikerPos[1]}
                  r="3.3"
                  fill="#38BDF8"
                  stroke="#0369A1"
                  strokeWidth="0.8"
                />
                <circle
                  cx={strikerPos[0]}
                  cy={strikerPos[1]}
                  r="1.5"
                  fill="#E0F2FE"
                />
              </g>
            )}
          </svg>
        </div>

        {/* Baseline Slider & Quick Break Control */}
        <div className="mt-2 flex w-full items-center gap-2 rounded-2xl border border-amber-400/30 bg-[#32190B]/95 px-3 py-2">
          <span className="text-[11px] font-black text-amber-200">Slide</span>
          <input
            type="range"
            min={18}
            max={82}
            value={visualStrikerX}
            disabled={!isMyTurn || Boolean(animFrame)}
            onChange={(e) => setVisualStrikerX(Number(e.target.value))}
            aria-label="Position striker horizontally"
            className="flex-1 accent-sky-400"
          />
          <button
            type="button"
            disabled={!isMyTurn || Boolean(animFrame)}
            onClick={() => {
              if (!isMyTurn) return;
              triggerHaptic(14);
              const boardStrikerX = amP1 ? 100 - visualStrikerX : visualStrikerX;
              sendGameAction({
                type: "shoot",
                strikerX: boardStrikerX,
                angleDeg: amP1 ? 90 : -90,
                power: 0.85
              });
            }}
            className="rounded-xl bg-sky-500 px-2.5 py-1 text-[11px] font-black text-slate-950 disabled:opacity-45"
          >
            Straight Shot
          </button>
        </div>

        <p className="mt-1.5 rounded-full bg-[#32190B]/90 px-3.5 py-1 text-xs font-bold text-amber-100 ring-1 ring-white/15">
          {isMyTurn ? "Drag striker back like a slingshot to aim & fire!" : state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Carrom Champion!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Winner"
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
