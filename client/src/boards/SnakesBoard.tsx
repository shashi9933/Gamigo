import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { getGotiStyle } from "@shared/games/gotiPalette";
import type { SnakesPublicState } from "@shared/games/snakes/types";
import { playSound, triggerHaptic } from "../utils/sound";
import { GamePlayerAvatar } from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { Dice3D } from "../components/gameplay/shared/Dice3D";
import { GotiToken } from "../components/gameplay/shared/GotiToken";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";

interface SnakesBoardProps {
  state: SnakesPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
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

export function SnakesBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  sendGameAction,
  send
}: SnakesBoardProps) {
  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;

  const side = Math.round(Math.sqrt(state.config.boardSize));
  const totalCells = side * side;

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

  const onBoardPlayers = state.playerOrder
    .map((pid) => state.players[pid]!)
    .filter((sp) => sp.position >= 1);

  const waitingAtGate = state.playerOrder
    .map((pid) => state.players[pid]!)
    .filter((sp) => sp.position === 0);

  const handleRoll = () => {
    playSound("tile");
    triggerHaptic(16);
    sendGameAction({ type: "roll_dice" });
  };

  const winnerId = state.roundWinnerId ?? state.matchWinnerId;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex flex-1 flex-col justify-between overflow-hidden bg-[#170B2B]">
      <img
        src="/assets/backgrounds/uno-lounge-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-28"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#170B2B]/80 via-[#220B3D]/55 to-[#140724]/95"
      />

      {/* Top Player Strip + Colorblind Goti Legend */}
      <div className="relative z-20 flex flex-wrap items-center justify-center gap-2.5 px-2 pt-1.5">
        {state.playerOrder.map((pid) => {
          const pl = players.find((p) => p.id === pid);
          const sp = state.players[pid]!;
          const goti = getGotiStyle(sp.slotIndex);
          const isTurn = state.phase === "playing" && currentTurnId === pid;

          return (
            <div key={pid} className="flex flex-col items-center">
              <GamePlayerAvatar
                name={pid === viewerId ? "You" : pl?.name ?? pid}
                avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
                isActive={isTurn}
                isWinner={winnerId === pid}
                isOffline={Boolean(pl && !pl.connected && !pl.isBot)}
                badgeText={sp.hasShield ? "🛡" : sp.position}
                size="sm"
              />
              <span
                style={{
                  backgroundColor: goti.fill,
                  color: goti.textOnFill
                }}
                className="mt-0.5 rounded-full px-1.5 py-[1px] text-[9px] font-black shadow"
              >
                {goti.symbol} Sq {sp.position}
              </span>
            </div>
          );
        })}
      </div>

      {/* Center Snakes & Ladders Board */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-3 py-1">
        <div className="relative aspect-square w-full max-w-[360px] overflow-hidden rounded-[22px] border-2 border-[#BD83FF]/45 bg-[#1D0B38] shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
          {/* Tile Grid */}
          <div
            style={{
              gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${side}, minmax(0, 1fr))`
            }}
            className="grid h-full w-full"
          >
            {cells.map((sq) => {
              const pwr = powerMap.get(sq);
              const isFinish = sq === totalCells;
              const isStart = sq === 1;
              const alt = (sq + Math.floor((sq - 1) / side)) % 2 === 0;
              return (
                <div
                  key={sq}
                  className={`relative flex items-start justify-start border-[0.5px] border-white/10 p-0.5 ${
                    isFinish
                      ? "bg-[#FFD43B]/35"
                      : isStart
                        ? "bg-[#0072B2]/35"
                        : alt
                          ? "bg-[#34145B]/85"
                          : "bg-[#230D40]/90"
                  }`}
                >
                  <span
                    className={`font-mono font-bold leading-none ${
                      side >= 11 ? "text-[7px]" : side === 10 ? "text-[8px]" : "text-[10px]"
                    } ${isFinish ? "text-[#FFD43B]" : "text-[#D8C9EA]/80"}`}
                  >
                    {sq}
                  </span>
                  {pwr && (
                    <span className="absolute bottom-0.5 right-0.5 text-[9px] leading-none">
                      {pwr === "boost" ? "⚡" : "🛡"}
                    </span>
                  )}
                  {isFinish && (
                    <span className="absolute inset-0 flex items-center justify-center text-sm opacity-80">
                      👑
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* SVG Overlay for Ladders & Snakes */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Ladders */}
            {state.jumps
              .filter((j) => j.kind === "ladder")
              .map((j, idx) => {
                const [x1, y1] = squareToPct(j.from, side);
                const [x2, y2] = squareToPct(j.to, side);
                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.max(1, Math.hypot(dx, dy));
                const nx = (-dy / len) * 1.4;
                const ny = (dx / len) * 1.4;
                const rungs = Math.max(3, Math.floor(len / 5));

                return (
                  <g key={`lad_${idx}`} opacity="0.92">
                    <line
                      x1={x1 - nx}
                      y1={y1 - ny}
                      x2={x2 - nx}
                      y2={y2 - ny}
                      stroke="#FFD43B"
                      strokeWidth="0.9"
                      strokeLinecap="round"
                    />
                    <line
                      x1={x1 + nx}
                      y1={y1 + ny}
                      x2={x2 + nx}
                      y2={y2 + ny}
                      stroke="#FFD43B"
                      strokeWidth="0.9"
                      strokeLinecap="round"
                    />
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
                          stroke="#FF9E24"
                          strokeWidth="0.7"
                        />
                      );
                    })}
                  </g>
                );
              })}

            {/* Snakes */}
            {state.jumps
              .filter((j) => j.kind === "snake")
              .map((j, idx) => {
                const [x1, y1] = squareToPct(j.from, side);
                const [x2, y2] = squareToPct(j.to, side);
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                const curveOffset = idx % 2 === 0 ? 9 : -9;
                const c1x = (x1 + mx) / 2 + curveOffset;
                const c1y = (y1 + my) / 2;
                const c2x = (mx + x2) / 2 - curveOffset;
                const c2y = (my + y2) / 2;

                return (
                  <g key={`snk_${idx}`} opacity="0.9">
                    <path
                      d={`M ${x1} ${y1} Q ${c1x} ${c1y} ${mx} ${my} T ${x2} ${y2}`}
                      fill="none"
                      stroke="#FF304D"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${x1} ${y1} Q ${c1x} ${c1y} ${mx} ${my} T ${x2} ${y2}`}
                      fill="none"
                      stroke="#FBCFE8"
                      strokeWidth="0.7"
                      strokeDasharray="1.5 2"
                      strokeLinecap="round"
                    />
                    {/* Snake Head at j.from */}
                    <circle cx={x1} cy={y1} r="1.9" fill="#FF304D" stroke="#FFFFFF" strokeWidth="0.35" />
                    <circle cx={x1 - 0.6} cy={y1 - 0.4} r="0.4" fill="#FFFFFF" />
                    <circle cx={x1 + 0.6} cy={y1 - 0.4} r="0.4" fill="#FFFFFF" />
                  </g>
                );
              })}
          </svg>

          {/* Goti Tokens on Board */}
          {onBoardPlayers.map((sp) => {
            const [x, y] = squareToPct(sp.position, side);
            const sameSquare = onBoardPlayers.filter((o) => o.position === sp.position);
            const idx = sameSquare.indexOf(sp);
            const dx = sameSquare.length > 1 ? ((idx % 2) - 0.5) * 3 : 0;
            const dy = sameSquare.length > 1 ? (Math.floor(idx / 2) - 0.5) * 3 : 0;

            return (
              <div
                key={sp.playerId}
                style={{
                  left: `${x + dx}%`,
                  top: `${y + dy}%`,
                  transform: "translate(-50%, -50%)"
                }}
                className="absolute z-20 transition-all duration-300"
              >
                <GotiToken
                  slotIndex={sp.slotIndex}
                  size={side >= 10 ? "xs" : "sm"}
                  highlight={state.phase === "playing" && currentTurnId === sp.playerId}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Gate + Event + Dice Roller */}
      <div className="relative z-20 flex flex-col items-center gap-1.5 bg-gradient-to-t from-[#140724] via-[#140724]/92 to-transparent px-3 pb-3 pt-1">
        {waitingAtGate.length > 0 && (
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#D8C9EA]">
            <span>Start Gate:</span>
            {waitingAtGate.map((sp) => (
              <GotiToken key={sp.playerId} slotIndex={sp.slotIndex} size="xs" />
            ))}
          </div>
        )}

        {state.lastEvent && (
          <p className="rounded-full bg-[#34145B]/85 px-3 py-0.5 text-center text-[11px] font-bold text-[#D8C9EA]">
            {state.lastEvent}
          </p>
        )}

        <Dice3D
          value={state.diceValue}
          canRoll={isMyTurn}
          onRoll={handleRoll}
        />
      </div>

      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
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
