import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Crown, Mic, MicOff } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { getGotiStyle } from "@shared/games/gotiPalette";
import type { SnakesPublicState } from "@shared/games/snakes/types";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { useSmoothTurnHandoff } from "../hooks/useSmoothTurnHandoff";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { SoundEmoteDock } from "../components/gameplay/shared/SoundEmoteDock";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { Dice3D } from "../components/gameplay/shared/Dice3D";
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
  voiceSpeakingIds?: string[];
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

interface SnakesAnimOverride {
  position: number;
  x: number;
  y: number;
  hopping?: boolean;
  gliding?: boolean;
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
  voiceSpeakingIds = [],
  sendGameAction,
  send
}: SnakesBoardProps) {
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
  const [flashingSquares, setFlashingSquares] = useState<Set<number>>(() => new Set());
  const [boardShake, setBoardShake] = useState(false);

  const completedSeqRef = useRef<number>(state.lastMove?.seq ?? 0);
  const roundRef = useRef<number>(state.roundNumber);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const activeTimerBarRef = useRef<HTMLDivElement | null>(null);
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
      setOverrides({});
      setIsAnimating(false);
      setAnimBanner(null);
      setFlashingSquares(new Set());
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
        hopping: false,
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

    const flashSquare = (sq: number) => {
      setFlashingSquares((prev) => new Set(prev).add(sq));
      sched(() => {
        setFlashingSquares((prev) => {
          const next = new Set(prev);
          next.delete(sq);
          return next;
        });
      }, 200);
    };

    const STEP_MS = 215;
    let cursor = 1000; // Wait for the 940ms 3D cube dice tumble to settle before stepping
    sched(() => {
      setAnimBanner(`${moverName} rolled ${move.dice}`);
    }, 950);

    // Phase 1: Walk dice steps square-by-square
    move.steps.forEach((sq) => {
      const at = cursor;
      sched(() => {
        playSound("tile");
        flashSquare(sq);
        const [tx, ty] = squareToPct(sq, curSide);
        setOverrides((prev) => ({
          ...prev,
          [move.playerId]: {
            position: sq,
            x: tx,
            y: ty,
            hopping: true,
            active: true
          }
        }));
        sched(() => {
          setOverrides((prev) => {
            const cur = prev[move.playerId];
            if (!cur) return prev;
            return {
              ...prev,
              [move.playerId]: { ...cur, hopping: false }
            };
          });
        }, 115);
      }, at);
      cursor += STEP_MS;
    });

    // Phase 2: Power Boost (+3) steps if triggered
    if (move.boost) {
      const boost = move.boost;
      sched(() => {
        playSound("turn");
        setAnimBanner(`Power Boost! ${boost.from} -> ${boost.to}`);
      }, cursor + 50);
      cursor += 200;

      for (let sq = boost.from + 1; sq <= boost.to; sq++) {
        const at = cursor;
        const targetSq = sq;
        sched(() => {
          playSound("tile");
          flashSquare(targetSq);
          const [tx, ty] = squareToPct(targetSq, curSide);
          setOverrides((prev) => ({
            ...prev,
            [move.playerId]: {
              position: targetSq,
              x: tx,
              y: ty,
              hopping: true,
              active: true
            }
          }));
          sched(() => {
            setOverrides((prev) => {
              const cur = prev[move.playerId];
              if (!cur) return prev;
              return {
                ...prev,
                [move.playerId]: { ...cur, hopping: false }
              };
            });
          }, 110);
        }, at);
        cursor += 155;
      }
    }

    const triggerBumpAndFinish = (afterMs: number) => {
      if (move.bumpedPlayers.length > 0) {
        sched(() => {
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
        }, afterMs);

        sched(() => {
          finished = true;
          completedSeqRef.current = move.seq;
          setOverrides({});
          setIsAnimating(false);
          setAnimBanner(null);
        }, afterMs + 400);
      } else {
        sched(() => {
          finished = true;
          completedSeqRef.current = move.seq;
          setOverrides({});
          setIsAnimating(false);
          setAnimBanner(null);
        }, afterMs + 80);
      }
    };

    // Phase 3: Ladder climb or Bezier Snake slide
    if (move.jump) {
      const jump = move.jump;
      const pauseAt = cursor + 80;
      const glideStart = pauseAt + 240;
      const duration = jump.kind === "ladder" ? 700 : 820;
      const [jx1, jy1] = squareToPct(jump.from, curSide);
      const [jx2, jy2] = squareToPct(jump.to, curSide);
      const snakesList = metaRef.current.jumps.filter((j) => j.kind === "snake");
      const snakeIdx = Math.max(
        0,
        snakesList.findIndex((s) => s.from === jump.from && s.to === jump.to)
      );

      sched(() => {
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
      }, pauseAt);

      sched(() => {
        const startedAt = performance.now();
        const stepFrame = (now: number) => {
          const rawT = Math.min(1, (now - startedAt) / duration);
          const eased = easeInOutCubic(rawT);
          const [gx, gy] =
            jump.kind === "ladder"
              ? [jx1 + (jx2 - jx1) * eased, jy1 + (jy2 - jy1) * eased]
              : sampleSnakeCurve(jx1, jy1, jx2, jy2, snakeIdx, eased);

          setOverrides((prev) => ({
            ...prev,
            [move.playerId]: {
              position: rawT < 0.9 ? jump.from : jump.to,
              x: gx,
              y: gy,
              gliding: true,
              active: true
            }
          }));

          if (rawT < 1) {
            rafRef.current = window.requestAnimationFrame(stepFrame);
          } else {
            rafRef.current = null;
          }
        };
        rafRef.current = window.requestAnimationFrame(stepFrame);
      }, glideStart);

      triggerBumpAndFinish(glideStart + duration + 50);
    } else {
      triggerBumpAndFinish(cursor + 60);
    }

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

  // Build cells in top-to-bottom DOM grid order
  const cells: number[] = [];
  for (let rowFromTop = 0; rowFromTop < side; rowFromTop++) {
    const rowFromBottom = side - 1 - rowFromTop;
    for (let col = 0; col < side; col++) {
      const offset = rowFromBottom % 2 === 0 ? col : side - 1 - col;
      cells.push(rowFromBottom * side + offset + 1);
    }
  }

  const powerMap = new Map(state.powerTiles.map((pt) => [pt.square, pt.kind]));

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

  const handleRoll = useCallback(() => {
    playSound("tile");
    triggerHaptic(10);
    sendGameAction({ type: "roll_dice" });
  }, [sendGameAction]);

  const activePlayerObj = visualTurnId ? state.players[visualTurnId] : undefined;
  const activeGotiColor = activePlayerObj
    ? getGotiStyle(activePlayerObj.slotIndex).fill
    : "#FFD43B";

  const winnerId = state.roundWinnerId ?? state.matchWinnerId;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Center Big 3D Glassy Snakes & Ladders Board */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-1.5 pb-1 pt-1">
        <div
          style={{
            width: "min(96vw, 540px, 54dvh)",
            height: "min(104vw, 560px, 55dvh)",
            backgroundColor: boardTheme.boardFrameBg,
            borderColor: boardTheme.boardFrameBorder,
            boxShadow: boardTheme.boardFrameGlow
          }}
          className={`relative shrink-0 overflow-hidden rounded-[24px] border-2 p-[5px] backdrop-blur-md transition-[background-color,border-color] duration-300 ${
            boardShake ? "gm-board-shake" : ""
          }`}
        >
          {animBanner && (
            <div className="pointer-events-none absolute left-1/2 top-2.5 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#FFD43B]/70 bg-[#170B2B]/92 px-3.5 py-1 text-[11px] font-extrabold text-[#FFD43B] shadow-lg backdrop-blur-md">
              {animBanner}
            </div>
          )}

          {/* 3D Glossy Beveled Tile Grid */}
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
              const isFlashing = flashingSquares.has(sq);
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
                      ? "inset 0 2px 2px rgba(255,255,255,0.75), 0 0 14px rgba(255,212,59,0.55)"
                      : "inset 0 1.5px 1px rgba(255,255,255,0.26), inset 0 -2px 2px rgba(0,0,0,0.3), 0 1px 2px rgba(0,0,0,0.35)"
                  }}
                  className={`relative flex flex-col items-center justify-center rounded-[5px] border border-white/15 ${
                    isFlashing ? "gm-tile-flash" : ""
                  }`}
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
                      className={`font-display font-black leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)] ${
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
                      className={`absolute bottom-0 right-0.5 leading-none drop-shadow ${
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
              <filter id="snkDrop" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0.5" dy="1.1" stdDeviation="0.9" floodColor="#05010D" floodOpacity="0.82" />
              </filter>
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

            {/* 3D Wooden-Gold Ladders */}
            {state.jumps
              .filter((j) => j.kind === "ladder")
              .map((j, idx) => {
                const [x1, y1] = squareToPct(j.from, side);
                const [x2, y2] = squareToPct(j.to, side);
                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.max(1, Math.hypot(dx, dy));
                const nx = (-dy / len) * 1.55;
                const ny = (dx / len) * 1.55;
                const rungs = Math.max(3, Math.floor(len / 4.8));

                return (
                  <g key={`lad_${idx}`} filter="url(#snkDrop)">
                    {Array.from({ length: rungs }).map((_, rIdx) => {
                      const t = (rIdx + 1) / (rungs + 1);
                      const rx = x1 + dx * t;
                      const ry = y1 + dy * t;
                      return (
                        <line
                          key={rIdx}
                          x1={rx - nx}
                          y1={ry - ny}
                          x2={rx + nx}
                          y2={ry + ny}
                          stroke="#FFA726"
                          strokeWidth="1.05"
                          strokeLinecap="round"
                        />
                      );
                    })}
                    <line
                      x1={x1 - nx}
                      y1={y1 - ny}
                      x2={x2 - nx}
                      y2={y2 - ny}
                      stroke="url(#ladGold)"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                    <line
                      x1={x1 + nx}
                      y1={y1 + ny}
                      x2={x2 + nx}
                      y2={y2 + ny}
                      stroke="url(#ladGold)"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                    {/* Rail specular gleam */}
                    <line
                      x1={x1 - nx}
                      y1={y1 - ny}
                      x2={x2 - nx}
                      y2={y2 - ny}
                      stroke="rgba(255,255,255,0.55)"
                      strokeWidth="0.35"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

            {/* Menacing 3D Tapered Scaled Vipers */}
            {state.jumps
              .filter((j) => j.kind === "snake")
              .map((j, idx) => {
                const [x1, y1] = squareToPct(j.from, side);
                const [x2, y2] = squareToPct(j.to, side);
                const { bodyPoints, ridgePath, diamonds, headAngleDeg } =
                  buildViperGeometry(x1, y1, x2, y2, idx);
                const pal = VIPER_PALETTES[idx % VIPER_PALETTES.length]!;

                return (
                  <g key={`snk_${idx}`} filter="url(#snkDrop)">
                    {/* 3D Tapered Serpentine Body */}
                    <polygon
                      points={bodyPoints}
                      fill={`url(#${pal.bodyGradId})`}
                      stroke="#080212"
                      strokeWidth="0.34"
                      strokeLinejoin="round"
                    />

                    {/* Dorsal Diamond Viper Scales */}
                    {diamonds.map((pts, dIdx) => (
                      <polygon
                        key={dIdx}
                        points={pts}
                        fill={pal.diamond}
                        opacity="0.58"
                        stroke="#080212"
                        strokeWidth="0.18"
                      />
                    ))}

                    {/* Upper Cylindrical 3D Specular Sheen */}
                    <path
                      d={ridgePath}
                      fill="none"
                      stroke="rgba(255,255,255,0.34)"
                      strokeWidth="0.5"
                      strokeLinecap="round"
                    />

                    {/* Angular Menacing Viper Skull at j.from */}
                    <g transform={`translate(${x1}, ${y1}) rotate(${headAngleDeg})`}>
                      {/* Flicking Forked Crimson Tongue */}
                      <path
                        d="M 2.8 0 L 4.8 0 L 5.75 -0.7 M 4.8 0 L 5.75 0.7"
                        fill="none"
                        stroke="#FF2A4B"
                        strokeWidth="0.45"
                        strokeLinecap="round"
                      />
                      {/* Sharp White Fangs */}
                      <polygon points="2.1,-0.95 3.35,-0.55 2.1,-0.32" fill="#FFFFFF" />
                      <polygon points="2.1,0.95 3.35,0.55 2.1,0.32" fill="#FFFFFF" />
                      {/* Angular Arrowhead Viper Skull */}
                      <polygon
                        points="-1.75,-1.55 0.25,-2.55 3.15,-0.92 3.45,0 3.15,0.92 0.25,2.55 -1.75,1.55"
                        fill={pal.headLight}
                        stroke="#080212"
                        strokeWidth="0.36"
                        strokeLinejoin="round"
                      />
                      {/* Dark Skull Crest Plate */}
                      <polygon
                        points="-0.9,0 0.55,-0.95 1.75,0 0.55,0.95"
                        fill={pal.headDark}
                        opacity="0.88"
                      />
                      {/* Fierce Angled Slit Viper Eyes */}
                      <ellipse
                        cx="1.25"
                        cy="-1.12"
                        rx="0.62"
                        ry="0.32"
                        transform="rotate(-18 1.25 -1.12)"
                        fill={pal.eyeGlow}
                        stroke="#080212"
                        strokeWidth="0.16"
                      />
                      <ellipse
                        cx="1.25"
                        cy="1.12"
                        rx="0.62"
                        ry="0.32"
                        transform="rotate(18 1.25 1.12)"
                        fill={pal.eyeGlow}
                        stroke="#080212"
                        strokeWidth="0.16"
                      />
                      {/* Vertical Predator Slit Pupils */}
                      <line x1="1.3" y1="-1.32" x2="1.3" y2="-0.92" stroke="#080212" strokeWidth="0.22" />
                      <line x1="1.3" y1="0.92" x2="1.3" y2="1.32" stroke="#080212" strokeWidth="0.22" />
                    </g>
                  </g>
                );
              })}
          </svg>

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

            const isGliding = Boolean(ov?.gliding);
            const isHopping = Boolean(ov?.hopping);
            const isBumped = Boolean(ov?.bumped);
            const isActiveAnim = Boolean(ov?.active);

            return (
              <div
                key={sp.playerId}
                style={{
                  transform: `translate3d(${baseX + dx}%, ${baseY + dy}%, 0)`,
                  zIndex: isActiveAnim ? 35 : isBumped ? 25 : 20,
                  transition: isGliding
                    ? "none"
                    : `transform ${isBumped ? "380ms" : "155ms"} cubic-bezier(0.25, 0.8, 0.25, 1)`,
                  willChange: "transform"
                }}
                className="pointer-events-none absolute inset-0"
              >
                <div
                  style={{ transform: "translate(-50%, -52%)" }}
                  className="pointer-events-auto absolute left-0 top-0"
                >
                  <GotiToken
                    slotIndex={sp.slotIndex}
                    size={side >= 11 ? "xs" : "sm"}
                    hopping={isHopping}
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
          className="grid gap-1.5 rounded-[20px] border border-[#BD83FF]/30 bg-[#200B3D]/85 p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md"
        >
          {[
            ...state.playerOrder.filter((id) => id !== viewerId),
            ...(state.playerOrder.includes(viewerId) ? [viewerId] : [])
          ].map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const sp = state.players[pid]!;
            const goti = getGotiStyle(sp.slotIndex);
            const isTurn = state.phase === "playing" && visualTurnId === pid;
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
          canRoll={isMyTurn && !handoffPending}
          isBusy={isAnimating || handoffPending}
          playerColor={activeGotiColor}
          onRoll={handleRoll}
        />

        <SoundEmoteDock
          send={send}
          unreadChat={unreadChat}
          onOpenChat={onOpenChat}
          voice={voice}
          boardThemeId={boardThemeId}
          onChangeBoardTheme={onChangeBoardTheme}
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
