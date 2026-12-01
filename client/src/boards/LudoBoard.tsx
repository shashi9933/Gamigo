import { Crown, Star } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { getGotiStyle } from "@shared/games/gotiPalette";
import type { LudoPublicState } from "@shared/games/ludo/types";
import { playSound, triggerHaptic } from "../utils/sound";
import { GamePlayerAvatar } from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { Dice3D } from "../components/gameplay/shared/Dice3D";
import { GotiToken } from "../components/gameplay/shared/GotiToken";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";

interface LudoBoardProps {
  state: LudoPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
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

export function LudoBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  sendGameAction,
  send
}: LudoBoardProps) {
  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;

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
  }[] = [];

  for (const pid of state.playerOrder) {
    const lp = state.players[pid]!;
    lp.tokens.forEach((tok) => {
      const [x, y] = getTokenPositionPct(lp.armIndex, tok.progress, tok.index);
      const legal =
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
        legal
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

  return (
    <div className="relative flex flex-1 flex-col justify-between overflow-hidden bg-[#170B2B]">
      <img
        src="/assets/backgrounds/uno-lounge-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#170B2B]/80 via-[#1E0C38]/55 to-[#140724]/95"
      />

      {/* Top Player Seats + Colorblind Goti Legend */}
      <div className="relative z-20 flex flex-wrap items-center justify-center gap-2.5 px-2 pt-1.5">
        {state.playerOrder.map((pid) => {
          const pl = players.find((p) => p.id === pid);
          const lp = state.players[pid]!;
          const goti = getGotiStyle(lp.slotIndex);
          const isTurn = state.phase === "playing" && currentTurnId === pid;
          return (
            <div key={pid} className="flex flex-col items-center">
              <GamePlayerAvatar
                name={pid === viewerId ? "You" : pl?.name ?? pid}
                avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
                isActive={isTurn}
                isWinner={winnerId === pid}
                isOffline={Boolean(pl && !pl.connected && !pl.isBot)}
                badgeText={`${lp.finishedCount}/${state.config.tokensPerPlayer}`}
                size="sm"
              />
              <span
                style={{
                  backgroundColor: goti.fill,
                  color: goti.textOnFill
                }}
                className="mt-0.5 rounded-full px-1.5 py-[1px] text-[9px] font-black shadow"
              >
                {goti.symbol} {goti.patternLabel}
              </span>
            </div>
          );
        })}
      </div>

      {/* Center Ludo Board */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-3 py-1">
        <div className="relative aspect-square w-full max-w-[360px] overflow-hidden rounded-[24px] border-2 border-[#BD83FF]/45 bg-[#230D40] shadow-[0_14px_34px_rgba(0,0,0,0.6)]">
          {state.armCount === 4 ? (
            <>
              {/* 15x15 Grid Background */}
              <div className="grid h-full w-full grid-cols-15 grid-rows-15">
                {Array.from({ length: 225 }).map((_, idx) => {
                  const row = Math.floor(idx / 15);
                  const col = idx % 15;

                  // Identify 4 Yard Quadrants (6x6)
                  let yardArm: number | null = null;
                  if (col < 6 && row < 6) yardArm = 0;
                  else if (col > 8 && row < 6) yardArm = 1;
                  else if (col > 8 && row > 8) yardArm = 2;
                  else if (col < 6 && row > 8) yardArm = 3;

                  if (yardArm !== null) {
                    const slot = armToSlot.get(yardArm);
                    const style = slot !== undefined ? getGotiStyle(slot) : null;
                    return (
                      <div
                        key={idx}
                        style={{
                          backgroundColor: style ? `${style.fill}44` : "rgba(255,255,255,0.05)"
                        }}
                        className="border-[0.5px] border-white/5"
                      />
                    );
                  }

                  // Center 3x3 Home
                  if (col >= 6 && col <= 8 && row >= 6 && row <= 8) {
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-center bg-[#FFD43B]/25"
                      >
                        {col === 7 && row === 7 && (
                          <Crown className="h-4 w-4 text-[#FFD43B]" />
                        )}
                      </div>
                    );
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
                          backgroundColor: style ? style.fill : "#421B70"
                        }}
                        className="border border-white/25 opacity-85"
                      />
                    );
                  }

                  // Check Outer Track + Start/Safe Stars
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
                        backgroundColor: startStyle
                          ? startStyle.fill
                          : "rgba(52, 20, 91, 0.85)"
                      }}
                      className="flex items-center justify-center border border-white/15"
                    >
                      {isSafe && (
                        <Star className="h-2.5 w-2.5 text-[#FFD43B] opacity-85" />
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* 5-Arm Star Board for 5 Players */
            <svg viewBox="0 0 100 100" className="h-full w-full">
              <circle cx="50" cy="50" r="48" fill="#1D0B38" stroke="#BD83FF" strokeWidth="0.8" />
              {GEOM_5ARM.yards.map((slots, armIdx) => {
                const slot = armToSlot.get(armIdx) ?? armIdx;
                const style = getGotiStyle(slot);
                const [cx, cy] = polarToPct(-90 + armIdx * 72 + 36, 35);
                return (
                  <g key={`y_${armIdx}`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="9.5"
                      fill={`${style.fill}40`}
                      stroke={style.fill}
                      strokeWidth="0.9"
                    />
                    {slots.map(([sx, sy], i) => (
                      <circle
                        key={i}
                        cx={sx}
                        cy={sy}
                        r="1.9"
                        fill="#170B2B"
                        stroke={style.border}
                        strokeWidth="0.4"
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
                    r="2.4"
                    fill={style.fill}
                    stroke="#FFFFFF"
                    strokeWidth="0.4"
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
                      r="2.35"
                      fill={style ? style.fill : "#34145B"}
                      stroke={isSafe ? "#FFD43B" : "rgba(255,255,255,0.35)"}
                      strokeWidth={isSafe ? "0.65" : "0.35"}
                    />
                  </g>
                );
              })}

              <circle cx="50" cy="50" r="7.5" fill="#FFD43B" opacity="0.25" stroke="#FFD43B" strokeWidth="0.8" />
              <text x="50" y="52.5" textAnchor="middle" fontSize="6" fill="#FFD43B">
                👑
              </text>
            </svg>
          )}

          {/* Render Interactive Goti Tokens */}
          {allTokens.map((t, idx) => {
            // Subtle offset if sharing cell
            const sameSpot = allTokens.filter(
              (other) => Math.abs(other.x - t.x) < 1 && Math.abs(other.y - t.y) < 1
            );
            const posIdx = sameSpot.indexOf(t);
            const dx = sameSpot.length > 1 ? ((posIdx % 2) - 0.5) * 2.8 : 0;
            const dy = sameSpot.length > 1 ? (Math.floor(posIdx / 2) - 0.5) * 2.8 : 0;

            return (
              <div
                key={`${t.playerId}_${t.tokenIndex}_${idx}`}
                style={{
                  left: `${t.x + dx}%`,
                  top: `${t.y + dy}%`,
                  transform: "translate(-50%, -50%)",
                  zIndex: t.legal ? 30 : 15
                }}
                className="absolute transition-all duration-200"
              >
                <GotiToken
                  slotIndex={t.slotIndex}
                  size={state.armCount === 5 ? "xs" : "sm"}
                  highlight={t.legal}
                  onClick={t.legal ? () => handleMoveToken(t.tokenIndex) : undefined}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Dice & Quick Token Controls */}
      <div className="relative z-20 flex flex-col items-center gap-2 bg-gradient-to-t from-[#140724] via-[#140724]/92 to-transparent px-3 pb-3 pt-1">
        {state.lastEvent && (
          <p className="rounded-full bg-[#34145B]/85 px-3 py-0.5 text-center text-[11px] font-bold text-[#D8C9EA]">
            {state.lastEvent}
          </p>
        )}

        {isMyTurn && state.turnStep === "awaiting_move" ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-xl bg-[#FFD43B] px-3 py-2 font-display text-sm font-black text-[#170B2B]">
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
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-[#FFD43B] bg-[#34145B] px-3 py-2 text-xs font-extrabold text-white shadow active:scale-95"
                >
                  <GotiToken slotIndex={myLP.slotIndex} size="xs" />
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
            canRoll={isMyTurn && state.turnStep === "awaiting_roll"}
            onRoll={handleRoll}
          />
        )}
      </div>

      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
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
