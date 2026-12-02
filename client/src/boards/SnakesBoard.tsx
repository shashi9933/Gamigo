import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Crown, MessageCircle } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { getGotiStyle } from "@shared/games/gotiPalette";
import type { SnakesPublicState } from "@shared/games/snakes/types";
import { playSound, triggerHaptic } from "../utils/sound";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { Dice3D } from "../components/gameplay/shared/Dice3D";
import { GotiToken } from "../components/gameplay/shared/GotiToken";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";

interface SnakesBoardProps {
  state: SnakesPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  turnDeadline?: number | null;
  turnTimerSeconds?: number;
  unreadChat?: boolean;
  onOpenChat?: () => void;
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

function getSnakeGeometry(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  snakeIdx: number
) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const curveOffset = snakeIdx % 2 === 0 ? 9 : -9;
  const c1x = (x1 + mx) / 2 + curveOffset;
  const c1y = (y1 + my) / 2;
  // SVG `T x2 y2` reflects C1 across midpoint M
  const c2x = 2 * mx - c1x;
  const c2y = 2 * my - c1y;
  return { mx, my, c1x, c1y, c2x, c2y };
}

function quadPoint(
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
  u: number
): [number, number] {
  const inv = 1 - u;
  return [
    inv * inv * ax + 2 * inv * u * cx + u * u * bx,
    inv * inv * ay + 2 * inv * u * cy + u * u * by
  ];
}

function sampleSnakeCurve(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  snakeIdx: number,
  t: number
): [number, number] {
  const { mx, my, c1x, c1y, c2x, c2y } = getSnakeGeometry(x1, y1, x2, y2, snakeIdx);
  if (t <= 0.5) {
    return quadPoint(x1, y1, c1x, c1y, mx, my, t * 2);
  }
  return quadPoint(mx, my, c2x, c2y, x2, y2, (t - 0.5) * 2);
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
  turnDeadline = null,
  turnTimerSeconds = 0,
  unreadChat = false,
  onOpenChat,
  sendGameAction,
  send
}: SnakesBoardProps) {
  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;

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
    setAnimBanner(`${moverName} rolled ${move.dice}`);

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

    const STEP_MS = 165;
    let cursor = 240; // Brief beat to appreciate dice settle before stepping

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

  const activePlayerObj = currentTurnId ? state.players[currentTurnId] : undefined;
  const activeGotiColor = activePlayerObj
    ? getGotiStyle(activePlayerObj.slotIndex).fill
    : "#FFD43B";

  const winnerId = state.roundWinnerId ?? state.matchWinnerId;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <img
        src="/assets/backgrounds/uno-lounge-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-26"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_22%,rgba(148,46,255,0.24),transparent_62%),linear-gradient(to_bottom,rgba(23,11,43,0.85),rgba(18,6,34,0.97))]"
      />

      {/* Center Big 3D Glassy Snakes & Ladders Board */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-1.5 pb-1 pt-1.5">
        <div
          style={{
            width: "min(96vw, 540px, 57dvh)",
            height: "min(106vw, 570px, 58dvh)",
            boxShadow:
              "0 20px 46px rgba(0,0,0,0.75), 0 0 30px rgba(148, 46, 255, 0.25), inset 0 1.5px 2px rgba(255,255,255,0.25)"
          }}
          className={`relative shrink-0 overflow-hidden rounded-[24px] border-2 border-[#BD83FF]/50 bg-[#16072C]/95 p-[5px] ${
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
                          ? "linear-gradient(160deg, #8B64CF 0%, #5F399C 55%, #3E1F72 100%)"
                          : "linear-gradient(160deg, #3A1A69 0%, #240E49 60%, #15062E 100%)",
                    boxShadow: isFinish
                      ? "inset 0 2px 2px rgba(255,255,255,0.75), 0 0 14px rgba(255,212,59,0.55)"
                      : "inset 0 1.5px 1px rgba(255,255,255,0.26), inset 0 -2px 2px rgba(0,0,0,0.35), 0 1px 2px rgba(0,0,0,0.45)"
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
                      className={`font-display font-black leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] ${
                        side >= 11
                          ? "text-[8.5px]"
                          : side === 10
                            ? "text-[10.5px]"
                            : "text-[12.5px]"
                      } text-white/95`}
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

          {/* 3D Glossy SVG Overlay for Ladders & Cartoon Snakes */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-[5px] h-[calc(100%-10px)] w-[calc(100%-10px)]"
          >
            <defs>
              <filter id="snkDrop" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0.4" dy="0.9" stdDeviation="0.8" floodColor="#090214" floodOpacity="0.65" />
              </filter>
              <linearGradient id="ladGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFE873" />
                <stop offset="50%" stopColor="#FF9E24" />
                <stop offset="100%" stopColor="#C25E00" />
              </linearGradient>
              <linearGradient id="snkEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#5CFFDE" />
                <stop offset="50%" stopColor="#00C497" />
                <stop offset="100%" stopColor="#006A52" />
              </linearGradient>
              <linearGradient id="snkCoral" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FF9678" />
                <stop offset="50%" stopColor="#FF3054" />
                <stop offset="100%" stopColor="#940B29" />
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

            {/* 3D Glossy Cartoon Snakes */}
            {state.jumps
              .filter((j) => j.kind === "snake")
              .map((j, idx) => {
                const [x1, y1] = squareToPct(j.from, side);
                const [x2, y2] = squareToPct(j.to, side);
                const { mx, my, c1x, c1y } = getSnakeGeometry(x1, y1, x2, y2, idx);
                const bodyGrad = idx % 2 === 0 ? "url(#snkEmerald)" : "url(#snkCoral)";
                const headFill = idx % 2 === 0 ? "#00D4A3" : "#FF4764";

                return (
                  <g key={`snk_${idx}`} filter="url(#snkDrop)">
                    <path
                      d={`M ${x1} ${y1} Q ${c1x} ${c1y} ${mx} ${my} T ${x2} ${y2}`}
                      fill="none"
                      stroke={bodyGrad}
                      strokeWidth="2.9"
                      strokeLinecap="round"
                    />
                    {/* Glossy spine specular highlight */}
                    <path
                      d={`M ${x1} ${y1} Q ${c1x} ${c1y} ${mx} ${my} T ${x2} ${y2}`}
                      fill="none"
                      stroke="rgba(255,255,255,0.42)"
                      strokeWidth="0.85"
                      strokeLinecap="round"
                    />
                    {/* Cartoon Snake Head at j.from */}
                    <circle
                      cx={x1}
                      cy={y1}
                      r="2.35"
                      fill={headFill}
                      stroke="rgba(255,255,255,0.75)"
                      strokeWidth="0.35"
                    />
                    <circle cx={x1 - 0.75} cy={y1 - 0.55} r="0.65" fill="#FFFFFF" />
                    <circle cx={x1 + 0.75} cy={y1 - 0.55} r="0.65" fill="#FFFFFF" />
                    <circle cx={x1 - 0.7} cy={y1 - 0.5} r="0.32" fill="#170B2B" />
                    <circle cx={x1 + 0.8} cy={y1 - 0.5} r="0.32" fill="#170B2B" />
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
          {state.playerOrder.map((pid) => {
            const pl = players.find((p) => p.id === pid);
            const sp = state.players[pid]!;
            const goti = getGotiStyle(sp.slotIndex);
            const isTurn = state.phase === "playing" && currentTurnId === pid;
            const isWinner = winnerId === pid;
            const isOffline = Boolean(pl && !pl.connected && !pl.isBot);
            const displaySq = overrides[pid]?.position ?? sp.position;
            const displayName = pid === viewerId ? "You" : pl?.name ?? pid;

            return (
              <div
                key={pid}
                style={{
                  borderColor: isTurn ? goti.fill : `${goti.fill}55`,
                  boxShadow: isTurn
                    ? `0 0 16px ${goti.fill}55, inset 0 1px 1px rgba(255,255,255,0.22)`
                    : "inset 0 1px 1px rgba(255,255,255,0.1)"
                }}
                className={`relative flex flex-col items-center rounded-[14px] border-[1.5px] bg-[#29104E]/80 px-1 py-1.5 text-center transition-[opacity,transform] duration-200 ${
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
                    style={{ borderColor: goti.fill }}
                    className={`h-9 w-9 rounded-full border-2 object-cover shadow ${
                      isWinner || isTurn ? "ring-2 ring-[#FFD43B]/80" : ""
                    }`}
                  />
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

      {/* Bottom Hero Action Row: Emoji + Roll Dice CTA + 3D Die + Emoji/Chat */}
      <div className="relative z-20 flex flex-col items-center gap-1 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-2.5 pb-2.5 pt-1">
        {(animBanner || state.lastEvent) && (
          <p className="rounded-full bg-[#34145B]/85 px-3 py-0.5 text-center text-[10.5px] font-bold text-[#D8C9EA]">
            {animBanner ?? state.lastEvent}
          </p>
        )}

        <div className="flex w-full max-w-[540px] items-center justify-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerHaptic(10);
              send({ type: "reaction", emoji: "😂" });
            }}
            className="flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-[#BD83FF]/35 bg-[#29104E]/90 text-base shadow active:scale-90"
            aria-label="Laugh reaction"
          >
            😂
          </button>

          <Dice3D
            value={state.diceValue}
            rollSeq={state.rollSeq}
            canRoll={isMyTurn}
            isBusy={isAnimating}
            playerColor={activeGotiColor}
            onRoll={handleRoll}
          />

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerHaptic(10);
              send({ type: "reaction", emoji: "🔥" });
            }}
            className="flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-[#BD83FF]/35 bg-[#29104E]/90 text-base shadow active:scale-90"
            aria-label="Fire reaction"
          >
            🔥
          </button>

          {onOpenChat && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerHaptic(10);
                onOpenChat();
              }}
              className="relative flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-[#BD83FF]/45 bg-[#3D1A6E] text-white shadow active:scale-90"
              aria-label="Open chat"
            >
              <MessageCircle className="h-4 w-4 text-[#BD83FF]" />
              {unreadChat && (
                <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-[#FF304D]" />
              )}
            </button>
          )}
        </div>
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
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
