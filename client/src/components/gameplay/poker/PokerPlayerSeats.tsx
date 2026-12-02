import type { Player } from "@shared/engine";
import type { PokerPublicState } from "@shared/games/poker/types";
import { GamePlayerAvatar } from "../shared/GamePlayerAvatar";
import { resolvePlayerAvatarUrl } from "../shared/avatarMap";
import { computeOvalSeats } from "../shared/ovalTableLayout";
import { PokerCard } from "./PokerCard";

interface PokerPlayerSeatsProps {
  state: PokerPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
}

export function PokerPlayerSeats({
  state,
  players,
  viewerId,
  viewerAvatarUrl
}: PokerPlayerSeatsProps) {
  const winnerIds = new Set(state.showdownWinners.flatMap((w) => w.playerIds));
  const highlightSet = new Set(state.winningCardsHighlight);
  const seats = computeOvalSeats(state.playerOrder, viewerId, {
    rx: 41,
    ry: 37,
    cx: 50,
    cy: 57
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {seats.map((seat) => {
        const pid = seat.playerId;
        const idx = state.playerOrder.indexOf(pid);
        const pl = players.find((p) => p.id === pid);
        const ps = state.players[pid]!;
        const isTurn = state.phase === "playing" && state.currentTurnPlayerId === pid;
        const isDealer = idx === state.dealerIndex;
        const isSB = idx === state.smallBlindIndex;
        const isBB = idx === state.bigBlindIndex;

        return (
          <div
            key={pid}
            style={{
              left: `${seat.xPct}%`,
              top: `${seat.yPct}%`,
              transform: "translate(-50%, -50%)"
            }}
            className="pointer-events-auto absolute flex flex-col items-center transition-all duration-300"
          >
            <div className="relative">
              <GamePlayerAvatar
                name={pl?.name ?? pid}
                avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
                isActive={isTurn}
                isWinner={winnerIds.has(pid)}
                isOffline={Boolean(pl && !pl.connected && !pl.isBot) || ps.folded || ps.busted}
                subLabel={`$${ps.stack}`}
                size="sm"
              />

              {isDealer && (
                <span className="absolute -left-1.5 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-[#FFD43B] text-[9px] font-black text-[#170B2B] shadow">
                  D
                </span>
              )}
              {!isDealer && (isSB || isBB) && (
                <span className="absolute -left-1.5 top-0 rounded-full bg-[#942EFF] px-1 text-[8px] font-black text-white shadow">
                  {isSB ? "SB" : "BB"}
                </span>
              )}
            </div>

            {ps.lastActionText && (
              <span className="mt-0.5 rounded-full bg-[#34145B]/95 px-2 py-0.5 text-[9px] font-extrabold text-[#BD83FF] shadow">
                {ps.lastActionText}
              </span>
            )}

            {!ps.folded && !ps.busted && (
              <div className="mt-0.5 flex gap-0.5">
                {(ps.holeCards ?? [null, null]).map((c, cIdx) => (
                  <PokerCard
                    key={`${cIdx}_${c ?? "back"}`}
                    card={c}
                    size="xs"
                    highlighted={Boolean(c && highlightSet.has(c))}
                    dealDelayMs={cIdx * 90}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
