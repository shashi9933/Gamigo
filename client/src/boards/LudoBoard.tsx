import { useLayoutEffect, useRef, useState } from "react";
import { Crown, MessageCircle, Star } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { getGotiStyle } from "@shared/games/gotiPalette";
import type { LudoPublicState } from "@shared/games/ludo/types";
import { playSound, triggerHaptic } from "../utils/sound";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { Dice3D, MiniDie3D } from "../components/gameplay/shared/Dice3D";
import { GotiToken } from "../components/gameplay/shared/GotiToken";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";

interface LudoBoardProps {
  state: LudoPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  unreadChat?: boolean;
  onOpenChat?: () => void;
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

    // 5 cells along arm a's outgoing side + 6 up next arm + tip + corner = 13 steps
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

    // Home column (5 steps inward into center)
    const hCol: [number, number][] = [];
    for (let h = 0; h < 5; h++) {
      hCol.push(polarToPct(baseAngle, 39 - h * 6));
    }
    homeCols.push(hCol);

    // Yard token slots between arms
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

interface TokenAnimOverride {
  progress: number;
  hopping?: boolean;
  returning?: boolean;
  active?: boolean;
}

export function LudoBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  unreadChat = false,
  onOpenChat,
  sendGameAction,
  send
}: LudoBoardProps) {
  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;

  const [overrides, setOverrides] = useState<Record<string, TokenAnimOverride>>({});
  const [isAnimating, setIsAnimating] = useState(false);
  const [animBanner, setAnimBanner] = useState<string | null>(null);
  const completedSeqRef = useRef<number>(state.lastMove?.seq ?? 0);
  const roundRef = useRef<number>(state.roundNumber);
  const timersRef = useRef<number[]>([]);
  const metaRef = useRef({ players, viewerId, lastMove: state.lastMove });
  metaRef.current = { players, viewerId, lastMove: state.lastMove };

  const lastMoveSeq = state.lastMove?.seq ?? 0;

  useLayoutEffect(() => {
    const move = metaRef.current.lastMove;
    if (roundRef.current !== state.roundNumber || !move) {
      roundRef.current = state.roundNumber;
      completedSeqRef.current = move?.seq ?? 0;
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
      setOverrides({});
      setIsAnimating(false);
      setAnimBanner(null);
      return;
    }

    if (move.seq <= completedSeqRef.current) return;

    let finished = false;
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];

    const path =
      move.pathProgresses.length > 0 ? move.pathProgresses : [move.toProgress];
    const moverKey = `${move.playerId}_${move.tokenIndex}`;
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

    setOverrides(initial);
    setIsAnimating(true);
    setAnimBanner(
      move.fromProgress === -1
        ? `${moverName} entered the board`
        : `${moverName} moving ${path.length} step${path.length > 1 ? "s" : ""}`
    );

    const STEP_MS = 230;
    const sched = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    path.forEach((prog, stepIdx) => {
      const at = 35 + stepIdx * STEP_MS;
      sched(() => {
        playSound("tile");
        setOverrides((prev) => ({
          ...prev,
          [moverKey]: { progress: prog, hopping: true, active: true }
        }));
        sched(() => {
          setOverrides((prev) => {
            const cur = prev[moverKey];
            if (!cur) return prev;
            return {
              ...prev,
              [moverKey]: { ...cur, hopping: false }
            };
          });
        }, 135);
      }, at);
    });

    const landTime = 35 + path.length * STEP_MS + 110;

    if (move.captures.length > 0) {
      sched(() => {
        playSound("uno");
        setAnimBanner(`Captured opponent goti!`);
        setOverrides((prev) => {
          const next = { ...prev };
          for (const cap of move.captures) {
            next[`${cap.playerId}_${cap.tokenIndex}`] = {
              progress: cap.fromProgress,
              hopping: true,
              returning: true
            };
          }
          return next;
        });
      }, landTime);

      sched(() => {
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
      }, landTime + 170);

      sched(() => {
        finished = true;
        completedSeqRef.current = move.seq;
        setOverrides({});
        setIsAnimating(false);
        setAnimBanner(null);
      }, landTime + 680);
    } else {
      sched(() => {
        finished = true;
        completedSeqRef.current = move.seq;
        setOverrides({});
        setIsAnimating(false);
        setAnimBanner(null);
      }, landTime + 90);
    }

    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
      if (!finished && metaRef.current.lastMove && metaRef.current.lastMove.seq !== move.seq) {
        completedSeqRef.current = move.seq;
      }
    };
  }, [lastMoveSeq, state.roundNumber]);

  const armToSlot = new Map<number, number>();
  for (const pid of state.playerOrder) {
    const lp = state.players[pid]!;
    armToSlot.set(lp.armIndex, lp.slotIndex);
  }

  const getTokenPositionPct = (
    armIndex: number,
    progress: number,
    tokenIndex: number
  ): [number, number] => {
    if (state.armCount === 4) {
      if (progress === -1) {
        const pt = YARD_CENTERS_15X15[armIndex]?.[tokenIndex] ?? [2, 2];
        return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
      }
      if (progress >= state.homeFinishProgress) {
        const offsets = [
          [-2.2, -2.2],
          [2.2, -2.2],
          [-2.2, 2.2],
          [2.2, 2.2]
        ];
        const off = offsets[armIndex] ?? [0, 0];
        return [50 + off[0]!, 50 + off[1]!];
      }
      if (progress > state.outerLength - 2) {
        const homeIdx = progress - (state.outerLength - 1);
        const pt = HOME_COLS_15X15[armIndex]?.[homeIdx] ?? [7, 7];
        return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
      }
      const outer = (armIndex * 13 + progress) % state.outerLength;
      const pt = OUTER_15X15[outer] ?? [7, 7];
      return [((pt[0] + 0.5) / 15) * 100, ((pt[1] + 0.5) / 15) * 100];
    }

    // 5-Arm Star Geometry
    if (progress === -1) {
      return GEOM_5ARM.yards[armIndex]?.[tokenIndex] ?? [50, 50];
    }
    if (progress >= state.homeFinishProgress) {
      return polarToPct(-90 + armIndex * 72, 6);
    }
    if (progress > state.outerLength - 2) {
      const homeIdx = progress - (state.outerLength - 1);
      return GEOM_5ARM.homeCols[armIndex]?.[homeIdx] ?? [50, 50];
    }
    const outer = (armIndex * 13 + progress) % state.outerLength;
    return GEOM_5ARM.outer[outer] ?? [50, 50];
  };

  // Group tokens sharing exact coordinates so they fan slightly without overlapping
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

  const handleRoll = () => {
    playSound("tile");
    triggerHaptic(16);
    sendGameAction({ type: "roll_dice" });
  };

  const handleMoveToken = (tokenIndex: number) => {
    playSound("card");
    triggerHaptic(18);
    sendGameAction({ type: "move_token", tokenIndex });
  };

  const winnerId = state.roundWinnerId ?? state.matchWinnerId;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const topSeats = state.playerOrder.slice(0, 2);
  const bottomSeats = state.playerOrder.slice(2);

  const renderPlayerCard = (pid: string, compact = false) => {
    const pl = players.find((p) => p.id === pid);
    const lp = state.players[pid]!;
    const goti = getGotiStyle(lp.slotIndex);
    const isTurn = state.phase === "playing" && currentTurnId === pid;
    const isWinner = winnerId === pid;
    const isOffline = Boolean(pl && !pl.connected && !pl.isBot);
    const displayName = pid === viewerId ? "You" : pl?.name ?? pid;

    return (
      <div
        key={pid}
        style={{
          borderColor: isTurn ? "#FFD43B" : `${goti.fill}CC`,
          boxShadow: isTurn
            ? "0 0 18px rgba(255, 212, 59, 0.42), inset 0 1px 1px rgba(255,255,255,0.22)"
            : `0 6px 14px rgba(0,0,0,0.45), 0 0 10px ${goti.fill}33, inset 0 1px 1px rgba(255,255,255,0.16)`
        }}
        className={`relative flex items-center justify-between gap-2 overflow-hidden rounded-[18px] border-[1.5px] bg-[#210D3E]/85 backdrop-blur-md transition-all ${
          compact ? "px-2 py-1.5" : "px-2.5 py-1.5"
        } ${isOffline ? "opacity-55 grayscale" : ""}`}
      >
        {/* Subtle team gradient glow */}
        <span
          aria-hidden="true"
          style={{
            background: `linear-gradient(125deg, ${goti.fill}2A 0%, transparent 65%)`
          }}
          className="pointer-events-none absolute inset-0"
        />

        <div className="relative z-10 flex min-w-0 items-center gap-2">
          <div className="relative shrink-0">
            <img
              src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
              alt={displayName}
              style={{
                borderColor: isWinner || isTurn ? "#FFD43B" : goti.fill
              }}
              className={`rounded-xl border-2 object-cover shadow ${
                compact ? "h-8 w-8" : "h-9 w-9"
              }`}
            />
            {isTurn && (
              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-ping rounded-full bg-[#FFD43B]" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-[11px] font-extrabold leading-tight text-white">
              {displayName}
            </p>
            <div className="mt-0.5 flex items-center gap-1">
              <span
                style={{
                  backgroundColor: goti.fill,
                  color: goti.textOnFill
                }}
                className="rounded-full px-1.5 py-[0.5px] text-[8.5px] font-black leading-tight shadow"
              >
                {goti.symbol} {lp.finishedCount}/{state.config.tokensPerPlayer}
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 shrink-0">
          <MiniDie3D
            value={isTurn && state.diceValue ? state.diceValue : ((lp.slotIndex % 6) + 1)}
            tintHex={isTurn && state.diceValue ? undefined : goti.fill}
            size="sm"
            glow={isTurn}
          />
        </div>
      </div>
    );
  };

  const yardQuadrants: { arm: number; left: string; top: string; qx: number; qy: number }[] = [
    { arm: 0, left: "0%", top: "0%", qx: 0, qy: 0 },
    { arm: 1, left: "60%", top: "0%", qx: 9, qy: 0 },
    { arm: 2, left: "60%", top: "60%", qx: 9, qy: 9 },
    { arm: 3, left: "0%", top: "60%", qx: 0, qy: 9 }
  ];

  const homeTriangles = [
    { arm: 0, points: "0,0 50,50 0,100" },
    { arm: 1, points: "0,0 100,0 50,50" },
    { arm: 2, points: "100,0 100,100 50,50" },
    { arm: 3, points: "0,100 100,100 50,50" }
  ];

  return (
    <div className="relative flex flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#170B2B]">
      <img
        src="/assets/backgrounds/uno-lounge-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-28"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(148,46,255,0.22),transparent_60%),linear-gradient(to_bottom,rgba(23,11,43,0.88),rgba(20,7,36,0.96))]"
      />

      {/* Top Glassy Player Row */}
      <div className="relative z-20 mx-auto grid w-full max-w-[540px] grid-cols-2 gap-2 px-2 pt-1.5">
        {topSeats.map((pid) => renderPlayerCard(pid))}
      </div>

      {/* Center 3D Glassy Ludo Board */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-1.5 py-1">
        <div
          style={{
            width:
              bottomSeats.length > 0
                ? "min(96vw, 540px, 53dvh)"
                : "min(96vw, 560px, 60dvh)",
            boxShadow:
              "0 18px 44px rgba(0,0,0,0.72), 0 0 28px rgba(148, 46, 255, 0.25), inset 0 1.5px 2px rgba(255,255,255,0.22)"
          }}
          className="relative aspect-square shrink-0 overflow-hidden rounded-[26px] border-2 border-[#BD83FF]/50 bg-[#1B0936]/95 p-1"
        >
          {animBanner && (
            <div className="pointer-events-none absolute left-1/2 top-2.5 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#FFD43B]/70 bg-[#170B2B]/92 px-3.5 py-1 text-[11px] font-extrabold text-[#FFD43B] shadow-lg backdrop-blur-md">
              {animBanner}
            </div>
          )}
          {state.armCount === 4 ? (
            <div className="relative h-full w-full overflow-hidden rounded-[20px]">
              {/* 15x15 3D Beveled Track & Home Grid */}
              <div className="grid h-full w-full grid-cols-15 grid-rows-15 gap-[1.5px] bg-[#120624]/90 p-[1px]">
                {Array.from({ length: 225 }).map((_, idx) => {
                  const row = Math.floor(idx / 15);
                  const col = idx % 15;

                  // Yard Quadrants & Center 3x3 rendered by dedicated 3D beveled overlays below
                  if (
                    (col < 6 && row < 6) ||
                    (col > 8 && row < 6) ||
                    (col > 8 && row > 8) ||
                    (col < 6 && row > 8) ||
                    (col >= 6 && col <= 8 && row >= 6 && row <= 8)
                  ) {
                    return <div key={idx} className="pointer-events-none" />;
                  }

                  // Check Home Columns
                  let homeArm: number | null = null;
                  HOME_COLS_15X15.forEach((cells, armIdx) => {
                    if (cells.some(([c, r]) => c === col && r === row)) homeArm = armIdx;
                  });
                  if (homeArm !== null) {
                    const slot = armToSlot.get(homeArm);
                    const style = slot !== undefined ? getGotiStyle(slot) : null;
                    return (
                      <div
                        key={idx}
                        style={{
                          background: style
                            ? `linear-gradient(155deg, ${style.border}55 0%, ${style.fill} 45%, #14072488 125%)`
                            : "linear-gradient(160deg, #5A2899, #2D1055)",
                          boxShadow:
                            "inset 0 1px 1px rgba(255,255,255,0.45), 0 1px 2px rgba(0,0,0,0.45)"
                        }}
                        className="rounded-[4px] border border-white/25"
                      />
                    );
                  }

                  // Outer Track + Start/Safe Stars
                  const outerIdx = OUTER_15X15.findIndex(
                    ([c, r]) => c === col && r === row
                  );
                  const isStartArm = outerIdx % 13 === 0 ? Math.floor(outerIdx / 13) : null;
                  const startSlot =
                    isStartArm !== null ? armToSlot.get(isStartArm) : undefined;
                  const startStyle =
                    startSlot !== undefined ? getGotiStyle(startSlot) : null;
                  const isSafe =
                    outerIdx !== -1 && state.safeOuterIndices.includes(outerIdx);

                  return (
                    <div
                      key={idx}
                      style={{
                        background: startStyle
                          ? `linear-gradient(155deg, ${startStyle.border}55 0%, ${startStyle.fill} 48%, #14072488 125%)`
                          : "linear-gradient(165deg, rgba(83, 40, 140, 0.85) 0%, rgba(40, 16, 74, 0.95) 100%)",
                        boxShadow:
                          "inset 0 1px 1px rgba(255,255,255,0.28), 0 1px 3px rgba(0,0,0,0.45)"
                      }}
                      className="flex items-center justify-center rounded-[4px] border border-white/15"
                    >
                      {isSafe && (
                        <Star
                          style={{
                            filter: "drop-shadow(0 0 5px rgba(255, 212, 59, 0.95))"
                          }}
                          className="h-3 w-3 fill-[#FFD43B] text-[#FFE885]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 4 Sculpted 3D Glassy Beveled Yard Dishes */}
              {yardQuadrants.map(({ arm, left, top, qx, qy }) => {
                const slot = armToSlot.get(arm);
                const style = slot !== undefined ? getGotiStyle(slot) : null;
                const fill = style?.fill ?? "#4A237E";
                const border = style?.border ?? "#BD83FF";
                const slots = YARD_CENTERS_15X15[arm] ?? [];

                return (
                  <div
                    key={`yard_${arm}`}
                    style={{
                      left,
                      top,
                      width: "40%",
                      height: "40%"
                    }}
                    className="pointer-events-none absolute p-[2.5%]"
                  >
                    <div
                      style={{
                        background: `linear-gradient(145deg, ${border}77 0%, ${fill} 38%, #15072A 135%)`,
                        boxShadow: `inset 0 2px 3px rgba(255,255,255,0.5), inset 0 -3px 6px rgba(0,0,0,0.45), 0 6px 14px rgba(0,0,0,0.55)`
                      }}
                      className="relative h-full w-full rounded-[16px] border border-white/35 p-[11%]"
                    >
                      {/* Inner recessed glassy tray */}
                      <div
                        style={{
                          background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.16), rgba(16,6,34,0.52))`,
                          boxShadow:
                            "inset 0 4px 10px rgba(0,0,0,0.55), 0 1px 1px rgba(255,255,255,0.28)"
                        }}
                        className="relative h-full w-full rounded-[12px] border border-white/20"
                      />

                      {/* 4 Sunken Circular Goti Sockets aligned exactly with YARD_CENTERS_15X15 */}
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
                                "radial-gradient(circle at 50% 60%, rgba(15,6,30,0.88), rgba(0,0,0,0.55))",
                              boxShadow:
                                "inset 0 3px 6px rgba(0,0,0,0.75), 0 1px 2px rgba(255,255,255,0.25)"
                            }}
                            className="absolute h-[23%] w-[23%] rounded-full border-[1.5px]"
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* 3D Glossy Diagonal Center Crown Goal */}
              <div
                style={{
                  left: "40%",
                  top: "40%",
                  width: "20%",
                  height: "20%",
                  boxShadow:
                    "0 0 18px rgba(255, 212, 59, 0.42), inset 0 1.5px 2px rgba(255,255,255,0.65)"
                }}
                className="pointer-events-none absolute overflow-hidden rounded-[12px] border-2 border-white/55"
              >
                <svg viewBox="0 0 100 100" className="h-full w-full">
                  {homeTriangles.map((tri) => {
                    const slot = armToSlot.get(tri.arm);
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
                    fill="#1D0B38"
                    stroke="#FFD43B"
                    strokeWidth="3"
                  />
                </svg>
                <Crown className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 fill-[#FFD43B] text-[#FFE885] drop-shadow-[0_0_6px_rgba(255,212,59,0.9)]" />
              </div>
            </div>
          ) : (
            /* 5-Arm 3D Glassy Star Board for 5 Players */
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
                const style = isStart
                  ? getGotiStyle(armToSlot.get(armIdx) ?? armIdx)
                  : null;
                const isSafe = state.safeOuterIndices.includes(oIdx);
                return (
                  <g key={`o_${oIdx}`}>
                    <circle
                      cx={x}
                      cy={y}
                      r="2.45"
                      fill={style ? style.fill : "#3D186E"}
                      stroke={isSafe ? "#FFD43B" : "rgba(255,255,255,0.4)"}
                      strokeWidth={isSafe ? "0.7" : "0.35"}
                    />
                  </g>
                );
              })}

              <circle
                cx="50"
                cy="50"
                r="7.8"
                fill="#1D0B38"
                stroke="#FFD43B"
                strokeWidth="0.9"
              />
              <text x="50" y="52.4" textAnchor="middle" fontSize="6" fill="#FFD43B">
                👑
              </text>
            </svg>
          )}

          {/* Render Interactive 3D Sculpted Goti Tokens */}
          {allTokens.map((t) => {
            const sameSpot = allTokens.filter(
              (other) => Math.abs(other.x - t.x) < 1 && Math.abs(other.y - t.y) < 1
            );
            const posIdx = sameSpot.indexOf(t);
            const dx = !t.activeAnim && sameSpot.length > 1 ? ((posIdx % 2) - 0.5) * 2.8 : 0;
            const dy =
              !t.activeAnim && sameSpot.length > 1 ? (Math.floor(posIdx / 2) - 0.5) * 2.8 : 0;

            return (
              <div
                key={`${t.playerId}_${t.tokenIndex}`}
                style={{
                  left: `${t.x + dx}%`,
                  top: `${t.y + dy}%`,
                  transform: t.hopping
                    ? "translate(-50%, -70%) scale(1.26)"
                    : t.activeAnim
                      ? "translate(-50%, -52%) scale(1.1)"
                      : "translate(-50%, -52%) scale(1)",
                  zIndex: t.activeAnim ? 36 : t.legal ? 30 : t.returning ? 25 : 15,
                  transitionProperty: "left, top, transform",
                  transitionDuration: t.returning ? "460ms" : "210ms",
                  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"
                }}
                className="absolute will-change-[left,top,transform]"
              >
                <GotiToken
                  slotIndex={t.slotIndex}
                  size={state.armCount === 5 ? "xs" : "sm"}
                  highlight={t.legal}
                  activeGlow={t.activeAnim}
                  onClick={t.legal ? () => handleMoveToken(t.tokenIndex) : undefined}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Glassy Player Row (for 3–5 players) */}
      {bottomSeats.length > 0 && (
        <div
          className={`relative z-20 mx-auto grid w-full max-w-[540px] gap-2 px-2 pb-1 ${
            bottomSeats.length >= 3 ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          {bottomSeats.map((pid) => renderPlayerCard(pid, bottomSeats.length >= 3))}
        </div>
      )}

      {/* Bottom Roll / Pick Controls + Glassy Reaction/Chat Dock */}
      <div className="relative z-20 flex flex-col items-center gap-1.5 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-3 pb-2.5 pt-1">
        {(animBanner || state.lastEvent) && (
          <p className="rounded-full bg-[#34145B]/85 px-3 py-0.5 text-center text-[10.5px] font-bold text-[#D8C9EA]">
            {animBanner ?? state.lastEvent}
          </p>
        )}

        {!isAnimating && isMyTurn && state.turnStep === "awaiting_move" ? (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-full bg-[#FFD43B] px-3 py-1.5 font-display text-xs font-black text-[#170B2B] shadow">
              Rolled {state.diceValue}
            </span>
            {state.legalTokenIndices.map((tokIdx) => {
              const myLP = state.players[viewerId]!;
              const prog = myLP.tokens[tokIdx]!.progress;
              return (
                <button
                  key={tokIdx}
                  type="button"
                  onClick={() => handleMoveToken(tokIdx)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#FFD43B] bg-[#34145B]/90 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-md backdrop-blur active:scale-95"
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
          <Dice3D
            value={state.diceValue}
            rollSeq={state.rollSeq}
            canRoll={isMyTurn && state.turnStep === "awaiting_roll"}
            isBusy={isAnimating}
            onRoll={handleRoll}
          />
        )}

        {/* Quick Reaction & Chat Pill Bar */}
        <div className="flex items-center gap-1.5 rounded-full border border-[#BD83FF]/30 bg-[#230E44]/85 px-2.5 py-1 shadow-lg backdrop-blur-md">
          {["😎", "🦊", "🔥", "😂"].map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => send({ type: "reaction", emoji })}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-sm transition hover:bg-white/20 active:scale-90"
              aria-label={`React ${emoji}`}
            >
              {emoji}
            </button>
          ))}
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="relative ml-1 inline-flex items-center gap-1 rounded-full border border-[#BD83FF]/45 bg-[#3D1A6E] px-2.5 py-1 text-[11px] font-extrabold text-white active:scale-95"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#BD83FF]" />
              <span>Chat</span>
              {unreadChat && (
                <span className="h-2 w-2 rounded-full bg-[#FF304D]" />
              )}
            </button>
          )}
        </div>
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
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
