import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Crown, Flame, Palette, Zap } from "lucide-react";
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

type CarromColorThemeId =
  | "royal-neon"
  | "cyber-slate"
  | "emerald-plasma"
  | "crimson-ruby"
  | "imperial-wood";

interface CarromBoardPalette {
  id: CarromColorThemeId;
  label: string;
  swatch: string;
  railTop: string;
  railMid: string;
  railBottom: string;
  railBorder: string;
  surfaceCenter: string;
  surfaceMid: string;
  surfaceEdge: string;
  lineColor: string;
  lineAccent: string;
  pocketNeon: string;
  aimRay: string;
  bankRay: string;
  frameShadow: string;
}

const CARROM_PALETTES: CarromBoardPalette[] = [
  {
    id: "royal-neon",
    label: "Royal Neon",
    swatch: "linear-gradient(135deg, #4C1D95, #22D3EE)",
    railTop: "#311E68",
    railMid: "#1C1042",
    railBottom: "#100726",
    railBorder: "rgba(34, 211, 238, 0.45)",
    surfaceCenter: "#3B2378",
    surfaceMid: "#261452",
    surfaceEdge: "#150A35",
    lineColor: "#F59E0B",
    lineAccent: "#FDE68A",
    pocketNeon: "#22D3EE",
    aimRay: "#22D3EE",
    bankRay: "#A855F7",
    frameShadow: "rgba(34, 211, 238, 0.22)"
  },
  {
    id: "cyber-slate",
    label: "Cyber Obsidian",
    swatch: "linear-gradient(135deg, #0F172A, #38BDF8)",
    railTop: "#1E293B",
    railMid: "#0F172A",
    railBottom: "#020617",
    railBorder: "rgba(56, 189, 248, 0.55)",
    surfaceCenter: "#1E293B",
    surfaceMid: "#0F172A",
    surfaceEdge: "#090E1A",
    lineColor: "#38BDF8",
    lineAccent: "#E0F2FE",
    pocketNeon: "#38BDF8",
    aimRay: "#7DD3FC",
    bankRay: "#FACC15",
    frameShadow: "rgba(56, 189, 248, 0.24)"
  },
  {
    id: "emerald-plasma",
    label: "Emerald Plasma",
    swatch: "linear-gradient(135deg, #065F46, #34D399)",
    railTop: "#065F46",
    railMid: "#064E3B",
    railBottom: "#022C22",
    railBorder: "rgba(52, 211, 153, 0.5)",
    surfaceCenter: "#0F513D",
    surfaceMid: "#083A2C",
    surfaceEdge: "#042219",
    lineColor: "#FBBF24",
    lineAccent: "#FEF08A",
    pocketNeon: "#34D399",
    aimRay: "#34D399",
    bankRay: "#FDE047",
    frameShadow: "rgba(52, 211, 153, 0.24)"
  },
  {
    id: "crimson-ruby",
    label: "Crimson Ruby",
    swatch: "linear-gradient(135deg, #7F1D1D, #FB7185)",
    railTop: "#500724",
    railMid: "#3B071B",
    railBottom: "#1C040E",
    railBorder: "rgba(251, 113, 133, 0.5)",
    surfaceCenter: "#5B132D",
    surfaceMid: "#3C0B1D",
    surfaceEdge: "#210510",
    lineColor: "#F59E0B",
    lineAccent: "#FDE68A",
    pocketNeon: "#FB7185",
    aimRay: "#FDE047",
    bankRay: "#38BDF8",
    frameShadow: "rgba(244, 63, 94, 0.24)"
  },
  {
    id: "imperial-wood",
    label: "Imperial Maple",
    swatch: "linear-gradient(135deg, #78350F, #FDE68A)",
    railTop: "#6D3314",
    railMid: "#4A200A",
    railBottom: "#2B1104",
    railBorder: "rgba(251, 191, 36, 0.48)",
    surfaceCenter: "#FEF3C7",
    surfaceMid: "#FDE68A",
    surfaceEdge: "#F5D08A",
    lineColor: "#991B1B",
    lineAccent: "#B45309",
    pocketNeon: "#F59E0B",
    aimRay: "#0284C7",
    bankRay: "#E11D48",
    frameShadow: "rgba(245, 158, 11, 0.24)"
  }
];

const POCKET_COORDS: [number, number][] = [
  [7.5, 7.5],
  [92.5, 7.5],
  [7.5, 92.5],
  [92.5, 92.5]
];

const BOARD_MIN = 5.5;
const BOARD_MAX = 94.5;
const STRIKER_R = 3.3;
const COIN_R = 2.6;
const STRIKER_HIT_R = STRIKER_R + COIN_R; // 5.9

function rayCircleDist(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  r: number
): number | null {
  const fx = cx - ox;
  const fy = cy - oy;
  const proj = fx * dx + fy * dy;
  if (proj <= 0.1) return null;
  const perpSq = fx * fx + fy * fy - proj * proj;
  const rSq = r * r;
  if (perpSq >= rSq) return null;
  const thc = Math.sqrt(rSq - perpSq);
  const t = proj - thc;
  return t > 0.1 ? t : null;
}

function rayWallDist(
  ox: number,
  oy: number,
  dx: number,
  dy: number
): { t: number; hitX: number; hitY: number; nx: number; ny: number } {
  const minW = BOARD_MIN + STRIKER_R;
  const maxW = BOARD_MAX - STRIKER_R;
  let bestT = 200;
  let nx = 0;
  let ny = 0;

  if (dx < -0.0001) {
    const t = (minW - ox) / dx;
    if (t > 0.1 && t < bestT) {
      bestT = t;
      nx = 1;
      ny = 0;
    }
  } else if (dx > 0.0001) {
    const t = (maxW - ox) / dx;
    if (t > 0.1 && t < bestT) {
      bestT = t;
      nx = -1;
      ny = 0;
    }
  }
  if (dy < -0.0001) {
    const t = (minW - oy) / dy;
    if (t > 0.1 && t < bestT) {
      bestT = t;
      nx = 0;
      ny = 1;
    }
  } else if (dy > 0.0001) {
    const t = (maxW - oy) / dy;
    if (t > 0.1 && t < bestT) {
      bestT = t;
      nx = 0;
      ny = -1;
    }
  }
  return { t: bestT, hitX: ox + dx * bestT, hitY: oy + dy * bestT, nx, ny };
}

function loadSavedCarromColor(): CarromColorThemeId {
  try {
    const v = window.localStorage.getItem("gamito.carromBoardColor") as CarromColorThemeId | null;
    if (v && CARROM_PALETTES.some((p) => p.id === v)) return v;
  } catch {
    // Ignore storage issues
  }
  return "royal-neon";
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
  const prevPhaseRef = useRef<CarromPublicState["phase"]>(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const amP1 = state.playerOrder[1] === viewerId;
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;

  const [boardColorId, setBoardColorId] = useState<CarromColorThemeId>(loadSavedCarromColor);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [visualStrikerX, setVisualStrikerX] = useState<number>(50);
  // Persistent aim state so the strike & reflection line ALWAYS stays visible on your turn
  const [aimAngleVisualDeg, setAimAngleVisualDeg] = useState<number>(-90);
  const [aimPower, setAimPower] = useState<number>(0.78);
  const [isDraggingAim, setIsDraggingAim] = useState<boolean>(false);
  const [dragSlingshotPos, setDragSlingshotPos] = useState<{ vx: number; vy: number } | null>(null);
  const [animFrame, setAnimFrame] = useState<CarromShotFrame | null>(null);
  const [pocketPulse, setPocketPulse] = useState<number>(0);

  const pal = useMemo(
    () => CARROM_PALETTES.find((p) => p.id === boardColorId) ?? CARROM_PALETTES[0]!,
    [boardColorId]
  );

  const selectBoardColor = (id: CarromColorThemeId) => {
    setBoardColorId(id);
    setShowColorPicker(false);
    playSound("select");
    try {
      window.localStorage.setItem("gamito.carromBoardColor", id);
    } catch {
      // Ignore storage issues
    }
  };

  // Smooth 60fps animation playback (16ms step) + impact / pocket audio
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
    let prevPocketedCount = 0;
    let timerId: number | null = null;

    const stepFrame = () => {
      if (idx >= shot.frames.length) {
        setAnimFrame(null);
        if (shot.pocketedIds.length > 0) {
          playSound("score");
          setPocketPulse((p) => p + 1);
          triggerHaptic([12, 20, 16]);
        }
        return;
      }
      const frame = shot.frames[idx]!;
      const curPocketed = frame.coins.filter((c) => c.pocketed).length;
      if (curPocketed > prevPocketedCount) {
        prevPocketedCount = curPocketed;
        playSound("score");
        setPocketPulse((p) => p + 1);
      } else if (idx > 0 && idx % 10 === 0 && idx < 45) {
        playSound("wood_tap");
      }
      setAnimFrame(frame);
      idx += 1;
      timerId = window.setTimeout(stepFrame, 16);
    };

    stepFrame();
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [state.lastShot]);

  // Guarded match_over sound transition
  useEffect(() => {
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      const won = state.winnerIds.includes(viewerId);
      const draw = state.winnerIds.length !== 1;
      playSound(won ? "win" : draw ? "draw" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerIds, viewerId]);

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

  // Check if positioned striker overlaps a resting coin on the baseline
  const strikerOverlap = useMemo(() => {
    if (!isMyTurn || animFrame) return false;
    return coinsToRender
      .filter((c) => !c.pocketed)
      .some((c) => {
        const [cx, cy] = toVisual(c.x, c.y);
        return Math.hypot(cx - visualStrikerX, cy - 84) < STRIKER_HIT_R - 0.15;
      });
  }, [isMyTurn, animFrame, coinsToRender, visualStrikerX, amP1]);

  // Geometric strike ray + cushion bank reflection + first target coin deflection preview
  const aimPreview = useMemo(() => {
    if (!isMyTurn || animFrame) return null;
    const rad = (aimAngleVisualDeg * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const ox = visualStrikerX;
    const oy = 84;

    const visualCoins = coinsToRender
      .filter((c) => !c.pocketed)
      .map((c) => {
        const [cx, cy] = toVisual(c.x, c.y);
        return { id: c.id, cx, cy };
      });

    const wallHit = rayWallDist(ox, oy, dx, dy);
    let bestCoinT: number | null = null;
    let bestCoin: { cx: number; cy: number } | null = null;
    for (const vc of visualCoins) {
      const t = rayCircleDist(ox, oy, dx, dy, vc.cx, vc.cy, STRIKER_HIT_R);
      if (t !== null && t < wallHit.t && (bestCoinT === null || t < bestCoinT)) {
        bestCoinT = t;
        bestCoin = vc;
      }
    }

    if (bestCoin !== null && bestCoinT !== null) {
      const gx = ox + dx * bestCoinT;
      const gy = oy + dy * bestCoinT;
      const cDx = bestCoin.cx - gx;
      const cDy = bestCoin.cy - gy;
      const cLen = Math.max(0.01, Math.hypot(cDx, cDy));
      const cRayLen = 10 + aimPower * 16;
      return {
        primaryEndX: gx,
        primaryEndY: gy,
        ghostX: gx,
        ghostY: gy,
        targetLine: {
          x1: bestCoin.cx,
          y1: bestCoin.cy,
          x2: bestCoin.cx + (cDx / cLen) * cRayLen,
          y2: bestCoin.cy + (cDy / cLen) * cRayLen
        },
        bankSegment: null
      };
    }

    // Hits cushion wall -> compute exact reflection / bank shot ray!
    const dot = dx * wallHit.nx + dy * wallHit.ny;
    const rdx = dx - 2 * dot * wallHit.nx;
    const rdy = dy - 2 * dot * wallHit.ny;
    const bankWall = rayWallDist(wallHit.hitX, wallHit.hitY, rdx, rdy);

    let bankCoinT: number | null = null;
    let bankCoin: { cx: number; cy: number } | null = null;
    for (const vc of visualCoins) {
      const t = rayCircleDist(wallHit.hitX, wallHit.hitY, rdx, rdy, vc.cx, vc.cy, STRIKER_HIT_R);
      if (t !== null && t < bankWall.t && (bankCoinT === null || t < bankCoinT)) {
        bankCoinT = t;
        bankCoin = vc;
      }
    }

    const bankLenCap = Math.min(bankCoinT ?? bankWall.t, 16 + aimPower * 34);
    const bankEndX = wallHit.hitX + rdx * bankLenCap;
    const bankEndY = wallHit.hitY + rdy * bankLenCap;

    return {
      primaryEndX: wallHit.hitX,
      primaryEndY: wallHit.hitY,
      ghostX: wallHit.hitX,
      ghostY: wallHit.hitY,
      targetLine: null,
      bankSegment: {
        x1: wallHit.hitX,
        y1: wallHit.hitY,
        x2: bankEndX,
        y2: bankEndY,
        bankGhost:
          bankCoin && bankCoinT !== null && bankCoinT <= bankLenCap
            ? { x: wallHit.hitX + rdx * bankCoinT, y: wallHit.hitY + rdy * bankCoinT }
            : null
      }
    };
  }, [isMyTurn, animFrame, aimAngleVisualDeg, aimPower, visualStrikerX, coinsToRender, amP1]);

  const fireShot = (overrideAngleVisualDeg?: number, overridePower?: number) => {
    if (!isMyTurn || animFrame) return;
    const useAngle = overrideAngleVisualDeg ?? aimAngleVisualDeg;
    const usePower = Math.min(1, Math.max(0.15, overridePower ?? aimPower));
    const boardStrikerX = amP1 ? 100 - visualStrikerX : visualStrikerX;
    // Flip board angle when P1 has rotated board 180deg
    const boardAngleDeg = amP1 ? useAngle + 180 : useAngle;
    triggerHaptic(16);
    sendGameAction({
      type: "shoot",
      strikerX: boardStrikerX,
      angleDeg: boardAngleDeg,
      power: usePower
    });
  };

  const clientToBoardSvg = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [50, 84];
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * 100;
    const vy = ((clientY - rect.top) / rect.height) * 100;
    return [vx, vy];
  };

  const updateAimFromPointer = (vx: number, vy: number) => {
    const dx = vx - visualStrikerX;
    const dy = vy - 84;
    // Slingshot pullback when dragging below striker (vy > 85.5), else point-aim toward cursor!
    const isSlingshot = dy > 1.5;
    const aimDx = isSlingshot ? -dx : dx;
    const aimDy = isSlingshot ? -dy : dy;
    const dist = Math.hypot(aimDx, aimDy);
    if (dist < 1.5) return;
    const deg = (Math.atan2(aimDy, aimDx) * 180) / Math.PI;
    setAimAngleVisualDeg(deg);
    if (isSlingshot) {
      setDragSlingshotPos({ vx, vy });
      setAimPower(Math.min(1, Math.max(0.18, dist / 24)));
    } else {
      setDragSlingshotPos(null);
    }
  };

  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);
  const winnerId = state.winnerIds.length === 1 ? state.winnerIds[0]! : null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const whitePocketedCount = state.coins.filter((c) => c.kind === "white" && c.pocketed).length;
  const blackPocketedCount = state.coins.filter((c) => c.kind === "black" && c.pocketed).length;
  const p0Active = state.phase === "playing" && state.currentTurnId === p0Id;
  const p1Active = state.phase === "playing" && state.currentTurnId === p1Id;
  const sliderPct = ((visualStrikerX - 18) / (82 - 18)) * 100;
  const powerPct = Math.round(aimPower * 100);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#09041B]">
      <ArenaBackground theme={boardTheme} />

      {/* Glassy Top Header + Player Cards + Board Color Switcher */}
      <div className="relative z-10 mx-auto flex w-full max-w-md flex-col gap-1.5 px-2.5 pt-1.5 sm:px-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-black tracking-wide text-amber-200 shadow-[0_0_16px_rgba(139,92,246,0.28),inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-md">
            <Crown className="h-3 w-3 fill-amber-400 text-amber-300" />
            <span>Neon Carrom 3D</span>
            {state.queenState !== "on_board" && (
              <span className="ml-1 rounded-full bg-rose-500/30 px-1.5 text-[8.5px] text-rose-200">
                {state.queenState.startsWith("pending") ? "♛ Cover Queen!" : "♛ Claimed"}
              </span>
            )}
          </div>

          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowColorPicker((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-black text-cyan-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-md hover:bg-white/15 active:scale-95"
              title="Change board surface & neon colors"
            >
              <Palette className="h-3 w-3 text-cyan-300" />
              <span>{pal.label}</span>
            </button>

            {showColorPicker && (
              <div className="absolute top-full right-0 z-40 mt-1.5 flex items-center gap-1.5 rounded-2xl border border-white/25 bg-[#120A2A]/95 p-2 shadow-[0_12px_32px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-xl">
                {CARROM_PALETTES.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => selectBoardColor(cp.id)}
                    title={cp.label}
                    style={{ background: cp.swatch }}
                    className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 active:scale-95 ${
                      cp.id === boardColorId
                        ? "scale-110 border-white shadow-[0_0_12px_rgba(255,255,255,0.8)]"
                        : "border-white/30"
                    }`}
                    aria-label={cp.label}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
          {/* P0 Card (White) */}
          <div
            className={`relative flex items-center gap-2 rounded-2xl border px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.24)] backdrop-blur-xl transition-all duration-300 ${
              p0Active
                ? "border-cyan-300/80 bg-gradient-to-b from-cyan-500/20 via-indigo-950/85 to-slate-950/90 shadow-[0_0_22px_rgba(34,211,238,0.45),inset_0_1px_0_rgba(255,255,255,0.38)]"
                : "border-white/15 bg-white/8"
            }`}
          >
            <div className="relative shrink-0">
              <GamePlayerAvatar
                name={p0Id === viewerId ? "You" : p0?.name ?? "White"}
                avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
                isActive={p0Active}
                isWinner={state.winnerIds.includes(p0Id)}
                isSpeaking={voiceSpeakingIds.includes(p0Id)}
                voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
                size="sm"
                hideName
              />
              {p0Active && p0Id === viewerId && (
                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-cyan-400 px-1.5 py-[1px] text-[7.5px] font-black uppercase text-slate-950 shadow">
                  Your Turn
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-black text-white">
                {p0Id === viewerId ? "You" : p0?.name ?? "Player 1"}
              </p>
              <p className="text-[10px] font-extrabold text-amber-300">
                SCORE: {state.scores[p0Id] ?? 0}
              </p>
              <div className="mt-0.5 flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-2.5 w-2.5 rounded-full border ${
                      i < Math.min(5, whitePocketedCount)
                        ? "border-white bg-gradient-to-b from-white to-slate-300 shadow-[0_0_5px_rgba(255,255,255,0.75)]"
                        : "border-white/20 bg-white/10"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Center Target Pill + Dynamic Turn Timer */}
          <div className="flex flex-col items-center gap-1">
            <div className="rounded-full border border-amber-300/65 bg-gradient-to-b from-amber-400/35 to-amber-700/30 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.4),inset_0_1px_0_rgba(255,255,255,0.35)]">
              TARGET: {state.config.targetPoints}
            </div>
            <div className="scale-90">
              <TurnTimer
                turnDeadline={turnDeadline}
                pausedRemainingMs={null}
                isPlaying={state.phase === "playing"}
              />
            </div>
          </div>

          {/* P1 Card (Black) */}
          <div
            className={`relative flex items-center justify-end gap-2 rounded-2xl border px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.24)] backdrop-blur-xl transition-all duration-300 ${
              p1Active
                ? "border-amber-300/80 bg-gradient-to-b from-amber-500/20 via-purple-950/85 to-slate-950/90 shadow-[0_0_22px_rgba(251,191,36,0.45),inset_0_1px_0_rgba(255,255,255,0.38)]"
                : "border-white/15 bg-white/8"
            }`}
          >
            <div className="min-w-0 flex-1 text-right">
              <p className="truncate text-[11px] font-black text-white">
                {p1Id === viewerId ? "You" : p1?.name ?? "Player 2"}
              </p>
              <p className="text-[10px] font-extrabold text-amber-300">
                SCORE: {state.scores[p1Id] ?? 0}
              </p>
              <div className="mt-0.5 flex items-center justify-end gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-2.5 w-2.5 rounded-full border ${
                      i < Math.min(5, blackPocketedCount)
                        ? "border-slate-400 bg-gradient-to-b from-zinc-600 to-zinc-950 shadow-[0_0_5px_rgba(148,163,184,0.45)]"
                        : "border-white/15 bg-white/10"
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="relative shrink-0">
              <GamePlayerAvatar
                name={p1Id === viewerId ? "You" : p1?.name ?? "Black"}
                avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
                isActive={p1Active}
                isWinner={state.winnerIds.includes(p1Id)}
                isSpeaking={voiceSpeakingIds.includes(p1Id)}
                voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
                size="sm"
                hideName
              />
              {p1Active && p1Id === viewerId && (
                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-1.5 py-[1px] text-[7.5px] font-black uppercase text-slate-950 shadow">
                  Your Turn
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3D Futuristic Glossy Carrom Board */}
      <div
        style={{ width: "min(94vw, 395px, calc(100dvh - 275px))" }}
        className="relative z-10 mx-auto my-0.5 flex flex-col items-center px-2"
      >
        <div
          style={{
            transform: "perspective(1100px) rotateX(2.5deg)",
            borderColor: pal.railBorder,
            boxShadow: `0 11px 0 rgba(8,4,20,0.92), 0 22px 46px rgba(0,0,0,0.82), inset 0 1px 2px rgba(255,255,255,0.42), 0 0 32px ${pal.frameShadow}`
          }}
          className="relative w-full rounded-[28px] border-[5px] bg-[#140B30] p-1.5"
        >
          <svg
            ref={svgRef}
            viewBox="0 0 100 100"
            className="w-full touch-none select-none rounded-[20px]"
            onPointerDown={(e) => {
              if (!isMyTurn || animFrame) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setIsDraggingAim(true);
              const [vx, vy] = clientToBoardSvg(e.clientX, e.clientY);
              updateAimFromPointer(vx, vy);
            }}
            onPointerMove={(e) => {
              if (!isDraggingAim || !isMyTurn || animFrame) return;
              const [vx, vy] = clientToBoardSvg(e.clientX, e.clientY);
              updateAimFromPointer(vx, vy);
            }}
            onPointerUp={() => {
              if (!isDraggingAim) return;
              setIsDraggingAim(false);
              // Deliberate slingshot pull-and-release below baseline fires immediately;
              // aiming directly above baseline locks the permanent strike line for fine Power/HIT!
              const shouldReleaseFire = Boolean(dragSlingshotPos && dragSlingshotPos.vy > 88.5);
              setDragSlingshotPos(null);
              if (shouldReleaseFire) {
                fireShot();
              }
            }}
            onPointerCancel={() => {
              setIsDraggingAim(false);
              setDragSlingshotPos(null);
            }}
          >
            <defs>
              <radialGradient id="carrom-surface" cx="50%" cy="46%" r="65%">
                <stop offset="0%" stopColor={pal.surfaceCenter} />
                <stop offset="56%" stopColor={pal.surfaceMid} />
                <stop offset="100%" stopColor={pal.surfaceEdge} />
              </radialGradient>

              <linearGradient id="carrom-rail" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={pal.railTop} />
                <stop offset="50%" stopColor={pal.railMid} />
                <stop offset="100%" stopColor={pal.railBottom} />
              </linearGradient>

              <linearGradient id="carrom-gold-line" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={pal.lineAccent} />
                <stop offset="50%" stopColor={pal.lineColor} />
                <stop offset="100%" stopColor={pal.lineAccent} />
              </linearGradient>

              {/* Specular glossy glass reflection overlay across top diagonal */}
              <linearGradient id="board-glass-sheen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
                <stop offset="38%" stopColor="rgba(255,255,255,0.03)" />
                <stop offset="65%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>

              <radialGradient id="coin-white-3d" cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="52%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#94A3B8" />
              </radialGradient>

              <radialGradient id="coin-black-3d" cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#64748B" />
                <stop offset="48%" stopColor="#18181B" />
                <stop offset="100%" stopColor="#09090B" />
              </radialGradient>

              <radialGradient id="coin-queen-3d" cx="34%" cy="28%" r="74%">
                <stop offset="0%" stopColor="#FDA4AF" />
                <stop offset="35%" stopColor="#E11D48" />
                <stop offset="100%" stopColor="#881337" />
              </radialGradient>

              <radialGradient id="striker-gold-3d" cx="34%" cy="28%" r="74%">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="45%" stopColor="#FACC15" />
                <stop offset="82%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#78350F" />
              </radialGradient>

              <radialGradient id="pocket-halo" cx="50%" cy="50%" r="50%">
                <stop offset="50%" stopColor="#040712" />
                <stop offset="76%" stopColor="#082F49" />
                <stop offset="92%" stopColor={pal.pocketNeon} stopOpacity="0.95" />
                <stop offset="100%" stopColor={pal.pocketNeon} stopOpacity="0" />
              </radialGradient>

              <filter id="cyan-neon-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="1.05" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter id="coin-drop-shadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="0.7" stdDeviation="0.65" floodColor="#000000" floodOpacity="0.58" />
              </filter>

              <marker
                id="aim-arrow-head"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="4.4"
                markerHeight="4.4"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={pal.aimRay} />
              </marker>
            </defs>

            {/* Outer Rail & Recessed Satin Surface */}
            <rect x="0" y="0" width="100" height="100" rx="6" fill="url(#carrom-rail)" />
            <rect
              x="2.2"
              y="2.2"
              width="95.6"
              height="95.6"
              rx="4.8"
              fill="none"
              stroke={pal.railBorder}
              strokeWidth="0.45"
            />
            <rect
              x="4"
              y="4"
              width="92"
              height="92"
              rx="4"
              fill="url(#carrom-surface)"
              stroke={pal.lineColor}
              strokeOpacity="0.35"
              strokeWidth="0.55"
            />
            {/* Cushion Bounce Boundary Indicator Line (5.5..94.5) */}
            <rect
              x={BOARD_MIN}
              y={BOARD_MIN}
              width={BOARD_MAX - BOARD_MIN}
              height={BOARD_MAX - BOARD_MIN}
              rx="3"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="0.35"
            />

            {/* Center Outer Circle + Inner Ring + 8-Pointed Ornate Compass Rose */}
            <g opacity="0.9">
              <circle cx="50" cy="50" r="13.8" fill="none" stroke="url(#carrom-gold-line)" strokeWidth="0.6" />
              <circle cx="50" cy="50" r="12.2" fill="none" stroke={pal.lineAccent} strokeOpacity="0.45" strokeWidth="0.32" />
              <circle cx="50" cy="50" r="4.6" fill="none" stroke="url(#carrom-gold-line)" strokeWidth="0.48" />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
                <g key={deg} transform={`translate(50, 50) rotate(${deg})`}>
                  <polygon
                    points="0,-13.4 1.6,-3.2 0,0 -1.6,-3.2"
                    fill={idx % 2 === 0 ? pal.lineColor : "#9F1239"}
                    fillOpacity="0.68"
                    stroke={pal.lineAccent}
                    strokeWidth="0.22"
                  />
                </g>
              ))}
              <circle cx="50" cy="50" r="3.4" fill="#9F1239" fillOpacity="0.72" stroke={pal.lineAccent} strokeWidth="0.42" />
            </g>

            {/* All 4 Complete Carrom Baselines + Double Tracks + End Jewel Circles */}
            {[84, 16].map((by, bi) => (
              <g key={`hb-${bi}`}>
                <line x1="18" y1={by - 1.75} x2="82" y2={by - 1.75} stroke="url(#carrom-gold-line)" strokeWidth="0.52" opacity="0.88" />
                <line x1="18" y1={by + 1.75} x2="82" y2={by + 1.75} stroke="url(#carrom-gold-line)" strokeWidth="0.42" opacity="0.82" />
                <circle cx="18" cy={by} r="2.15" fill={pal.surfaceEdge} stroke={pal.lineColor} strokeWidth="0.52" />
                <circle cx="18" cy={by} r="1.15" fill="#E11D48" stroke={pal.lineAccent} strokeWidth="0.25" />
                <circle cx="82" cy={by} r="2.15" fill={pal.surfaceEdge} stroke={pal.lineColor} strokeWidth="0.52" />
                <circle cx="82" cy={by} r="1.15" fill="#E11D48" stroke={pal.lineAccent} strokeWidth="0.25" />
              </g>
            ))}

            {[16, 84].map((bx, bi) => (
              <g key={`vb-${bi}`}>
                <line x1={bx - 1.75} y1="18" x2={bx - 1.75} y2="82" stroke="url(#carrom-gold-line)" strokeWidth="0.42" opacity="0.82" />
                <line x1={bx + 1.75} y1="18" x2={bx + 1.75} y2="82" stroke="url(#carrom-gold-line)" strokeWidth="0.52" opacity="0.88" />
                <circle cx={bx} cy="18" r="2.15" fill={pal.surfaceEdge} stroke={pal.lineColor} strokeWidth="0.52" />
                <circle cx={bx} cy="18" r="1.15" fill="#E11D48" stroke={pal.lineAccent} strokeWidth="0.25" />
                <circle cx={bx} cy="82" r="2.15" fill={pal.surfaceEdge} stroke={pal.lineColor} strokeWidth="0.52" />
                <circle cx={bx} cy="82" r="1.15" fill="#E11D48" stroke={pal.lineAccent} strokeWidth="0.25" />
              </g>
            ))}

            {/* 4 Authentic Diagonal Carrom Arrows (Pocket spearhead + ~260deg curved tail arc) */}
            {[
              { cx: 50, cy: 50, rot: 0 },
              { cx: 50, cy: 50, rot: 90 },
              { cx: 50, cy: 50, rot: 180 },
              { cx: 50, cy: 50, rot: 270 }
            ].map((q, idx) => (
              <g key={idx} transform={`translate(${q.cx}, ${q.cy}) rotate(${q.rot})`} opacity="0.78">
                {/* Diagonal shaft from inner rack out toward corner pocket (-37,-37) */}
                <line x1="-18.5" y1="-18.5" x2="-35.8" y2="-35.8" stroke={pal.lineColor} strokeWidth="0.52" />
                {/* Pocket spear arrowhead */}
                <polygon points="-36.6,-36.6 -33.8,-35.3 -35.3,-33.8" fill={pal.lineAccent} />
                {/* Curved ~260deg Carrom baseline hook arc */}
                <path
                  d="M -21.8 -16.8 A 4.4 4.4 0 1 1 -16.8 -21.8"
                  fill="none"
                  stroke={pal.lineAccent}
                  strokeWidth="0.45"
                />
                <polygon points="-22.4,-16.2 -20.5,-16.4 -21.6,-17.9" fill={pal.lineColor} />
                <polygon points="-16.2,-22.4 -16.4,-20.5 -17.9,-21.6" fill={pal.lineColor} />
              </g>
            ))}

            {/* 4 Corner Neon Pockets */}
            {POCKET_COORDS.map(([px, py], i) => (
              <g key={`${i}-${pocketPulse}`} filter="url(#cyan-neon-glow)">
                <circle cx={px} cy={py} r="6.4" fill="url(#pocket-halo)" />
                <circle
                  cx={px}
                  cy={py}
                  r="4.9"
                  fill="#040712"
                  stroke={pal.pocketNeon}
                  strokeWidth="0.8"
                />
                <circle
                  cx={px}
                  cy={py}
                  r="4.05"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.28)"
                  strokeWidth="0.3"
                />
              </g>
            ))}

            {/* Sculpted 3D Beveled Coins (zero overlap!) */}
            {coinsToRender
              .filter((c) => !c.pocketed)
              .map((coin) => {
                const [cx, cy] = toVisual(coin.x, coin.y);
                const isQueen = coin.kind === "queen";
                const isWhite = coin.kind === "white";
                const fillUrl = isQueen
                  ? "url(#coin-queen-3d)"
                  : isWhite
                    ? "url(#coin-white-3d)"
                    : "url(#coin-black-3d)";
                const ringStroke = isQueen
                  ? "#FECDD3"
                  : isWhite
                    ? "#CBD5E1"
                    : "#52525B";
                return (
                  <g key={coin.id} filter="url(#coin-drop-shadow)">
                    {isQueen && (
                      <circle cx={cx} cy={cy} r="3.45" fill="rgba(244, 63, 94, 0.35)" />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r="2.6"
                      fill={fillUrl}
                      stroke={ringStroke}
                      strokeWidth="0.35"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r="1.85"
                      fill="none"
                      stroke={isWhite ? "rgba(100,116,139,0.42)" : "rgba(255,255,255,0.22)"}
                      strokeWidth="0.28"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r="1.05"
                      fill="none"
                      stroke={isWhite ? "rgba(100,116,139,0.36)" : "rgba(255,255,255,0.2)"}
                      strokeWidth="0.25"
                    />
                    {isQueen && (
                      <path
                        d={`M ${cx - 0.9} ${cy + 0.5} L ${cx - 1.05} ${cy - 0.55} L ${cx - 0.35} ${cy - 0.05} L ${cx} ${cy - 0.85} L ${cx + 0.35} ${cy - 0.05} L ${cx + 1.05} ${cy - 0.55} L ${cx + 0.9} ${cy + 0.5} Z`}
                        fill="#FFE4E6"
                        opacity="0.95"
                      />
                    )}
                  </g>
                );
              })}

            {/* Permanent Live Strike Line + Wall Bank Reflection Ray + Target Ghost (always visible on your turn!) */}
            {isMyTurn && !animFrame && aimPreview && (
              <g filter="url(#cyan-neon-glow)">
                {/* Pulsing dashed power ring around striker */}
                <circle
                  cx={visualStrikerX}
                  cy={84}
                  r={5.1 + aimPower * 5.2}
                  fill="rgba(34, 211, 238, 0.05)"
                  stroke={strikerOverlap ? "#F43F5E" : pal.aimRay}
                  strokeWidth="0.6"
                  strokeDasharray="1.7 1.3"
                />

                {/* Primary strike ray */}
                <line
                  x1={visualStrikerX}
                  y1={84}
                  x2={aimPreview.primaryEndX}
                  y2={aimPreview.primaryEndY}
                  stroke={pal.aimRay}
                  strokeWidth="0.95"
                  strokeDasharray="1.9 1.25"
                  markerEnd={aimPreview.bankSegment ? undefined : "url(#aim-arrow-head)"}
                />

                {/* Ghost striker circle at impact / cushion point */}
                <circle
                  cx={aimPreview.ghostX}
                  cy={aimPreview.ghostY}
                  r={STRIKER_R}
                  fill="none"
                  stroke={pal.aimRay}
                  strokeWidth="0.45"
                  strokeDasharray="1.2 1"
                  opacity="0.7"
                />

                {/* Predicted target coin deflection vector when hitting a coin */}
                {aimPreview.targetLine && (
                  <line
                    x1={aimPreview.targetLine.x1}
                    y1={aimPreview.targetLine.y1}
                    x2={aimPreview.targetLine.x2}
                    y2={aimPreview.targetLine.y2}
                    stroke="#FDE047"
                    strokeWidth="0.85"
                    strokeDasharray="1.5 1.1"
                  />
                )}

                {/* Cushion Bank / Reflection Shot Ray */}
                {aimPreview.bankSegment && (
                  <>
                    <circle
                      cx={aimPreview.bankSegment.x1}
                      cy={aimPreview.bankSegment.y1}
                      r="1.15"
                      fill={pal.bankRay}
                    />
                    <line
                      x1={aimPreview.bankSegment.x1}
                      y1={aimPreview.bankSegment.y1}
                      x2={aimPreview.bankSegment.x2}
                      y2={aimPreview.bankSegment.y2}
                      stroke={pal.bankRay}
                      strokeWidth="0.95"
                      strokeDasharray="1.8 1.2"
                      markerEnd="url(#aim-arrow-head)"
                    />
                    {aimPreview.bankSegment.bankGhost && (
                      <circle
                        cx={aimPreview.bankSegment.bankGhost.x}
                        cy={aimPreview.bankSegment.bankGhost.y}
                        r={STRIKER_R}
                        fill="none"
                        stroke={pal.bankRay}
                        strokeWidth="0.45"
                        strokeDasharray="1.2 1"
                        opacity="0.75"
                      />
                    )}
                  </>
                )}

                {/* Optional slingshot pullback tension line */}
                {dragSlingshotPos && (
                  <line
                    x1={visualStrikerX}
                    y1={84}
                    x2={dragSlingshotPos.vx}
                    y2={dragSlingshotPos.vy}
                    stroke="#FACC15"
                    strokeWidth="0.8"
                    strokeDasharray="1.3 1"
                  />
                )}
              </g>
            )}

            {/* 3D Metallic Gold Crown Striker */}
            {strikerPos && (
              <g filter="url(#coin-drop-shadow)">
                <circle
                  cx={strikerPos[0]}
                  cy={strikerPos[1]}
                  r="4.25"
                  fill={strikerOverlap ? "rgba(244, 63, 94, 0.35)" : "rgba(250, 204, 21, 0.25)"}
                />
                <circle
                  cx={strikerPos[0]}
                  cy={strikerPos[1]}
                  r="3.3"
                  fill="url(#striker-gold-3d)"
                  stroke={strikerOverlap ? "#FB7185" : "#FEF08A"}
                  strokeWidth="0.5"
                />
                <circle
                  cx={strikerPos[0]}
                  cy={strikerPos[1]}
                  r="2.3"
                  fill="none"
                  stroke="rgba(120, 53, 15, 0.55)"
                  strokeWidth="0.35"
                />
                <path
                  d={`M ${strikerPos[0] - 1.2} ${strikerPos[1] + 0.75} L ${strikerPos[0] - 1.35} ${strikerPos[1] - 0.65} L ${strikerPos[0] - 0.45} ${strikerPos[1] - 0.05} L ${strikerPos[0]} ${strikerPos[1] - 1.05} L ${strikerPos[0] + 0.45} ${strikerPos[1] - 0.05} L ${strikerPos[0] + 1.35} ${strikerPos[1] - 0.65} L ${strikerPos[0] + 1.2} ${strikerPos[1] + 0.75} Z`}
                  fill="#78350F"
                  fillOpacity="0.84"
                  stroke="#FEF9C3"
                  strokeWidth="0.18"
                />
              </g>
            )}

            {/* Top-Edge Shiny Glass Sheen Highlight Overlay */}
            <rect
              x="4"
              y="4"
              width="92"
              height="92"
              rx="4"
              fill="url(#board-glass-sheen)"
              pointerEvents="none"
            />
          </svg>
        </div>

        {/* Sleek Glassy 3D Control Deck: Striker Position + Power Selector + HIT Button */}
        <div className="mt-2 flex w-full flex-col gap-2 rounded-3xl border border-white/20 bg-gradient-to-b from-[#241550]/90 to-[#11092B]/95 px-3 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-xl">
          {/* Row 1: STRIKER POSITION */}
          <div>
            <div className="mb-1 flex items-center justify-between px-0.5">
              <span className="text-[9.5px] font-black uppercase tracking-[0.14em] text-violet-200/90">
                Striker Position
              </span>
              <span className="text-[9.5px] font-bold text-cyan-200/85">
                {strikerOverlap ? "⚠ Overlap auto-clears" : "Drag board to aim & bank"}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!isMyTurn || Boolean(animFrame) || visualStrikerX <= 18}
                onClick={() => setVisualStrikerX((x) => Math.max(18, x - 4))}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-violet-200 hover:bg-white/15 active:scale-95 disabled:opacity-35"
                aria-label="Move striker left"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="relative flex flex-1 flex-col justify-center py-0.5">
                <div className="relative h-2.5 w-full overflow-hidden rounded-full border border-white/15 bg-[#09051A] shadow-inner">
                  <div
                    style={{ width: `${sliderPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
                  />
                </div>
                <div className="mt-1 flex justify-between px-1">
                  {Array.from({ length: 13 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-px rounded-full bg-violet-300/35 ${
                        idx % 3 === 0 ? "h-1.5 bg-violet-200/60" : "h-1"
                      }`}
                    />
                  ))}
                </div>
                <div
                  style={{ left: `${sliderPct}%` }}
                  className="pointer-events-none absolute top-0 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border-2 border-amber-100 bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-600 shadow-[0_0_14px_rgba(251,191,36,0.75)]"
                >
                  <Crown className="h-3 w-3 fill-amber-950/75 text-amber-950" />
                </div>
                <input
                  type="range"
                  min={18}
                  max={82}
                  value={visualStrikerX}
                  disabled={!isMyTurn || Boolean(animFrame)}
                  onChange={(e) => setVisualStrikerX(Number(e.target.value))}
                  aria-label="Position striker horizontally"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                />
              </div>

              <button
                type="button"
                disabled={!isMyTurn || Boolean(animFrame) || visualStrikerX >= 82}
                onClick={() => setVisualStrikerX((x) => Math.min(82, x + 4))}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-violet-200 hover:bg-white/15 active:scale-95 disabled:opacity-35"
                aria-label="Move striker right"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Row 2: POWER SELECTOR + FINE ANGLE NUDGE + GLOSSY HIT! BUTTON */}
          <div className="grid grid-cols-[1fr_auto] items-center gap-2 border-t border-white/10 pt-1.5">
            <div className="flex flex-col gap-1 rounded-2xl border border-cyan-400/30 bg-[#0D0726]/85 px-2.5 py-1.5 shadow-inner">
              <div className="flex items-center justify-between text-[9.5px] font-black uppercase tracking-wider">
                <span className="inline-flex items-center gap-1 text-cyan-200">
                  <Flame className="h-3 w-3 text-amber-400" />
                  Power
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!isMyTurn || Boolean(animFrame)}
                    onClick={() => setAimAngleVisualDeg((d) => d - 2)}
                    className="rounded bg-white/10 px-1.5 py-0.2 text-[9px] font-black text-white hover:bg-cyan-500/30 disabled:opacity-35"
                    title="Aim angle left 2°"
                  >
                    ↶
                  </button>
                  <button
                    type="button"
                    disabled={!isMyTurn || Boolean(animFrame)}
                    onClick={() => setAimAngleVisualDeg((d) => d + 2)}
                    className="rounded bg-white/10 px-1.5 py-0.2 text-[9px] font-black text-white hover:bg-cyan-500/30 disabled:opacity-35"
                    title="Aim angle right 2°"
                  >
                    ↷
                  </button>
                  <span className="min-w-[34px] text-right tabular-nums text-amber-300">
                    {powerPct}%
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={15}
                max={100}
                value={powerPct}
                disabled={!isMyTurn || Boolean(animFrame)}
                onChange={(e) => setAimPower(Number(e.target.value) / 100)}
                style={
                  {
                    "--slider-accent": "#facc15",
                    "--slider-glow": "rgba(250,204,21,0.8)"
                  } as React.CSSProperties
                }
                aria-label="Shot power"
                className="gm-tank-slider w-full"
              />
            </div>

            <button
              type="button"
              disabled={!isMyTurn || Boolean(animFrame)}
              onClick={() => fireShot()}
              className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border-2 border-cyan-200/80 bg-gradient-to-b from-cyan-400 via-sky-500 to-indigo-600 px-5 text-sm font-black uppercase tracking-wider text-white shadow-[0_6px_0_#1E1B4B,0_0_24px_rgba(34,211,238,0.6),inset_0_1px_1px_rgba(255,255,255,0.65)] transition hover:brightness-110 active:translate-y-0.5 active:scale-95 disabled:opacity-40"
            >
              <Zap className="h-4 w-4 fill-amber-300 text-amber-200" />
              <span>{animFrame ? "Sliding" : "HIT!"}</span>
            </button>
          </div>
        </div>

        <p className="mt-1 rounded-full border border-white/15 bg-white/8 px-3.5 py-0.5 text-[10.5px] font-bold text-violet-100 backdrop-blur-md">
          {isMyTurn
            ? "Aim strike/bank line on board · Adjust Power · Tap HIT!"
            : state.lastEvent}
        </p>
      </div>

      <GameResultModal
        open={state.phase === "match_over"}
        title="Neon Carrom Champion!"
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
