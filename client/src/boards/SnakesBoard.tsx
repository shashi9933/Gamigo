import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Crown, Mic, MicOff } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { getGotiStyle } from "@shared/games/gotiPalette";
import type { SnakesPublicState } from "@shared/games/snakes/types";
import { useVoiceSpeakingIds, type VoiceChatController } from "../hooks/useVoiceChat";
import { useSmoothTurnHandoff } from "../hooks/useSmoothTurnHandoff";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import {
  DICE_ROLL_DURATION_MS,
  Dice3D,
  MiniDie3D,
  useDiceLifecycle
} from "../components/gameplay/shared/Dice3D";
import { GotiToken } from "../components/gameplay/shared/GotiToken";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { resolveAvatarVoiceState } from "../components/gameplay/shared/GamePlayerAvatar";

interface SnakesBoardProps {
  state: SnakesPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  turnDeadline?: number | null;
  turnTimerSeconds?: number;
  unreadChat?: boolean;
  onOpenChat?: () => void;
  voice?: VoiceChatController;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

/**
 * Maps a square number [1..boardSize] to normalized [x%, y%] center coordinates
 * on an N x N boustrophedon (zig-zag from bottom-left) Snakes & Ladders grid.
 */
function squareToPct(square: number, side: number): [number, number] {
  const zeroBased = square - 1;
  const rowFromBottom = Math.floor(zeroBased / side);
  const offsetInRow = zeroBased % side;
  const col =
    rowFromBottom % 2 === 0 ? offsetInRow : side - 1 - offsetInRow;
  const rowFromTop = side - 1 - rowFromBottom;
  return [((col + 0.5) / side) * 100, ((rowFromTop + 0.5) / side) * 100];
}

function sampleSnakeCurve(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  snakeIdx: number,
  t: number
): [number, number] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const dir = snakeIdx % 2 === 0 ? 1 : -1;
  const amp = dir * Math.min(8.5, Math.max(5.5, len * 0.16)) * Math.sin(Math.PI * t);
  const wave = Math.sin(t * Math.PI * 2.8);
  return [
    x1 + dx * t + nx * amp * wave,
    y1 + dy * t + ny * amp * wave
  ];
}

interface ViperPalette {
  bodyGradId: string;
  headDark: string;
  headLight: string;
  diamond: string;
  eyeGlow: string;
}

const VIPER_PALETTES: readonly ViperPalette[] = [
  {
    bodyGradId: "viperEmerald",
    headDark: "#0B291E",
    headLight: "#1F5E45",
    diamond: "#B7E4C7",
    eyeGlow: "#FF304D"
  },
  {
    bodyGradId: "viperCrimson",
    headDark: "#38040E",
    headLight: "#800F2F",
    diamond: "#FFB703",
    eyeGlow: "#FFE66D"
  },
  {
    bodyGradId: "viperShadow",
    headDark: "#140D2E",
    headLight: "#3B1F70",
    diamond: "#7DD3FC",
    eyeGlow: "#FF4D6D"
  }
];

function buildViperGeometry(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  snakeIdx: number
) {
  const STEPS = 28;
  const spine: [number, number][] = [];
  for (let i = 0; i <= STEPS; i++) {
    spine.push(sampleSnakeCurve(x1, y1, x2, y2, snakeIdx, i / STEPS));
  }

  const leftPts: string[] = [];
  const rightPts: string[] = [];
  const ridgePts: string[] = [];
  const diamonds: string[] = [];

  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const prev = spine[Math.max(0, i - 1)]!;
    const next = spine[Math.min(STEPS, i + 1)]!;
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const tlen = Math.max(0.001, Math.hypot(tx, ty));
    const nx = -ty / tlen;
    const ny = tx / tlen;

    // Muscular neck tapering smoothly to sharp whip tail
    const radius = Math.max(0.14, 1.72 * Math.pow(1 - t, 0.72));
    const [px, py] = spine[i]!;

    leftPts.push(`${(px + nx * radius).toFixed(2)},${(py + ny * radius).toFixed(2)}`);
    rightPts.unshift(`${(px - nx * radius).toFixed(2)},${(py - ny * radius).toFixed(2)}`);

    if (i <= STEPS - 2) {
      const hr = radius * 0.38;
      ridgePts.push(
        `${i === 0 ? "M" : "L"} ${(px + nx * hr).toFixed(2)} ${(py + ny * hr).toFixed(2)}`
      );
    }

    // Viper dorsal diamond scale markings along torso
    if (i >= 3 && i <= STEPS - 4 && i % 3 === 0) {
      const ux = tx / tlen;
      const uy = ty / tlen;
      const dl = radius * 0.95;
      const dw = radius * 0.56;
      const pTop = `${(px + ux * dl).toFixed(2)},${(py + uy * dl).toFixed(2)}`;
      const pRight = `${(px + nx * dw).toFixed(2)},${(py + ny * dw).toFixed(2)}`;
      const pBot = `${(px - ux * dl).toFixed(2)},${(py - uy * dl).toFixed(2)}`;
      const pLeft = `${(px - nx * dw).toFixed(2)},${(py - ny * dw).toFixed(2)}`;
      diamonds.push(`${pTop} ${pRight} ${pBot} ${pLeft}`);
    }
  }

  const p0 = spine[0]!;
  const p2 = spine[2]!;
  // Point viper skull away from its neck
  const headAngleDeg = (Math.atan2(p0[1] - p2[1], p0[0] - p2[0]) * 180) / Math.PI;

  return {
    bodyPoints: [...leftPts, ...rightPts].join(" "),
    ridgePath: ridgePts.join(" "),
    diamonds,
    headAngleDeg
  };
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

interface StaticLadderShape {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  rungs: number;
}

interface StaticSnakeShape {
  x1: number;
  y1: number;
  bodyPoints: string;
  ridgePath: string;
  diamonds: string[];
  headAngleDeg: number;
  pal: (typeof VIPER_PALETTES)[number];
}

interface SnakesStaticLayerProps {
  side: number;
  totalCells: number;
  cells: number[];
  powerMap: Map<number, "boost" | "shield">;
  staticJumpShapes: { ladders: StaticLadderShape[]; snakes: StaticSnakeShape[] };
  boardTheme: ReturnType<typeof getBoardTheme>;
}

const SnakesStaticLayer = memo(function SnakesStaticLayer({
  side,
  totalCells,
  cells,
  powerMap,
  staticJumpShapes,
  boardTheme
}: SnakesStaticLayerProps) {
  return (
    <>
      {/* 3D Glossy Beveled Tile Grid (isolated from animation ticks) */}
      <div
        style={{
          gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${side}, minmax(0, 1fr))`
        }}
        className="grid h-full w-full gap-[2.5px] overflow-hidden rounded-[18px]"
      >
        {cells.map((sq) => {
          const pwr = powerMap.get(sq);
          const isFinish = sq === totalCells;
          const isStart = sq === 1;
          const alt = (sq + Math.floor((sq - 1) / side)) % 2 === 0;
          return (
            <div
              key={sq}
              style={{
                background: isFinish
                  ? "linear-gradient(145deg, #FFF2A6 0%, #FFD43B 42%, #DF7F00 100%)"
                  : isStart
                    ? "linear-gradient(155deg, #3BA4E6 0%, #0072B2 60%, #00436B 100%)"
                    : alt
                      ? boardTheme.snakeTileA
                      : boardTheme.snakeTileB,
                boxShadow: isFinish
                  ? "inset 0 2px 2px rgba(255,255,255,0.75), 0 0 10px rgba(255,212,59,0.45)"
                  : "inset 0 1px 1px rgba(255,255,255,0.22)"
              }}
              className="relative flex flex-col items-center justify-center rounded-[5px] border border-white/15"
            >
              {isFinish ? (
                <div className="flex flex-col items-center justify-center leading-none">
                  <Crown className="h-3.5 w-3.5 fill-[#4A2300] text-[#FFF8CC]" />
                  <span className="mt-0.5 text-[7px] font-black uppercase tracking-tight text-[#3A1900]">
                    Finish
                  </span>
                </div>
              ) : (
                <span
                  style={{
                    color: alt && !isStart ? boardTheme.snakeTileText : "#FFFFFF"
                  }}
                  className={`font-display font-black leading-none ${
                    side >= 11
                      ? "text-[8.5px]"
                      : side === 10
                        ? "text-[10.5px]"
                        : "text-[12.5px]"
                  }`}
                >
                  {sq}
                </span>
              )}
              {pwr && (
                <span
                  className={`absolute bottom-0 right-0.5 leading-none ${
                    side >= 10 ? "text-[8px]" : "text-[10px]"
                  }`}
                >
                  {pwr === "boost" ? "⚡" : "🛡"}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* 3D Glossy SVG Overlay for Ladders & Realistic 3D Scaled Vipers */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-[5px] h-[calc(100%-10px)] w-[calc(100%-10px)]"
      >
        <defs>
          <linearGradient id="ladGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFE873" />
            <stop offset="50%" stopColor="#FF9E24" />
            <stop offset="100%" stopColor="#C25E00" />
          </linearGradient>
          <linearGradient id="viperEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#34A876" />
            <stop offset="48%" stopColor="#1B5E42" />
            <stop offset="100%" stopColor="#082418" />
          </linearGradient>
          <linearGradient id="viperCrimson" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D62839" />
            <stop offset="50%" stopColor="#7A0B1E" />
            <stop offset="100%" stopColor="#2B0309" />
          </linearGradient>
          <linearGradient id="viperShadow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6D3BD6" />
            <stop offset="50%" stopColor="#2E1663" />
            <stop offset="100%" stopColor="#0E0721" />
          </linearGradient>
        </defs>

        {staticJumpShapes.ladders.map((lad, idx) => (
          <g key={`lad_${idx}`}>
            {Array.from({ length: lad.rungs }).map((_, rIdx) => {
              const frac = (rIdx + 1) / (lad.rungs + 1);
              const rx = lad.x1 + lad.dx * frac;
              const ry = lad.y1 + lad.dy * frac;
              return (
                <line
                  key={rIdx}
                  x1={rx - lad.nx}
                  y1={ry - lad.ny}
                  x2={rx + lad.nx}
                  y2={ry + lad.ny}
                  stroke="url(#ladGold)"
                  strokeWidth="1.05"
                  strokeLinecap="round"
                />
              );
            })}
            <line
              x1={lad.x1 + lad.nx}
              y1={lad.y1 + lad.ny}
              x2={lad.x2 + lad.nx}
              y2={lad.y2 + lad.ny}
              stroke="url(#ladGold)"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <line
              x1={lad.x1 - lad.nx}
              y1={lad.y1 - lad.ny}
              x2={lad.x2 - lad.nx}
              y2={lad.y2 - lad.ny}
              stroke="url(#ladGold)"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <line
              x1={lad.x1 + lad.nx}
              y1={lad.y1 + lad.ny}
              x2={lad.x2 + lad.nx}
              y2={lad.y2 + lad.ny}
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="0.35"
              strokeLinecap="round"
            />
            <line
              x1={lad.x1 - lad.nx}
              y1={lad.y1 - lad.ny}
              x2={lad.x2 - lad.nx}
              y2={lad.y2 - lad.ny}
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="0.35"
              strokeLinecap="round"
            />
          </g>
        ))}

        {staticJumpShapes.snakes.map((snk, idx) => (
          <g key={`snk_${idx}`}>
            <polygon
              points={snk.bodyPoints}
              fill={`url(#${snk.pal.bodyGradId})`}
              stroke="#080212"
              strokeWidth="0.45"
              strokeLinejoin="round"
            />

            {snk.diamonds.map((pts, dIdx) => (
              <polygon
                key={dIdx}
                points={pts}
                fill={snk.pal.diamond}
                opacity="0.58"
                stroke="#080212"
                strokeWidth="0.18"
              />
            ))}

            <path
              d={snk.ridgePath}
              fill="none"
              stroke="rgba(255,255,255,0.34)"
              strokeWidth="0.5"
              strokeLinecap="round"
            />

            <g transform={`translate(${snk.x1}, ${snk.y1}) rotate(${snk.headAngleDeg})`}>
              <path
                d="M 2.8 0 L 4.8 0 L 5.75 -0.7 M 4.8 0 L 5.75 0.7"
                fill="none"
                stroke="#FF2A4B"
                strokeWidth="0.45"
                strokeLinecap="round"
              />
              <polygon points="2.1,-0.95 3.35,-0.55 2.1,-0.32" fill="#FFFFFF" />
              <polygon points="2.1,0.95 3.35,0.55 2.1,0.32" fill="#FFFFFF" />
              <polygon
                points="-1.75,-1.55 0.25,-2.55 3.15,-0.92 3.45,0 3.15,0.92 0.25,2.55 -1.75,1.55"
                fill={snk.pal.headLight}
                stroke="#080212"
                strokeWidth="0.36"
                strokeLinejoin="round"
              />
              <ellipse
                cx="1.25"
                cy="-1.12"
                rx="0.62"
                ry="0.32"
                transform="rotate(-18 1.25 -1.12)"
                fill={snk.pal.eyeGlow}
                stroke="#080212"
                strokeWidth="0.16"
              />
              <ellipse
                cx="1.25"
                cy="1.12"
                rx="0.62"
                ry="0.32"
                transform="rotate(18 1.25 1.12)"
                fill={snk.pal.eyeGlow}
                stroke="#080212"
                strokeWidth="0.16"
              />
              <line x1="1.3" y1="-1.32" x2="1.3" y2="-0.92" stroke="#080212" strokeWidth="0.22" />
              <line x1="1.3" y1="0.92" x2="1.3" y2="1.32" stroke="#080212" strokeWidth="0.22" />
            </g>
          </g>
        ))}
      </svg>
    </>
  );
});

interface SnakesAnimOverride {
  position: number;
  x: number;
  y: number;
  bumped?: boolean;
  active?: boolean;
}

export function SnakesBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "violet-lounge",
  onChangeBoardTheme,
  turnDeadline = null,
  turnTimerSeconds = 0,
  unreadChat = false,
  onOpenChat,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: SnakesBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;
  const { visualTurnId, handoffPending } = useSmoothTurnHandoff({
    currentTurnId,
    rollSeq: state.rollSeq,
    moveSeq: state.lastMove?.seq ?? 0,
    hasNoStepMove: (state.lastMove?.steps.length ?? 0) === 0,
    isPlaying: state.phase === "playing"
  });

  const side = Math.round(Math.sqrt(state.config.boardSize));
  const totalCells = side * side;

  const [overrides, setOverrides] = useState<Record<string, SnakesAnimOverride>>({});
  const [isAnimating, setIsAnimating] = useState(false);
  const [animBanner, setAnimBanner] = useState<string | null>(null);
  const [boardShake, setBoardShake] = useState(false);
  const [rollSpotlightId, setRollSpotlightId] = useState<string | null>(null);

  const completedSeqRef = useRef<number>(state.lastMove?.seq ?? 0);
  const roundRef = useRef<number>(state.roundNumber);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const activeTimerBarRef = useRef<HTMLDivElement | null>(null);
  const tokenElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const tokenHopElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const flashElRef = useRef<HTMLDivElement | null>(null);
  const lastRollAtRef = useRef<number>(0);
  const optimisticSpotlightSeqRef = useRef<number>(state.rollSeq);
  const oppRollSeqRef = useRef<number>(state.rollSeq);
  const spotlightTimerRef = useRef<number | null>(null);

  const openSpotlight = useCallback((rollerId: string) => {
    lastRollAtRef.current = performance.now();
    setRollSpotlightId(rollerId);
    if (spotlightTimerRef.current !== null) {
      window.clearTimeout(spotlightTimerRef.current);
    }
    spotlightTimerRef.current = window.setTimeout(() => {
      spotlightTimerRef.current = null;
      setRollSpotlightId(null);
    }, DICE_ROLL_DURATION_MS + 300);
  }, []);

  useEffect(() => {
    return () => {
      if (spotlightTimerRef.current !== null) {
        window.clearTimeout(spotlightTimerRef.current);
      }
    };
  }, []);

  // Must run BEFORE the pawn-hop layout effect so lastRollAtRef is stamped for opponent/bot rolls
  useLayoutEffect(() => {
    if (state.rollSeq <= oppRollSeqRef.current) {
      oppRollSeqRef.current = state.rollSeq;
      return;
    }
    oppRollSeqRef.current = state.rollSeq;
    if (optimisticSpotlightSeqRef.current === state.rollSeq) {
      return;
    }
    const roller = state.lastMove?.playerId ?? visualTurnId;
    if (roller) {
      playSound("dice_roll");
      openSpotlight(roller);
    }
  }, [state.rollSeq, state.lastMove?.playerId, visualTurnId, openSpotlight]);
  const metaRef = useRef({
    players,
    viewerId,
    jumps: state.jumps,
    side,
    lastMove: state.lastMove
  });
  metaRef.current = {
    players,
    viewerId,
    jumps: state.jumps,
    side,
    lastMove: state.lastMove
  };

  // GPU scaleX timer countdown on active player card
  useEffect(() => {
    const bar = activeTimerBarRef.current;
    if (!bar) return;

    if (
      state.phase !== "playing" ||
      !turnDeadline ||
      !turnTimerSeconds ||
      turnTimerSeconds <= 0
    ) {
      bar.style.transform = "scaleX(1)";
      return;
    }

    const totalMs = turnTimerSeconds * 1000;
    let rafId = 0;

    const tick = () => {
      const rem = Math.max(0, turnDeadline - Date.now());
      const ratio = Math.min(1, rem / totalMs);
      if (activeTimerBarRef.current) {
        activeTimerBarRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      if (rem > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(rafId);
  }, [currentTurnId, turnDeadline, turnTimerSeconds, state.phase, state.rollSeq]);

  const lastMoveSeq = state.lastMove?.seq ?? 0;

  useLayoutEffect(() => {
    const move = metaRef.current.lastMove;
    if (roundRef.current !== state.roundNumber || !move) {
      roundRef.current = state.roundNumber;
      completedSeqRef.current = move?.seq ?? 0;
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (flashElRef.current) flashElRef.current.style.opacity = "0";
      setOverrides({});
      setIsAnimating(false);
      setAnimBanner(null);
      setBoardShake(false);
      return;
    }

    if (move.seq <= completedSeqRef.current || move.steps.length === 0) return;

    let finished = false;
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const curSide = metaRef.current.side;
    const moverPlayer = metaRef.current.players.find((p) => p.id === move.playerId);
    const moverName =
      move.playerId === metaRef.current.viewerId ? "You" : moverPlayer?.name ?? "Player";

    const [startX, startY] =
      move.from >= 1
        ? squareToPct(move.from, curSide)
        : (() => {
            const [sx, sy] = squareToPct(1, curSide);
            return [sx, Math.min(98, sy + 4)] as [number, number];
          })();

    const initial: Record<string, SnakesAnimOverride> = {
      [move.playerId]: {
        position: Math.max(1, move.from),
        x: startX,
        y: startY,
        active: true
      }
    };

    for (const bumped of move.bumpedPlayers) {
      const [bx, by] = squareToPct(bumped.from, curSide);
      initial[bumped.playerId] = {
        position: bumped.from,
        x: bx,
        y: by
      };
    }

    setOverrides(initial);
    setIsAnimating(true);
    setAnimBanner(`${moverName} rolling...`);

    const sched = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    // Build single continuous rAF timeline (hops + boost + jump glide) — zero per-step React re-renders
    type TimelineSeg =
      | {
          kind: "hop";
          startMs: number;
          endMs: number;
          x0: number;
          y0: number;
          x1: number;
          y1: number;
          targetSq: number;
          onEnter?: () => void;
        }
      | {
          kind: "pause";
          startMs: number;
          endMs: number;
          x: number;
          y: number;
          onEnter?: () => void;
        }
      | {
          kind: "glide";
          startMs: number;
          endMs: number;
          jumpKind: "ladder" | "snake";
          snakeIdx: number;
          x0: number;
          y0: number;
          x1: number;
          y1: number;
          onEnter?: () => void;
        };

    const segments: TimelineSeg[] = [];
    let tCursor = 0;
    let prevX = startX;
    let prevY = startY;

    const HOP_MS = 210;
    move.steps.forEach((sq) => {
      const [nx, ny] = squareToPct(sq, curSide);
      segments.push({
        kind: "hop",
        startMs: tCursor,
        endMs: tCursor + HOP_MS,
        x0: prevX,
        y0: prevY,
        x1: nx,
        y1: ny,
        targetSq: sq
      });
      prevX = nx;
      prevY = ny;
      tCursor += HOP_MS;
    });

    if (move.boost) {
      const boost = move.boost;
      segments.push({
        kind: "pause",
        startMs: tCursor,
        endMs: tCursor + 150,
        x: prevX,
        y: prevY,
        onEnter: () => {
          playSound("turn");
          setAnimBanner(`Power Boost! ${boost.from} -> ${boost.to}`);
        }
      });
      tCursor += 150;

      for (let sq = boost.from + 1; sq <= boost.to; sq++) {
        const [nx, ny] = squareToPct(sq, curSide);
        segments.push({
          kind: "hop",
          startMs: tCursor,
          endMs: tCursor + 185,
          x0: prevX,
          y0: prevY,
          x1: nx,
          y1: ny,
          targetSq: sq
        });
        prevX = nx;
        prevY = ny;
        tCursor += 185;
      }
    }

    if (move.jump) {
      const jump = move.jump;
      const [jx1, jy1] = squareToPct(jump.from, curSide);
      const [jx2, jy2] = squareToPct(jump.to, curSide);
      const snakesList = metaRef.current.jumps.filter((j) => j.kind === "snake");
      const snakeIdx = Math.max(
        0,
        snakesList.findIndex((s) => s.from === jump.from && s.to === jump.to)
      );
      const glideDuration = jump.kind === "ladder" ? 780 : 920;

      segments.push({
        kind: "pause",
        startMs: tCursor,
        endMs: tCursor + 200,
        x: jx1,
        y: jy1,
        onEnter: () => {
          playSound(jump.kind === "ladder" ? "win" : "error");
          if (jump.kind === "snake") {
            triggerHaptic(24);
            setBoardShake(true);
            sched(() => setBoardShake(false), 130);
          }
          setAnimBanner(
            jump.kind === "ladder"
              ? `Ladder! ${jump.from} -> ${jump.to}`
              : `Snake bite! ${jump.from} -> ${jump.to}`
          );
        }
      });
      tCursor += 200;

      segments.push({
        kind: "glide",
        startMs: tCursor,
        endMs: tCursor + glideDuration,
        jumpKind: jump.kind,
        snakeIdx,
        x0: jx1,
        y0: jy1,
        x1: jx2,
        y1: jy2
      });
      tCursor += glideDuration;
    }

    const totalWalkMs = tCursor;
    const finishAnimation = () => {
      if (flashElRef.current) flashElRef.current.style.opacity = "0";
      const hopInner = tokenHopElsRef.current.get(move.playerId);
      if (hopInner) hopInner.style.transform = "translate3d(-50%, -52%, 0)";

      if (move.bumpedPlayers.length > 0) {
        playSound("error");
        triggerHaptic(22);
        setAnimBanner("Bumped opponent back!");
        setBoardShake(true);
        sched(() => setBoardShake(false), 130);
        setOverrides((prev) => {
          const next = { ...prev };
          for (const b of move.bumpedPlayers) {
            const [tx, ty] = squareToPct(b.to, curSide);
            next[b.playerId] = {
              position: b.to,
              x: tx,
              y: ty,
              bumped: true
            };
          }
          return next;
        });
        sched(() => {
          finished = true;
          completedSeqRef.current = move.seq;
          setOverrides({});
          setIsAnimating(false);
          setAnimBanner(null);
        }, 380);
      } else {
        sched(() => {
          finished = true;
          completedSeqRef.current = move.seq;
          setOverrides({});
          setIsAnimating(false);
          setAnimBanner(null);
        }, 60);
      }
    };

    const rollWaitMs = Math.max(
      0,
      DICE_ROLL_DURATION_MS + 250 - (performance.now() - lastRollAtRef.current)
    );

    sched(() => {
      setAnimBanner(`${moverName} rolled ${move.dice}`);
    }, rollWaitMs);

    // Start single smooth 60/120fps rAF loop after 1.65s 3D dice settle
    let walkCompleted = false;
    const runFinish = () => {
      if (walkCompleted) return;
      walkCompleted = true;
      finishAnimation();
    };

    sched(() => {
      let startedAt: number | null = null;
      let lastSegIdx = -1;

      const stepFrame = (now: number) => {
        if (walkCompleted) return;
        if (startedAt === null) startedAt = now;
        const elapsed = Math.max(0, now - startedAt);
        const clamped = Math.min(elapsed, totalWalkMs);

        let segIdx = segments.length - 1;
        for (let i = 0; i < segments.length; i++) {
          if (clamped <= segments[i]!.endMs) {
            segIdx = i;
            break;
          }
        }
        const seg = segments[segIdx]!;

        if (segIdx !== lastSegIdx) {
          lastSegIdx = segIdx;
          seg.onEnter?.();
          if (seg.kind === "hop") {
            playSound("wood_tap");
            if (move.playerId === metaRef.current.viewerId) {
              triggerHaptic(6);
            }
            const flashEl = flashElRef.current;
            if (flashEl) {
              const half = 50 / curSide;
              flashEl.style.transform = `translate3d(${((seg.x1 - half) / 100) * curSide * 100}%, ${((seg.y1 - half) / 100) * curSide * 100}%, 0)`;
              flashEl.style.opacity = "0.42";
            }
          }
        }

        const segLen = Math.max(1, seg.endMs - seg.startMs);
        const rawT = Math.min(1, Math.max(0, (clamped - seg.startMs) / segLen));

        const el = tokenElsRef.current.get(move.playerId);
        const hopInner = tokenHopElsRef.current.get(move.playerId);

        if (seg.kind === "hop") {
          const eased = easeInOutQuad(rawT);
          const gx = seg.x0 + (seg.x1 - seg.x0) * eased;
          const gy = seg.y0 + (seg.y1 - seg.y0) * eased;
          const hopArc = Math.sin(Math.PI * rawT);
          const squash = rawT > 0.86 ? Math.sin(((rawT - 0.86) / 0.14) * Math.PI) : 0;
          const sx = 1 + hopArc * 0.13 + squash * 0.08;
          const sy = 1 + hopArc * 0.18 - squash * 0.08;
          if (el) el.style.transform = `translate3d(${gx}%, ${gy}%, 0)`;
          if (hopInner) {
            hopInner.style.transform = `translate3d(-50%, calc(-52% - ${(hopArc * 13).toFixed(1)}px), 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          }
          if (flashElRef.current) {
            flashElRef.current.style.opacity = String(Math.max(0, 0.42 * (1 - rawT)));
          }
        } else if (seg.kind === "pause") {
          if (el) el.style.transform = `translate3d(${seg.x}%, ${seg.y}%, 0)`;
          if (hopInner) hopInner.style.transform = "translate3d(-50%, -52%, 0)";
          if (flashElRef.current) flashElRef.current.style.opacity = "0";
        } else {
          const eased = easeInOutCubic(rawT);
          const [gx, gy] =
            seg.jumpKind === "ladder"
              ? [seg.x0 + (seg.x1 - seg.x0) * eased, seg.y0 + (seg.y1 - seg.y0) * eased]
              : sampleSnakeCurve(seg.x0, seg.y0, seg.x1, seg.y1, seg.snakeIdx, eased);
          const climbPulse =
            seg.jumpKind === "ladder" ? Math.abs(Math.sin(rawT * Math.PI * 3)) * 0.06 : 0;
          if (el) el.style.transform = `translate3d(${gx}%, ${gy}%, 0)`;
          if (hopInner) {
            hopInner.style.transform = `translate3d(-50%, -52%, 0) scale(${(1.06 + climbPulse).toFixed(3)})`;
          }
          if (flashElRef.current) flashElRef.current.style.opacity = "0";
        }

        if (elapsed < totalWalkMs) {
          rafRef.current = window.requestAnimationFrame(stepFrame);
        } else {
          rafRef.current = null;
          runFinish();
        }
      };

      rafRef.current = window.requestAnimationFrame(stepFrame);
    }, rollWaitMs + 25);

    // Watchdog: guarantee animation unlocks even if rAF pauses on mobile OS
    sched(() => {
      if (walkCompleted) return;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      runFinish();
    }, rollWaitMs + totalWalkMs + 600);

    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (!finished && metaRef.current.lastMove && metaRef.current.lastMove.seq !== move.seq) {
        completedSeqRef.current = move.seq;
      }
    };
  }, [lastMoveSeq, state.roundNumber]);

  // Memoize static 100-tile grid & vector ladders/vipers so hopping triggers ZERO board re-renders
  const { cells, powerMap } = useMemo(() => {
    const builtCells: number[] = [];
    for (let rowFromTop = 0; rowFromTop < side; rowFromTop++) {
      const rowFromBottom = side - 1 - rowFromTop;
      for (let col = 0; col < side; col++) {
        const offset = rowFromBottom % 2 === 0 ? col : side - 1 - col;
        builtCells.push(rowFromBottom * side + offset + 1);
      }
    }
    return {
      cells: builtCells,
      powerMap: new Map(state.powerTiles.map((pt) => [pt.square, pt.kind]))
    };
  }, [side, state.powerTiles]);

  const displayPlayers = state.playerOrder.map((pid) => {
    const sp = state.players[pid]!;
    const ov = overrides[pid];
    return {
      sp,
      ov,
      visualPosition: ov ? ov.position : sp.position,
      showOnBoard: Boolean(ov) || sp.position >= 1
    };
  });

  const onBoardPlayers = displayPlayers.filter((d) => d.showOnBoard);

  const activeDisplayTurnId =
    isAnimating && state.lastMove ? state.lastMove.playerId : visualTurnId;

  const handleRoll = useCallback(() => {
    optimisticSpotlightSeqRef.current = state.rollSeq + 1;
    playSound("dice_roll");
    triggerHaptic(14);
    openSpotlight(viewerId);
    sendGameAction({ type: "roll_dice" });
  }, [sendGameAction, state.rollSeq, openSpotlight, viewerId]);

  const activePlayerObj = activeDisplayTurnId
    ? state.players[activeDisplayTurnId]
    : undefined;
  const activePlayerName =
    activeDisplayTurnId === viewerId
      ? "Your"
      : players.find((p) => p.id === activeDisplayTurnId)?.name ?? "Opponent";
  const activeGotiColor = activePlayerObj
    ? getGotiStyle(activePlayerObj.slotIndex).fill
    : "#FFD43B";

  const snakesDice = useDiceLifecycle({
    value: state.diceValue,
    rollSeq: state.rollSeq,
    turnKey: activeDisplayTurnId,
    canRoll: isMyTurn && !handoffPending,
    isBusy: isAnimating || handoffPending,
    onRoll: handleRoll
  });

  const staticJumpShapes = useMemo(() => {
    const ladders = state.jumps
      .filter((j) => j.kind === "ladder")
      .map((j) => {
        const [x1, y1] = squareToPct(j.from, side);
        const [x2, y2] = squareToPct(j.to, side);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = (-dy / len) * 1.55;
        const ny = (dx / len) * 1.55;
        const rungs = Math.max(3, Math.floor(len / 4.8));
        return { x1, y1, x2, y2, dx, dy, nx, ny, rungs };
      });
    const snakes = state.jumps
      .filter((j) => j.kind === "snake")
      .map((j, idx) => {
        const [x1, y1] = squareToPct(j.from, side);
        const [x2, y2] = squareToPct(j.to, side);
        return {
          x1,
          y1,
          ...buildViperGeometry(x1, y1, x2, y2, idx),
          pal: VIPER_PALETTES[idx % VIPER_PALETTES.length]!
        };
      });
    return { ladders, snakes };
  }, [state.jumps, side]);

  const winnerId = state.roundWinnerId ?? state.matchWinnerId;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Center Big 3D Glassy Snakes & Ladders Board */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-1.5 pb-1 pt-1">
        <div
          style={{
            width: "min(96vw, 540px, 51dvh)",
            height: "min(104vw, 560px, 52dvh)",
            backgroundColor: boardTheme.boardFrameBg,
            borderColor: boardTheme.boardFrameBorder,
            boxShadow: boardTheme.boardFrameGlow
          }}
          className={`gm-board-contain relative shrink-0 overflow-hidden rounded-[24px] border-2 p-[5px] transition-[background-color,border-color] duration-300 ${
            boardShake ? "gm-board-shake" : ""
          }`}
        >
          {animBanner && (
            <div className="pointer-events-none absolute left-1/2 top-2.5 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#FFD43B]/70 bg-[#170B2B]/92 px-3.5 py-1 text-[11px] font-extrabold text-[#FFD43B] shadow-lg">
              {animBanner}
            </div>
          )}

          {/* Center Dice Roll Spotlight — makes every player's 1.65s roll visible */}
          {rollSpotlightId &&
            state.players[rollSpotlightId] &&
            state.phase === "playing" && (
              <div className="pointer-events-none absolute left-1/2 top-1/2 z-[45] flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-2xl border-2 border-[#FFD43B] bg-[#170B2B]/96 px-4 py-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.85)]">
                <img
                  src={resolvePlayerAvatarUrl(rollSpotlightId, viewerId, viewerAvatarUrl)}
                  alt=""
                  style={{
                    borderColor: getGotiStyle(state.players[rollSpotlightId]!.slotIndex).fill
                  }}
                  className="h-9 w-9 rounded-full border-2 object-cover"
                />
                <div className="min-w-0">
                  <p className="max-w-[100px] truncate text-xs font-extrabold text-white">
                    {rollSpotlightId === viewerId
                      ? "You"
                      : players.find((p) => p.id === rollSpotlightId)?.name ?? "Player"}
                  </p>
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#FFD43B]">
                    {snakesDice.isRolling
                      ? "Rolling..."
                      : `Rolled ${snakesDice.displayFace}!`}
                  </p>
                </div>
                <MiniDie3D
                  value={snakesDice.displayFace}
                  size="lg"
                  playerColor={getGotiStyle(state.players[rollSpotlightId]!.slotIndex).fill}
                  lifecycle={snakesDice.lifecycle}
                  spinCount={snakesDice.spinCount}
                  glow
                />
              </div>
            )}

          <SnakesStaticLayer
            side={side}
            totalCells={totalCells}
            cells={cells}
            powerMap={powerMap}
            staticJumpShapes={staticJumpShapes}
            boardTheme={boardTheme}
          />

          {/* Single GPU-Composited Step Flash Overlay (zero state updates per hop) */}
          <div className="pointer-events-none absolute inset-[5px] overflow-hidden rounded-[18px]">
            <div
              ref={flashElRef}
              style={{
                width: `${100 / side}%`,
                height: `${100 / side}%`,
                opacity: 0,
                willChange: "transform, opacity"
              }}
              className="rounded-[5px] bg-white"
            />
          </div>

          {/* GPU-Composited Goti Tokens on Board (translate3d only) */}
          {onBoardPlayers.map(({ sp, ov, visualPosition }) => {
            const [baseX, baseY] = ov
              ? [ov.x, ov.y]
              : squareToPct(sp.position, side);

            const sameSquare = ov?.active
              ? []
              : onBoardPlayers.filter(
                  (o) => !o.ov?.active && o.visualPosition === visualPosition
                );
            const idx = sameSquare.findIndex((o) => o.sp.playerId === sp.playerId);
            const dx = sameSquare.length > 1 && idx >= 0 ? ((idx % 2) - 0.5) * 3.1 : 0;
            const dy =
              sameSquare.length > 1 && idx >= 0 ? (Math.floor(idx / 2) - 0.5) * 3.1 : 0;

            const isBumped = Boolean(ov?.bumped);
            const isActiveAnim = Boolean(ov?.active);

            return (
              <div
                key={sp.playerId}
                ref={(el) => {
                  if (el) tokenElsRef.current.set(sp.playerId, el);
                  else tokenElsRef.current.delete(sp.playerId);
                }}
                style={{
                  transform: `translate3d(${baseX + dx}%, ${baseY + dy}%, 0)`,
                  zIndex: isActiveAnim ? 35 : isBumped ? 25 : 20,
                  transition: isActiveAnim
                    ? "none"
                    : isBumped
                      ? "transform 340ms ease-out"
                      : "transform 160ms ease-out",
                  willChange: "transform"
                }}
                className="pointer-events-none absolute inset-0"
              >
                <div
                  ref={(el) => {
                    if (el) tokenHopElsRef.current.set(sp.playerId, el);
                    else tokenHopElsRef.current.delete(sp.playerId);
                  }}
                  style={{ transform: "translate3d(-50%, -52%, 0)" }}
                  className="pointer-events-auto absolute left-0 top-0"
                >
                  <GotiToken
                    slotIndex={sp.slotIndex}
                    size={side >= 11 ? "xs" : "sm"}
                    activeGlow={
                      isActiveAnim || (state.phase === "playing" && currentTurnId === sp.playerId)
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Glassy Player Cards Dock (with GPU scaleX turn timer) */}
      <div className="relative z-20 mx-auto w-full max-w-[560px] px-2 pt-0.5">
        <div
          style={{
            gridTemplateColumns: `repeat(${state.playerOrder.length}, minmax(0, 1fr))`
          }}
          className="grid gap-1.5 rounded-[20px] border border-[#BD83FF]/30 bg-[#200B3D]/94 p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          {[
            ...state.playerOrder.filter((id) => id !== viewerId),
            ...(state.playerOrder.includes(viewerId) ? [viewerId] : [])
          ].map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const sp = state.players[pid]!;
            const goti = getGotiStyle(sp.slotIndex);
            const isTurn = state.phase === "playing" && activeDisplayTurnId === pid;
            const isWinner = winnerId === pid;
            const isOffline = Boolean(pl && !pl.connected && !pl.isBot);
            const displaySq = overrides[pid]?.position ?? sp.position;
            const displayName = pid === viewerId ? "You" : pl?.name ?? pid;
            const isSpeaking = voiceSpeakingIds.includes(pid);
            const voiceState = resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds);

            return (
              <div
                key={pid}
                style={{
                  borderColor: isTurn ? goti.fill : `${goti.fill}55`,
                  boxShadow: isTurn
                    ? `0 0 16px ${goti.fill}55, inset 0 1px 1px rgba(255,255,255,0.22)`
                    : "inset 0 1px 1px rgba(255,255,255,0.1)"
                }}
                className={`relative flex flex-col items-center rounded-[14px] border-[1.5px] bg-[#29104E]/80 px-1 py-1.5 text-center transition-[opacity,transform,box-shadow] duration-500 ease-out ${
                  isTurn
                    ? "scale-[1.03] opacity-100"
                    : isOffline
                      ? "opacity-35 grayscale"
                      : "opacity-55"
                }`}
              >
                <div className="relative">
                  <img
                    src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
                    alt={displayName}
                    style={{ borderColor: isSpeaking ? "#19E58B" : goti.fill }}
                    className={`h-9 w-9 rounded-full border-2 object-cover shadow transition-shadow ${
                      isSpeaking
                        ? "ring-2 ring-[#19E58B] shadow-[0_0_12px_rgba(25,229,139,0.85)]"
                        : isWinner || isTurn
                          ? "ring-2 ring-[#FFD43B]/80"
                          : ""
                    }`}
                  />
                  {voiceState && (
                    <span
                      className={`absolute -left-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#170B2B] ${
                        voiceState === "muted"
                          ? "bg-[#FF304D] text-white"
                          : isSpeaking
                            ? "animate-pulse bg-[#19E58B] text-[#052918]"
                            : "bg-[#19E58B]/85 text-[#052918]"
                      }`}
                    >
                      {voiceState === "muted" ? (
                        <MicOff className="h-2.5 w-2.5" />
                      ) : (
                        <Mic className="h-2.5 w-2.5" />
                      )}
                    </span>
                  )}
                  {sp.hasShield && (
                    <span className="absolute -bottom-1 -right-1 rounded-full bg-[#170B2B] px-1 text-[9px]">
                      🛡
                    </span>
                  )}
                </div>
                <p className="mt-1 w-full truncate text-[10px] font-extrabold leading-tight text-white">
                  {displayName}
                </p>
                <div className="relative mt-0.5 grid h-[16px] w-full max-w-[74px] place-items-center overflow-hidden rounded-full bg-black/45 ring-1 ring-white/15">
                  {isTurn ? (
                    <div
                      ref={activeTimerBarRef}
                      style={{
                        backgroundColor: goti.fill,
                        transformOrigin: "left center",
                        willChange: "transform"
                      }}
                      className="absolute inset-0"
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: goti.fill, opacity: 0.78 }}
                      className="absolute inset-0"
                    />
                  )}
                  <span
                    style={{ color: goti.textOnFill }}
                    className="relative z-10 inline-flex items-center gap-0.5 px-1 text-[8.5px] font-black leading-none"
                  >
                    <span>{goti.symbol}</span>
                    <span>{displaySq === 0 ? "Gate" : `Tile ${displaySq}`}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Hero Action Row: Roll Dice CTA + Sound Emotes & Theme Dock */}
      <div className="relative z-20 flex flex-col items-center gap-1.5 bg-gradient-to-t from-[#120624] via-[#120624]/88 to-transparent px-2.5 pb-2 pt-1">
        {(animBanner || state.lastEvent) && (
          <p className="rounded-full bg-[#34145B]/85 px-3 py-0.5 text-center text-[10.5px] font-bold text-[#D8C9EA]">
            {animBanner ?? state.lastEvent}
          </p>
        )}

        <Dice3D
          value={state.diceValue}
          rollSeq={state.rollSeq}
          turnKey={activeDisplayTurnId}
          canRoll={isMyTurn && !handoffPending}
          isBusy={isAnimating || handoffPending}
          playerColor={activeGotiColor}
          controlled={snakesDice}
          statusSubtext={
            activeDisplayTurnId === viewerId
              ? isAnimating
                ? "Moving goti..."
                : undefined
              : `${activePlayerName} ${snakesDice.isRolling ? "rolling..." : isAnimating ? `rolled ${state.diceValue ?? ""}` : "rolling..."}`
          }
          onRoll={handleRoll}
        />
      </div>

      <GameResultModal
        open={!isAnimating && (state.phase === "round_over" || state.phase === "match_over")}
        title={state.phase === "match_over" ? "Summit Champion!" : "Round Complete!"}
        winnerName={winnerPlayer?.name ?? "Winner"}
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl)
            : null
        }
        subtitle={state.lastEvent ?? `Reached ${state.config.boardSize}!`}
        primaryActionLabel={state.phase === "round_over" ? "Next Round" : undefined}
        onPrimaryAction={
          state.phase === "round_over"
            ? () => sendGameAction({ type: "next_round" })
            : undefined
        }
        isHost={meHost}
        onRematch={
          state.phase === "match_over" ? () => send({ type: "rematch" }) : undefined
        }
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
