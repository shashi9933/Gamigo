import type { Player } from "@shared/engine";
import type { UnoPublicState } from "@shared/games/uno/types";
import { GamePlayerAvatar } from "../shared/GamePlayerAvatar";
import { resolvePlayerAvatarUrl } from "../shared/avatarMap";

interface UnoPlayerSeatsProps {
  state: UnoPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  onCatchUno: (targetId: string) => void;
}

function MiniCardFan({ count }: { count: number }) {
  const shown = Math.min(5, Math.max(1, count));
  return (
    <div className="mt-0.5 flex items-center justify-center">
      {Array.from({ length: shown }).map((_, i) => (
        <span
          key={i}
          style={{ transform: `rotate(${(i - (shown - 1) / 2) * 8}deg)` }}
          className="-mx-1 inline-flex h-5 w-3.5 items-center justify-center rounded-[3px] border border-white/75 bg-[#24202B] text-[6px] font-black text-[#FFD43B] shadow"
        >
          U
        </span>
      ))}
    </div>
  );
}

export function UnoPlayerSeats({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  onCatchUno
}: UnoPlayerSeatsProps) {
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const opponents = state.playerOrder.filter((id) => id !== viewerId);

  return (
    <div className="relative z-20 flex flex-wrap items-start justify-center gap-3 px-2 pt-1">
      {opponents.map((pid) => {
        const p = players.find((pl) => pl.id === pid);
        const count = state.handCounts[pid] ?? 0;
        const isTurn = state.phase === "playing" && currentTurnId === pid;
        const isCatchable = state.catchablePlayerIds.includes(pid);
        const isWinner = state.roundWinnerId === pid;

        return (
          <div key={pid} className="flex flex-col items-center">
            <GamePlayerAvatar
              name={p?.name ?? pid}
              avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
              isActive={isTurn}
              isWinner={isWinner}
              isOffline={Boolean(p && !p.connected && !p.isBot)}
              badgeText={count}
              size="sm"
            />
            {count > 0 && <MiniCardFan count={count} />}
            {isCatchable && (
              <button
                type="button"
                onClick={() => onCatchUno(pid)}
                className="mt-1 rounded-full bg-[#FF304D] px-2 py-0.5 text-[10px] font-black text-white shadow animate-bounce"
              >
                CATCH!
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
