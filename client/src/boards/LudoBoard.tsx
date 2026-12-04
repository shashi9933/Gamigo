import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Crown, Mic, MicOff, Star } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { getGotiStyle } from "@shared/games/gotiPalette";
import type { LudoPublicState } from "@shared/games/ludo/types";
import { useVoiceSpeakingIds, type VoiceChatController } from "../hooks/useVoiceChat";
import { useSmoothTurnHandoff } from "../hooks/useSmoothTurnHandoff";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import {
  DICE_ROLL_DURATION_MS,
  MiniDie3D,
  useDiceLifecycle
} from "../components/gameplay/shared/Dice3D";
import { GotiToken } from "../components/gameplay/shared/GotiToken";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { resolveAvatarVoiceState } from "../components/gameplay/shared/GamePlayerAvatar";

interface LudoBoardProps {
  state: LudoPublicState;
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

// Exact 52-cell clockwise outer track on a 15x15 Ludo grid: [col, row] (0-indexed)
const OUTER_15X15: [number, number][] = [
  // Arm 0 start -> top
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0], [8, 0],
  // Arm 1 start -> right
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7], [14, 8],
  // Arm 2 start -> bottom
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14], [6, 14],
  // Arm 3 start -> left
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7], [0, 6]
];

const HOME_COLS_15X15: [number, number][][] = [
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]]
];

const YARD_CENTERS_15X15: [number, number][][] = [
  [[1.8, 1.8], [3.6, 1.8], [1.8, 3.6], [3.6, 3.6]],
  [[10.4, 1.8], [12.2, 1.8], [10.4, 3.6], [12.2, 3.6]],
  [[10.4, 10.4], [12.2, 10.4], [10.4, 12.2], [12.2, 12.2]],
  [[1.8, 10.4], [3.6, 10.4], [1.8, 12.2], [3.6, 12.2]]
];

function polarToPct(angleDeg: number, radius: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [50 + radius * Math.cos(rad), 50 + radius * Math.sin(rad)];
}

function build5ArmGeometry() {
  const outer: [number, number][] = [];
  const homeCols: [number, number][][] = [];
  const yards: [number, number][][] = [];

  for (let a = 0; a < 5; a++) {
    const baseAngle = -90 + a * 72;
    const nextAngle = baseAngle + 72;
    const midAngle = baseAngle + 36;

    for (let s = 0; s < 5; s++) {
      const r = 42 - s * 5.2;
      outer.push(polarToPct(baseAngle + 14, r));
    }
    for (let s = 0; s < 6; s++) {
      const r = 19 + s * 5.1;
      outer.push(polarToPct(nextAngle - 14, r));
    }
    outer.push(polarToPct(nextAngle, 46));
    outer.push(polarToPct(nextAngle + 10, 44.5));

    const hCol: [number, number][] = [];
    for (let h = 0; h < 5; h++) {
      hCol.push(polarToPct(baseAngle, 39 - h * 6));
    }
    homeCols.push(hCol);

    const [cx, cy] = polarToPct(midAngle, 35);
    yards.push([
      [cx - 3.2, cy - 3.2],
      [cx + 3.2, cy - 3.2],
      [cx - 3.2, cy + 3.2],
      [cx + 3.2, cy + 3.2]
    ]);
  }

  return { outer, homeCols, yards };
}

const GEOM_5ARM = build5ArmGeometry();

// Precompute static 15x15 cell metadata once so animating gotis never repeats 225 array searches
const CELL_15X15_META = Array.from({ length: 225 }, (_, idx) => {
  const row = Math.floor(idx / 15);
  const col = idx % 15;
  const isDead =
    (col < 6 && row < 6) ||
    (col > 8 && row < 6) ||
    (col > 8 && row > 8) ||
    (col < 6 && row > 8) ||
    (col >= 6 && col <= 8 && row >= 6 && row <= 8);

  if (isDead) {
    return { isDead: true as const, homeArm: null, homeCellIdx: -1, outerIdx: -1, isStartArm: null };
  }

  let homeArm: number | null = null;
  let homeCellIdx = -1;
  for (let armIdx = 0; armIdx < HOME_COLS_15X15.length; armIdx++) {
    const found = HOME_COLS_15X15[armIdx]!.findIndex(([c, r]) => c === col && r === row);
    if (found !== -1) {
      homeArm = armIdx;
      homeCellIdx = found;
      break;
    }
  }

  const outerIdx =
    homeArm === null ? OUTER_15X15.findIndex(([c, r]) => c === col && r === row) : -1;
  const isStartArm = outerIdx !== -1 && outerIdx % 13 === 0 ? Math.floor(outerIdx / 13) : null;

  return { isDead: false as const, homeArm, homeCellIdx, outerIdx, isStartArm };
});

interface TokenAnimOverride {
  progress: number;
  hopping?: boolean;
  returning?: boolean;
  active?: boolean;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

const HOME_TRIANGLES_4 = [
  { arm: 0, points: "0,0 50,50 0,100" },
  { arm: 1, points: "0,0 100,0 50,50" },
  { arm: 2, points: "100,0 100,100 50,50" },
  { arm: 3, points: "0,100 100,100 50,50" }
];

const YARD_QUADRANTS_4: { arm: number; left: string; top: string; qx: number; qy: number }[] = [
  { arm: 0, left: "0%", top: "0%", qx: 0, qy: 0 },
  { arm: 1, left: "60%", top: "0%", qx: 9, qy: 0 },
  { arm: 2, left: "60%", top: "60%", qx: 9, qy: 9 },
  { arm: 3, left: "0%", top: "60%", qx: 0, qy: 9 }
];

interface LudoStaticBoardProps {
  armCount: number;
  armShift: number;
  outerLength: number;
  safeOuterIndices: number[];
  quadSlots: (number | undefined)[];
  armToSlotEntries: Array<[number, number]>;
  boardTheme: ReturnType<typeof getBoardTheme>;
}

const LudoStaticBoard = memo(function LudoStaticBoard({
  armCount,
  armShift,
  outerLength,
  safeOuterIndices,
  quadSlots,
  armToSlotEntries,
  boardTheme
}: LudoStaticBoardProps) {
  const safeSet = new Set(safeOuterIndices);
  const armToSlot = new Map(armToSlotEntries);

  const toLogicalOuter = (visualOuterIdx: number) =>
    (visualOuterIdx - armShift * 13 + outerLength * 2) % outerLength;

  if (armCount === 4) {
    return (
      <div className="relative h-full w-full overflow-hidden rounded-[20px]">
        <div
          style={{ backgroundColor: boardTheme.boardGridBg }}
          className="grid h-full w-full grid-cols-15 grid-rows-15 gap-[1.5px] p-[1px]"
        >
          {CELL_15X15_META.map((cell, idx) => {
            if (cell.isDead) {
              return <div key={idx} className="pointer-events-none" />;
            }

            const { homeArm, outerIdx, isStartArm } = cell;
            if (homeArm !== null) {
              const slot = quadSlots[homeArm];
              const style = slot !== undefined ? getGotiStyle(slot) : null;
              return (
                <div
                  key={idx}
                  style={{
                    background: style
                      ? `linear-gradient(155deg, ${style.border}55 0%, ${style.fill} 45%, #14072488 125%)`
                      : "linear-gradient(160deg, #5A2899, #2D1055)"
                  }}
                  className="relative rounded-[4px] border border-white/25"
                />
              );
            }

            const logicalOuterIdx = outerIdx !== -1 ? toLogicalOuter(outerIdx) : -1;
            const startSlot = isStartArm !== null ? quadSlots[isStartArm] : undefined;
            const startStyle = startSlot !== undefined ? getGotiStyle(startSlot) : null;
            const isSafe = logicalOuterIdx !== -1 && safeSet.has(logicalOuterIdx);

            return (
              <div
                key={idx}
                style={{
                  background: startStyle
                    ? `linear-gradient(155deg, ${startStyle.border}55 0%, ${startStyle.fill} 48%, #14072488 125%)`
                    : boardTheme.ludoTrackBg,
                  borderColor: boardTheme.ludoTrackBorder
                }}
                className="relative flex items-center justify-center rounded-[4px] border"
              >
                {isSafe && <Star className="h-3 w-3 fill-[#FFD43B] text-[#FFE885]" />}
              </div>
            );
          })}
        </div>

        {/* 4 Sculpted Yard Dishes */}
        {YARD_QUADRANTS_4.map(({ arm, left, top, qx, qy }) => {
          const slot = quadSlots[arm];
          const style = slot !== undefined ? getGotiStyle(slot) : null;
          const fill = style?.fill ?? "#4A237E";
          const border = style?.border ?? "#BD83FF";
          const slots = YARD_CENTERS_15X15[arm] ?? [];

          return (
            <div
              key={`yard_${arm}`}
              style={{ left, top, width: "40%", height: "40%" }}
              className="pointer-events-none absolute p-[2.5%]"
            >
              <div
                style={{
                  background: `linear-gradient(145deg, ${border}77 0%, ${fill} 38%, #15072A 135%)`,
                  boxShadow: "inset 0 2px 3px rgba(255,255,255,0.4), 0 4px 10px rgba(0,0,0,0.45)"
                }}
                className="relative h-full w-full rounded-[16px] border border-white/35 p-[11%]"
              >
                <div
                  style={{
                    background:
                      "radial-gradient(circle at 30% 25%, rgba(255,255,255,0.16), rgba(16,6,34,0.52))"
                  }}
                  className="relative h-full w-full rounded-[12px] border border-white/20"
                />

                {slots.map(([cx, cy], sIdx) => {
                  const lx = ((cx - qx + 0.5) / 6) * 100;
                  const ly = ((cy - qy + 0.5) / 6) * 100;
                  return (
                    <span
                      key={sIdx}
                      style={{
                        left: `${lx}%`,
                        top: `${ly}%`,
                        transform: "translate(-50%, -50%)",
                        borderColor: `${border}99`,
                        background:
                          "radial-gradient(circle at 50% 60%, rgba(15,6,30,0.88), rgba(0,0,0,0.55))"
                      }}
                      className="absolute h-[23%] w-[23%] rounded-full border-[1.5px]"
                    />
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Center Crown Goal */}
        <div
          style={{
            left: "40%",
            top: "40%",
            width: "20%",
            height: "20%"
          }}
          className="pointer-events-none absolute overflow-hidden rounded-[12px] border-2 border-white/55"
        >
          <svg viewBox="0 0 100 100" className="h-full w-full">
            {HOME_TRIANGLES_4.map((tri) => {
              const slot = quadSlots[tri.arm];
              const style = slot !== undefined ? getGotiStyle(slot) : null;
              return (
                <polygon
                  key={tri.arm}
                  points={tri.points}
                  fill={style ? style.fill : "#421B70"}
                  stroke="rgba(255,255,255,0.55)"
                  strokeWidth="1.5"
                />
              );
            })}
            <polygon points="0,0 100,0 100,48 0,25" fill="rgba(255,255,255,0.18)" />
            <circle
              cx="50"
              cy="50"
              r="23"
              fill={boardTheme.ludoCenterBg}
              stroke="#FFD43B"
              strokeWidth="3"
            />
          </svg>
          <Crown className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 fill-[#FFD43B] text-[#FFE885]" />
        </div>
      </div>
    );
  }

  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      <defs>
        <radialGradient id="ludo5Bg" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#3B186E" />
          <stop offset="100%" stopColor="#16072C" />
        </radialGradient>
      </defs>
      <circle
        cx="50"
        cy="50"
        r="48.2"
        fill="url(#ludo5Bg)"
        stroke="#BD83FF"
        strokeWidth="0.9"
      />
      {GEOM_5ARM.yards.map((slots, armIdx) => {
        const slot = armToSlot.get(armIdx) ?? armIdx;
        const style = getGotiStyle(slot);
        const [cx, cy] = polarToPct(-90 + armIdx * 72 + 36, 35);
        return (
          <g key={`y_${armIdx}`}>
            <circle
              cx={cx}
              cy={cy}
              r="9.8"
              fill={`${style.fill}55`}
              stroke={style.border}
              strokeWidth="0.95"
            />
            {slots.map(([sx, sy], i) => (
              <circle
                key={i}
                cx={sx}
                cy={sy}
                r="2.05"
                fill="#120624"
                stroke={style.border}
                strokeWidth="0.45"
              />
            ))}
          </g>
        );
      })}

      {GEOM_5ARM.homeCols.map((cells, armIdx) => {
        const slot = armToSlot.get(armIdx) ?? armIdx;
        const style = getGotiStyle(slot);
        return cells.map(([x, y], hIdx) => (
          <circle
            key={`h_${armIdx}_${hIdx}`}
            cx={x}
            cy={y}
            r="2.45"
            fill={style.fill}
            stroke="#FFFFFF"
            strokeWidth="0.45"
          />
        ));
      })}

      {GEOM_5ARM.outer.map(([x, y], oIdx) => {
        const isStart = oIdx % 13 === 0;
        const armIdx = Math.floor(oIdx / 13);
        const logicalOuter = toLogicalOuter(oIdx);
        const style = isStart
          ? getGotiStyle(armToSlot.get(armIdx) ?? armIdx)
          : null;
        const isSafe = safeSet.has(logicalOuter);
        return (
          <circle
            key={`o_${oIdx}`}
            cx={x}
            cy={y}
            r="2.45"
            fill={style ? style.fill : "#3D186E"}
            stroke={isSafe ? "#FFD43B" : "rgba(255,255,255,0.4)"}
            strokeWidth={isSafe ? "0.7" : "0.35"}
          />
        );
      })}

      <circle
        cx="50"
        cy="50"
        r="7.8"
        fill={boardTheme.ludoCenterBg}
        stroke="#FFD43B"
        strokeWidth="0.9"
      />
      <text x="50" y="52.4" textAnchor="middle" fontSize="6" fill="#FFD43B">
        👑
      </text>
    </svg>
  );
});

export function LudoBoard({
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
}: LudoBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;

  const [overrides, setOverrides] = useState<Record<string, TokenAnimOverride>>({});
  const [isAnimating, setIsAnimating] = useState(false);
  const [animBanner, setAnimBanner] = useState<string | null>(null);
  const [boardShake, setBoardShake] = useState(false);
  const [hoveredTokenIndex, setHoveredTokenIndex] = useState<number | null>(null);
  const [rollSpotlightId, setRollSpotlightId] = useState<string | null>(null);

  const completedSeqRef = useRef<number>(state.lastMove?.seq ?? 0);
  const roundRef = useRef<number>(state.roundNumber);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const tokenElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const tokenHopElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const flashElRef = useRef<HTMLDivElement | null>(null);
  const autoMovedRollSeqRef = useRef<number>(-1);
  const activeTimerBarRef = useRef<HTMLDivElement | null>(null);
  const lastRollAtRef = useRef<number>(0);
  const optimisticSpotlightSeqRef = useRef<number>(state.rollSeq);
  const spotlightRollSeqRef = useRef<number>(state.rollSeq);
  const spotlightTimerRef = useRef<number | null>(null);

  const { visualTurnId, handoffPending } = useSmoothTurnHandoff({
    currentTurnId,
    rollSeq: state.rollSeq,
    moveSeq: state.lastMove?.seq ?? 0,
    isPlaying: state.phase === "playing"
  });

  const openSpotlight = useCallback((rollerId: string) => {
    lastRollAtRef.current = performance.now();
    setRollSpotlightId(rollerId);
    if (spotlightTimerRef.current !== null) {
      window.clearTimeout(spotlightTimerRef.current);
    }
    spotlightTimerRef.current = window.setTimeout(() => {
      spotlightTimerRef.current = null;
      setRollSpotlightId(null);
    }, 1950);
  }, []);

  // Show center dice spotlight & play dice rattle for ALL opponents' rolls
  useLayoutEffect(() => {
    if (state.rollSeq <= spotlightRollSeqRef.current) {
      spotlightRollSeqRef.current = state.rollSeq;
      return;
    }
    spotlightRollSeqRef.current = state.rollSeq;
    if (optimisticSpotlightSeqRef.current === state.rollSeq) {
      return;
    }
    if (visualTurnId) {
      playSound("dice_roll");
      openSpotlight(visualTurnId);
    }
  }, [state.rollSeq, visualTurnId, openSpotlight]);

  useEffect(() => {
    return () => {
      if (spotlightTimerRef.current !== null) {
        window.clearTimeout(spotlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setHoveredTokenIndex(null);
  }, [state.rollSeq, state.turnStep, currentTurnId]);

  const metaRef = useRef({
    players,
    viewerId,
    lastMove: state.lastMove,
    armCount: state.armCount,
    outerLength: state.outerLength,
    homeFinishProgress: state.homeFinishProgress,
    safeOuterIndices: state.safeOuterIndices,
    ludoPlayers: state.players
  });
  metaRef.current = {
    players,
    viewerId,
    lastMove: state.lastMove,
    armCount: state.armCount,
    outerLength: state.outerLength,
    homeFinishProgress: state.homeFinishProgress,
    safeOuterIndices: state.safeOuterIndices,
    ludoPlayers: state.players
  };

  const triggerRollAction = useCallback(() => {
    optimisticSpotlightSeqRef.current = state.rollSeq + 1;
    playSound("dice_roll");
    triggerHaptic(14);
    openSpotlight(viewerId);
    sendGameAction({ type: "roll_dice" });
  }, [sendGameAction, state.rollSeq, openSpotlight, viewerId]);

  const activePlayerObj = visualTurnId ? state.players[visualTurnId] : undefined;
  const activeGotiColor = activePlayerObj
    ? getGotiStyle(activePlayerObj.slotIndex).fill
    : "#FFD43B";

  const {
    lifecycle: diceLifecycle,
    displayFace: diceDisplayFace,
    spinCount: diceSpinCount,
    isRolling: diceIsRolling,
    triggerRoll
  } = useDiceLifecycle({
    value: state.diceValue,
    rollSeq: state.rollSeq,
    turnKey: visualTurnId,
    canRoll: isMyTurn && !handoffPending && state.turnStep === "awaiting_roll" && !isAnimating,
    isBusy: isAnimating || handoffPending,
    onRoll: triggerRollAction
  });

  // GPU scaleX timer countdown on the active player's integrated color nameplate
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

  const handleMoveToken = useCallback(
    (tokenIndex: number) => {
      if (
        diceIsRolling ||
        isAnimating ||
        performance.now() - lastRollAtRef.current < DICE_ROLL_DURATION_MS
      ) {
        return;
      }
      playSound("card");
      triggerHaptic(10);
      sendGameAction({ type: "move_token", tokenIndex });
    },
    [diceIsRolling, isAnimating, sendGameAction]
  );

  // Smooth cell-by-cell hop (195ms) + auto-move after dice settle (420ms)
  useEffect(() => {
    if (
      !isMyTurn ||
      state.turnStep !== "awaiting_move" ||
      isAnimating ||
      diceIsRolling ||
      state.legalTokenIndices.length !== 1
    ) {
      return;
    }
    if (autoMovedRollSeqRef.current === state.rollSeq) return;
    const onlyTok = state.legalTokenIndices[0]!;
    const id = window.setTimeout(() => {
      autoMovedRollSeqRef.current = state.rollSeq;
      handleMoveToken(onlyTok);
    }, 380);
    return () => window.clearTimeout(id);
  }, [
    isMyTurn,
    state.turnStep,
    state.rollSeq,
    state.legalTokenIndices,
    isAnimating,
    diceIsRolling,
    handleMoveToken
  ]);

  const lastMoveSeq = state.lastMove?.seq ?? 0;

  // Continuous 60/120fps rAF hop loop (zero per-tile React state re-renders)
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

    if (move.seq <= completedSeqRef.current) return;

    let finished = false;
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const path =
      move.pathProgresses.length > 0 ? move.pathProgresses : [move.toProgress];
    const moverKey = `${move.playerId}_${move.tokenIndex}`;
    const moverLP = metaRef.current.ludoPlayers[move.playerId];
    const moverPlayer = metaRef.current.players.find((p) => p.id === move.playerId);
    const moverName =
      move.playerId === metaRef.current.viewerId ? "You" : moverPlayer?.name ?? "Player";

    const initial: Record<string, TokenAnimOverride> = {
      [moverKey]: { progress: move.fromProgress, hopping: false, active: true }
    };
    for (const cap of move.captures) {
      initial[`${cap.playerId}_${cap.tokenIndex}`] = {
        progress: cap.fromProgress,
        hopping: false
      };
    }

    const STEP_MS = 215;
    const rollWaitMs = Math.max(
      0,
      DICE_ROLL_DURATION_MS + 250 - (performance.now() - lastRollAtRef.current)
    );
    const moveLabel =
      move.fromProgress === -1 ? `${moverName} entered!` : `${moverName} +${path.length}`;

    setOverrides(initial);
    setIsAnimating(true);
    setAnimBanner(rollWaitMs > 80 ? `${moverName} rolling...` : moveLabel);

    const { armCount, outerLength, homeFinishProgress } = metaRef.current;
    const armShiftLocal = moverLP
      ? 0
      : 0;
    void armShiftLocal;
    const viewerLP = metaRef.current.ludoPlayers[metaRef.current.viewerId];
    const shift = viewerLP ? (2 - viewerLP.armIndex + armCount) % armCount : 0;

    const posForProgress = (prog: number): [number, number] => {
      if (!moverLP) return [50, 50];
      const vArm = (moverLP.armIndex + shift) % armCount;
      if (armCount === 4) {
        if (prog === -1) {
          const pt = YARD_CENTERS_15X15[vArm]?.[move.tokenIndex] ?? [2, 2];
          return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
        }
        if (prog >= homeFinishProgress) {
          const offsets = [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]];
          const off = offsets[vArm] ?? [0, 0];
          return [50 + off[0]!, 50 + off[1]!];
        }
        if (prog > outerLength - 2) {
          const homeIdx = prog - (outerLength - 1);
          const pt = HOME_COLS_15X15[vArm]?.[homeIdx] ?? [7, 7];
          return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
        }
        const outer = (vArm * 13 + prog) % outerLength;
        const pt = OUTER_15X15[outer] ?? [7, 7];
        return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
      }
      if (prog === -1) return GEOM_5ARM.yards[vArm]?.[move.tokenIndex] ?? [50, 50];
      if (prog >= homeFinishProgress) return polarToPct(-90 + vArm * 72, 6);
      if (prog > outerLength - 2) {
        return GEOM_5ARM.homeCols[vArm]?.[prog - (outerLength - 1)] ?? [50, 50];
      }
      return GEOM_5ARM.outer[(vArm * 13 + prog) % outerLength] ?? [50, 50];
    };

    const sched = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    const waypoints = [posForProgress(move.fromProgress), ...path.map((p) => posForProgress(p))];
    const totalSegs = Math.max(1, waypoints.length - 1);
    const totalHopMs = totalSegs * STEP_MS;

    let moveCompleted = false;

    const finishMove = () => {
      if (moveCompleted) return;
      moveCompleted = true;
      if (flashElRef.current) flashElRef.current.style.opacity = "0";
      const hopInner = tokenHopElsRef.current.get(moverKey);
      if (hopInner) hopInner.style.transform = "translate3d(-50%, -52%, 0)";

      if (move.captures.length > 0) {
        playSound("uno");
        triggerHaptic(24);
        setAnimBanner("Cut! +Bonus Roll");
        setBoardShake(true);
        sched(() => setBoardShake(false), 130);

        setOverrides((prev) => {
          const next = { ...prev };
          for (const cap of move.captures) {
            next[`${cap.playerId}_${cap.tokenIndex}`] = {
              progress: -1,
              hopping: false,
              returning: true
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
        }, 440);
      } else {
        if (move.toProgress >= homeFinishProgress) {
          playSound("turn");
          triggerHaptic([12, 30, 20]);
          setAnimBanner(`${moverName} reached Home!`);
        } else if (move.playerId === metaRef.current.viewerId) {
          triggerHaptic(8);
        }
        sched(() => {
          finished = true;
          completedSeqRef.current = move.seq;
          setOverrides({});
          setIsAnimating(false);
          setAnimBanner(null);
        }, 55);
      }
    };

    sched(() => {
      setAnimBanner(moveLabel);
      let startedAt: number | null = null;
      let lastSeg = -1;

      const stepFrame = (now: number) => {
        if (moveCompleted) return;
        if (startedAt === null) startedAt = now;
        const elapsed = Math.max(0, now - startedAt);
        const clamped = Math.min(elapsed, totalHopMs);
        const rawSeg = Math.max(0, Math.min(totalSegs - 1, Math.floor(clamped / STEP_MS)));
        const segT = Math.max(0, Math.min(1, (clamped - rawSeg * STEP_MS) / STEP_MS));

        const pt0 = waypoints[rawSeg];
        const pt1 = waypoints[rawSeg + 1];
        if (!pt0 || !pt1) {
          rafRef.current = null;
          finishMove();
          return;
        }
        const [x0, y0] = pt0;
        const [x1, y1] = pt1;

        if (rawSeg !== lastSeg) {
          lastSeg = rawSeg;
          playSound("wood_tap");
          if (move.playerId === metaRef.current.viewerId) {
            triggerHaptic(6);
          }
          const flashEl = flashElRef.current;
          if (flashEl) {
            flashEl.style.transform = `translate3d(${(x1 * 15 - 50).toFixed(2)}%, ${(y1 * 15 - 50).toFixed(2)}%, 0)`;
            flashEl.style.opacity = "0.4";
          }
        }

        const eased = easeInOutQuad(segT);
        const gx = x0 + (x1 - x0) * eased;
        const gy = y0 + (y1 - y0) * eased;
        const hopArc = Math.sin(Math.PI * segT);
        // Subtle landing squash in final 14% of each tile hop for physical bounce feel
        const squash = segT > 0.86 ? Math.sin(((segT - 0.86) / 0.14) * Math.PI) : 0;
        const sx = 1 + hopArc * 0.15 + squash * 0.08;
        const sy = 1 + hopArc * 0.2 - squash * 0.08;

        const el = tokenElsRef.current.get(moverKey);
        const hopInner = tokenHopElsRef.current.get(moverKey);
        if (el) el.style.transform = `translate3d(${gx}%, ${gy}%, 0)`;
        if (hopInner) {
          hopInner.style.transform = `translate3d(-50%, calc(-52% - ${(hopArc * 14).toFixed(1)}px), 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
        }
        if (flashElRef.current) {
          flashElRef.current.style.opacity = String(Math.max(0, 0.4 * (1 - segT)));
        }

        if (elapsed < totalHopMs) {
          rafRef.current = window.requestAnimationFrame(stepFrame);
        } else {
          rafRef.current = null;
          finishMove();
        }
      };

      rafRef.current = window.requestAnimationFrame(stepFrame);
    }, rollWaitMs + 15);

    // Watchdog: guarantee animation unlocks even if rAF is throttled/paused on mobile OS
    sched(() => {
      if (moveCompleted) return;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      finishMove();
    }, rollWaitMs + totalHopMs + 600);

    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (flashElRef.current) flashElRef.current.style.opacity = "0";
      if (!finished && metaRef.current.lastMove && metaRef.current.lastMove.seq !== move.seq) {
        completedSeqRef.current = move.seq;
      }
    };
  }, [lastMoveSeq, state.roundNumber]);

  // First-person client rotation: always anchor viewer's own yard & pod at bottom-right (visual arm 2)
  const viewerLudoPlayer = state.players[viewerId];
  const armShift = viewerLudoPlayer
    ? (2 - viewerLudoPlayer.armIndex + state.armCount) % state.armCount
    : 0;
  const toVisualArm = (logicalArm: number) =>
    (logicalArm + armShift) % state.armCount;
  const toLogicalArm = (visualArm: number) =>
    (visualArm - armShift + state.armCount * 2) % state.armCount;

  const armToSlot = new Map<number, number>();
  const armToPlayer = new Map<number, string>();
  for (const pid of state.playerOrder) {
    const lp = state.players[pid]!;
    const vArm = toVisualArm(lp.armIndex);
    armToSlot.set(vArm, lp.slotIndex);
    armToPlayer.set(vArm, pid);
  }
  const usedSlots = new Set(armToSlot.values());
  const unusedClassicSlots = [0, 1, 2, 3].filter((s) => !usedSlots.has(s));
  const emptyArms =
    state.armCount === 4 ? [0, 1, 2, 3].filter((a) => !armToSlot.has(a)) : [];
  const getQuadSlot = (vArm: number): number | undefined => {
    const assigned = armToSlot.get(vArm);
    if (assigned !== undefined) return assigned;
    if (state.armCount !== 4) return undefined;
    const emptyIdx = emptyArms.indexOf(vArm);
    return emptyIdx >= 0
      ? unusedClassicSlots[emptyIdx] ?? (toLogicalArm(vArm) % 4)
      : toLogicalArm(vArm) % 4;
  };

  const slotKey = state.playerOrder
    .map((pid) => `${pid}:${state.players[pid]?.slotIndex}:${state.players[pid]?.armIndex}`)
    .join(",");
  const { quadSlots, armToSlotEntries } = useMemo(() => {
    const q: (number | undefined)[] = [0, 1, 2, 3].map((a) => getQuadSlot(a));
    return {
      quadSlots: q,
      armToSlotEntries: Array.from(armToSlot.entries())
    };
  }, [state.armCount, armShift, slotKey]);

  const getTokenPositionPct = (
    armIndex: number,
    progress: number,
    tokenIndex: number
  ): [number, number] => {
    const vArm = toVisualArm(armIndex);
    if (state.armCount === 4) {
      if (progress === -1) {
        const pt = YARD_CENTERS_15X15[vArm]?.[tokenIndex] ?? [2, 2];
        return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
      }
      if (progress >= state.homeFinishProgress) {
        const offsets = [
          [-2.2, -2.2],
          [2.2, -2.2],
          [2.2, 2.2],
          [-2.2, 2.2]
        ];
        const off = offsets[vArm] ?? [0, 0];
        return [50 + off[0]!, 50 + off[1]!];
      }
      if (progress > state.outerLength - 2) {
        const homeIdx = progress - (state.outerLength - 1);
        const pt = HOME_COLS_15X15[vArm]?.[homeIdx] ?? [7, 7];
        return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
      }
      const outer = (vArm * 13 + progress) % state.outerLength;
      const pt = OUTER_15X15[outer] ?? [7, 7];
      return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
    }

    // 5-Arm Star Geometry
    if (progress === -1) {
      return GEOM_5ARM.yards[vArm]?.[tokenIndex] ?? [50, 50];
    }
    if (progress >= state.homeFinishProgress) {
      return polarToPct(-90 + vArm * 72, 6);
    }
    if (progress > state.outerLength - 2) {
      const homeIdx = progress - (state.outerLength - 1);
      return GEOM_5ARM.homeCols[vArm]?.[homeIdx] ?? [50, 50];
    }
    const outer = (vArm * 13 + progress) % state.outerLength;
    return GEOM_5ARM.outer[outer] ?? [50, 50];
  };

  const allTokens: {
    playerId: string;
    slotIndex: number;
    tokenIndex: number;
    x: number;
    y: number;
    legal: boolean;
    hopping: boolean;
    returning: boolean;
    activeAnim: boolean;
  }[] = [];

  for (const pid of state.playerOrder) {
    const lp = state.players[pid]!;
    lp.tokens.forEach((tok) => {
      const ov = overrides[`${pid}_${tok.index}`];
      const effectiveProgress = ov ? ov.progress : tok.progress;
      const [x, y] = getTokenPositionPct(lp.armIndex, effectiveProgress, tok.index);
      const legal =
        !isAnimating &&
        !diceIsRolling &&
        isMyTurn &&
        pid === viewerId &&
        state.turnStep === "awaiting_move" &&
        state.legalTokenIndices.includes(tok.index);
      allTokens.push({
        playerId: pid,
        slotIndex: lp.slotIndex,
        tokenIndex: tok.index,
        x,
        y,
        legal,
        hopping: Boolean(ov?.hopping),
        returning: Boolean(ov?.returning),
        activeAnim: Boolean(ov?.active)
      });
    });
  }

  const winnerId = state.roundWinnerId ?? state.matchWinnerId;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const canTapRollNow =
    isMyTurn &&
    !handoffPending &&
    state.turnStep === "awaiting_roll" &&
    !isAnimating &&
    !diceIsRolling;

  // Target landing preview cells when player can pick a legal goti
  const landingTargets: {
    tokenIndex: number;
    x: number;
    y: number;
    isCapture: boolean;
    isFinish: boolean;
    emphasized: boolean;
  }[] = [];

  if (
    isMyTurn &&
    !handoffPending &&
    !isAnimating &&
    !diceIsRolling &&
    state.turnStep === "awaiting_move" &&
    state.diceValue !== null &&
    viewerLudoPlayer
  ) {
    const showIndices =
      hoveredTokenIndex !== null && state.legalTokenIndices.includes(hoveredTokenIndex)
        ? [hoveredTokenIndex]
        : state.legalTokenIndices;

    for (const tokIdx of showIndices) {
      const tok = viewerLudoPlayer.tokens[tokIdx];
      if (!tok) continue;
      const targetProg =
        tok.progress === -1
          ? 0
          : Math.min(state.homeFinishProgress, tok.progress + state.diceValue);
      const [tx, ty] = getTokenPositionPct(viewerLudoPlayer.armIndex, targetProg, tokIdx);
      let isCapture = false;

      if (targetProg >= 0 && targetProg <= state.outerLength - 2) {
        const landedOuter = (viewerLudoPlayer.armIndex * 13 + targetProg) % state.outerLength;
        if (!state.safeOuterIndices.includes(landedOuter)) {
          for (const oppId of state.playerOrder) {
            if (oppId === viewerId) continue;
            const opp = state.players[oppId];
            if (!opp) continue;
            const oppCount = opp.tokens.filter(
              (ot) =>
                ot.progress >= 0 &&
                ot.progress <= state.outerLength - 2 &&
                (opp.armIndex * 13 + ot.progress) % state.outerLength === landedOuter
            ).length;
            if (oppCount === 1 || (!state.config.blockPairs && oppCount >= 1)) {
              isCapture = true;
              break;
            }
          }
        }
      }

      landingTargets.push({
        tokenIndex: tokIdx,
        x: tx,
        y: ty,
        isCapture,
        isFinish: targetProg >= state.homeFinishProgress,
        emphasized: hoveredTokenIndex === tokIdx || state.legalTokenIndices.length === 1
      });
    }
  }

  const renderCornerPod = (pid: string | undefined, side: "left" | "right", compact = false) => {
    if (!pid) return <div key={`empty_${side}_${compact}`} />;
    const pl = players.find((p) => p.id === pid);
    const lp = state.players[pid]!;
    const goti = getGotiStyle(lp.slotIndex);
    const isTurn = state.phase === "playing" && visualTurnId === pid;
    const isOffline = Boolean(pl && !pl.connected && !pl.isBot);
    const displayName = pid === viewerId ? "You" : pl?.name ?? pid;
    const isInteractivePod =
      isTurn && pid === viewerId && canTapRollNow;
    const isSpeaking = voiceSpeakingIds.includes(pid);
    const voiceState = resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds);

    return (
      <div
        key={pid}
        role={isInteractivePod ? "button" : undefined}
        tabIndex={isInteractivePod ? 0 : undefined}
        aria-label={isInteractivePod ? "Tap pod to roll dice" : undefined}
        onPointerDown={
          isInteractivePod
            ? (e) => {
                e.preventDefault();
                triggerRoll();
              }
            : undefined
        }
        onKeyDown={
          isInteractivePod
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  triggerRoll();
                }
              }
            : undefined
        }
        style={
          {
            "--player-color": goti.fill,
            willChange: "transform"
          } as React.CSSProperties
        }
        className={`flex items-center gap-2 rounded-2xl px-1.5 py-1 transition-[opacity,transform,box-shadow] duration-500 ease-out ${
          side === "right" ? "flex-row-reverse justify-self-end" : "justify-self-start"
        } ${
          isTurn
            ? "scale-[1.04] opacity-100"
            : isOffline
              ? "opacity-30 grayscale"
              : "opacity-45"
        } ${isInteractivePod ? "cursor-pointer touch-manipulation active:scale-95" : ""}`}
      >
        {/* Profile Column: Avatar + Integrated Color Nameplate & Timer Bar */}
        <div className="flex flex-col items-center gap-1">
          <div className="relative">
            <img
              src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
              alt={displayName}
              style={{ borderColor: isSpeaking ? "#19E58B" : goti.fill }}
              className={`rounded-[11px] border-2 object-cover shadow-md transition-shadow ${
                compact ? "h-10 w-10" : "h-11 w-11"
              } ${isSpeaking ? "ring-2 ring-[#19E58B]/80 shadow-[0_0_12px_rgba(25,229,139,0.85)]" : ""}`}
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
            <span
              style={{
                backgroundColor: goti.fill,
                color: goti.textOnFill
              }}
              className="absolute -bottom-1 -right-1 rounded-full border border-white/60 px-1 text-[8px] font-black leading-tight shadow"
            >
              {goti.symbol}
              {lp.finishedCount}/{state.config.tokensPerPlayer}
            </span>
          </div>

          {/* Integrated Solid/Timer Color Pill */}
          <div className="relative grid h-[18px] w-[62px] place-items-center overflow-hidden rounded-full bg-black/45 shadow-inner ring-1 ring-white/15">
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
              className="relative z-10 max-w-[54px] truncate px-1 text-[10px] font-extrabold leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]"
            >
              {displayName}
            </span>
          </div>
        </div>

        {/* Recessed Dice Slot — active dice renders ONLY inside the active player's slot */}
        <div
          style={{
            boxShadow: isTurn
              ? `inset 0 2px 5px rgba(0,0,0,0.45), 0 0 12px ${goti.fill}55`
              : "inset 0 2px 6px rgba(0,0,0,0.5)"
          }}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-[13px] border border-white/10 bg-black/30"
        >
          {isTurn ? (
            <MiniDie3D
              value={diceDisplayFace}
              size="md"
              playerColor={activeGotiColor}
              lifecycle={diceLifecycle}
              spinCount={diceSpinCount}
              glow={isInteractivePod || diceLifecycle === "rolled-six"}
            />
          ) : (
            <span
              style={{ borderColor: `${goti.fill}44` }}
              className="h-5 w-5 rounded-md border border-dashed opacity-35"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Mirrored Corner Pods */}
      <div className="relative z-20 mx-auto grid w-full max-w-[540px] grid-cols-2 items-center px-2 pt-1">
        {state.armCount === 4 ? (
          <>
            {renderCornerPod(armToPlayer.get(0), "left")}
            {renderCornerPod(armToPlayer.get(1), "right")}
          </>
        ) : (
          <>
            {renderCornerPod(armToPlayer.get(4), "left")}
            {renderCornerPod(armToPlayer.get(1), "right")}
          </>
        )}
      </div>

      {/* Center 3D Glassy Ludo Board */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-1.5 py-0.5">
        <div
          style={{
            width: "min(96vw, 540px, 52dvh)",
            backgroundColor: boardTheme.boardFrameBg,
            borderColor: boardTheme.boardFrameBorder,
            boxShadow: boardTheme.boardFrameGlow
          }}
          className={`gm-board-contain relative aspect-square shrink-0 overflow-hidden rounded-[26px] border-2 p-1 transition-[background-color,border-color] duration-300 ${
            boardShake ? "gm-board-shake" : ""
          }`}
        >
          {animBanner && (
            <div className="pointer-events-none absolute left-1/2 top-2.5 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#FFD43B]/70 bg-[#170B2B]/92 px-3 py-0.5 text-[11px] font-extrabold text-[#FFD43B] shadow-lg">
              {animBanner}
            </div>
          )}

          {/* Center Dice Roll Spotlight — makes every player's 1.65s roll clearly visible */}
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
                    {diceIsRolling ? "Rolling..." : `Rolled ${diceDisplayFace}!`}
                  </p>
                </div>
                <MiniDie3D
                  value={diceDisplayFace}
                  size="lg"
                  playerColor={getGotiStyle(state.players[rollSpotlightId]!.slotIndex).fill}
                  lifecycle={diceLifecycle}
                  spinCount={diceSpinCount}
                  glow
                />
              </div>
            )}

          <LudoStaticBoard
            armCount={state.armCount}
            armShift={armShift}
            outerLength={state.outerLength}
            safeOuterIndices={state.safeOuterIndices}
            quadSlots={quadSlots}
            armToSlotEntries={armToSlotEntries}
            boardTheme={boardTheme}
          />

          {/* Single GPU Step Flash Overlay (zero per-step state updates) */}
          <div className="pointer-events-none absolute inset-1 overflow-hidden rounded-[20px]">
            <div
              ref={flashElRef}
              style={{
                width: `${100 / 15}%`,
                height: `${100 / 15}%`,
                opacity: 0,
                willChange: "transform, opacity"
              }}
              className="rounded-md bg-white"
            />
          </div>

          {/* Target Destination Preview Rings */}
          {landingTargets.map((target) => (
            <div
              key={`target_${target.tokenIndex}`}
              style={{
                transform: `translate3d(${target.x}%, ${target.y}%, 0)`,
                zIndex: 12
              }}
              className="pointer-events-none absolute inset-0"
            >
              <button
                type="button"
                aria-label={`Move token ${target.tokenIndex + 1} to highlighted square`}
                onClick={() => handleMoveToken(target.tokenIndex)}
                style={{ transform: "translate(-50%, -50%)" }}
                className={`pointer-events-auto absolute left-0 top-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-transform duration-200 hover:scale-110 active:scale-95 ${
                  target.isCapture
                    ? "animate-pulse border-2 border-[#FF304D] bg-[#FF304D]/25 shadow-[0_0_12px_rgba(255,48,77,0.85)]"
                    : target.isFinish
                      ? "animate-pulse border-2 border-[#19E58B] bg-[#19E58B]/25 shadow-[0_0_12px_rgba(25,229,139,0.85)]"
                      : "animate-pulse border-2 border-dashed border-[#FFD43B] bg-[#FFD43B]/20 shadow-[0_0_10px_rgba(255,212,59,0.75)]"
                } ${target.emphasized ? "scale-110" : "scale-95 opacity-90"}`}
              >
                <span
                  className={`rounded-full px-1 text-[8px] font-black leading-none ${
                    target.isCapture
                      ? "bg-[#FF304D] text-white"
                      : target.isFinish
                        ? "bg-[#19E58B] text-[#052918]"
                        : "bg-[#FFD43B] text-[#170B2B]"
                  }`}
                >
                  {target.isCapture ? "HIT" : target.isFinish ? "WIN" : `#${target.tokenIndex + 1}`}
                </span>
              </button>
            </div>
          ))}

          {/* GPU-Composited 3D Goti Layer (translate3d only — zero top/left thrash) */}
          {allTokens.map((t) => {
            const sameSpot = allTokens.filter(
              (other) => Math.abs(other.x - t.x) < 1 && Math.abs(other.y - t.y) < 1
            );
            const posIdx = sameSpot.indexOf(t);
            const dx = !t.activeAnim && sameSpot.length > 1 ? ((posIdx % 2) - 0.5) * 2.8 : 0;
            const dy =
              !t.activeAnim && sameSpot.length > 1 ? (Math.floor(posIdx / 2) - 0.5) * 2.8 : 0;

            const tokenKey = `${t.playerId}_${t.tokenIndex}`;
            return (
              <div
                key={tokenKey}
                ref={(el) => {
                  if (el) tokenElsRef.current.set(tokenKey, el);
                  else tokenElsRef.current.delete(tokenKey);
                }}
                style={{
                  transform: `translate3d(${t.x + dx}%, ${t.y + dy}%, 0)`,
                  zIndex: t.activeAnim ? 36 : t.legal ? 30 : t.returning ? 25 : 15,
                  transition: t.activeAnim
                    ? "none"
                    : t.returning
                      ? "transform 340ms ease-out"
                      : "transform 160ms ease-out",
                  willChange: "transform"
                }}
                className="pointer-events-none absolute inset-0"
              >
                <div
                  ref={(el) => {
                    if (el) tokenHopElsRef.current.set(tokenKey, el);
                    else tokenHopElsRef.current.delete(tokenKey);
                  }}
                  style={{ transform: "translate3d(-50%, -52%, 0)" }}
                  onMouseEnter={t.legal ? () => setHoveredTokenIndex(t.tokenIndex) : undefined}
                  onMouseLeave={t.legal ? () => setHoveredTokenIndex(null) : undefined}
                  className="pointer-events-auto absolute left-0 top-0"
                >
                  <GotiToken
                    slotIndex={t.slotIndex}
                    size={state.armCount === 5 ? "xs" : "sm"}
                    highlight={t.legal}
                    activeGlow={t.activeAnim}
                    onClick={t.legal ? () => handleMoveToken(t.tokenIndex) : undefined}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Mirrored Corner Pods */}
      <div
        className={`relative z-20 mx-auto grid w-full max-w-[540px] items-center px-2 pb-1 ${
          state.armCount === 5 ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        {state.armCount === 4 ? (
          <>
            {renderCornerPod(armToPlayer.get(3), "left")}
            {renderCornerPod(armToPlayer.get(2), "right")}
          </>
        ) : (
          <>
            {renderCornerPod(armToPlayer.get(3), "left", true)}
            {renderCornerPod(armToPlayer.get(0), "left", true)}
            {renderCornerPod(armToPlayer.get(2), "right", true)}
          </>
        )}
      </div>

      {/* Compact Footer Dock: Status / Choice Pills + Reactions + Chat */}
      <div className="relative z-20 flex flex-col items-center gap-1.5 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-3 pb-2.5 pt-0.5">
        {!isAnimating &&
        !diceIsRolling &&
        isMyTurn &&
        state.turnStep === "awaiting_move" &&
        state.legalTokenIndices.length > 1 ? (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-full bg-[#FFD43B] px-2.5 py-1 font-display text-[11px] font-black text-[#170B2B] shadow">
              Rolled {state.diceValue}
            </span>
            {state.legalTokenIndices.map((tokIdx) => {
              const myLP = state.players[viewerId]!;
              const prog = myLP.tokens[tokIdx]!.progress;
              return (
                <button
                  key={tokIdx}
                  type="button"
                  onMouseEnter={() => setHoveredTokenIndex(tokIdx)}
                  onMouseLeave={() => setHoveredTokenIndex(null)}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleMoveToken(tokIdx);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleMoveToken(tokIdx);
                    }
                  }}
                  className="inline-flex cursor-pointer touch-manipulation items-center gap-1 rounded-full border border-[#FFD43B] bg-[#34145B]/95 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-md active:scale-95"
                >
                  <GotiToken slotIndex={myLP.slotIndex} size="xs" variant="badge" />
                  <span>
                    #{tokIdx + 1} ({prog === -1 ? "Spawn" : `Step ${prog}`})
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          (animBanner || state.lastEvent) && (
            <p className="rounded-full bg-[#34145B]/80 px-3 py-0.5 text-center text-[10.5px] font-bold text-[#D8C9EA]">
              {animBanner ?? state.lastEvent}
            </p>
          )
        )}
      </div>

      <GameResultModal
        open={!isAnimating && (state.phase === "round_over" || state.phase === "match_over")}
        title={state.phase === "match_over" ? "Ludo Champion!" : "Round Complete!"}
        winnerName={winnerPlayer?.name ?? "Winner"}
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl)
            : null
        }
        subtitle={state.lastEvent ?? "All gotis reached home!"}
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
