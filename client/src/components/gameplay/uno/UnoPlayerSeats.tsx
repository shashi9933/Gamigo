import type { Player } from "@shared/engine";
import type { UnoPublicState } from "@shared/games/uno/types";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../shared/GamePlayerAvatar";
import { resolvePlayerAvatarUrl } from "../shared/avatarMap";
import {
  computeOvalSeats,
  getOvalSeatPlacement
} from "../shared/ovalTableLayout";

interface UnoPlayerSeatsProps {
  state: UnoPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  voiceSpeakingIds?: string[];
  onCatchUno: (targetId: string) => void;
}

function MiniCardFan({ count }: { count: number }) {
  const shown = Math.min(5, Math.max(1, count));
  return (
    <div className="mt-0.5 flex items-center justify-center">
      {Array.from({ length: shown }).map((_, i) => (
        <span
          key={i}
          style={{
            transform: `rotate(${(i - (shown - 1) / 2) * 8}deg)`,
            transition: "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)"
          }}
          className="-mx-1.5 inline-flex h-8 w-5.5 items-center justify-center rounded-[5px] border-[1.5px] border-white/85 bg-[#24202B] shadow-md sm:h-9 sm:w-6"
        >
          <span className="flex h-4 w-3.5 -rotate-12 items-center justify-center rounded-full bg-[#FF304D]">
            <span className="rotate-12 font-display text-[6px] font-black text-[#FFD43B]">
              U
            </span>
          </span>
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
  voicePeerIds = [],
  voiceMutedIds = [],
  voiceSpeakingIds = [],
  onCatchUno
}: UnoPlayerSeatsProps) {
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const seats = computeOvalSeats(state.playerOrder, viewerId, {
    rx: 45,
    ry: 42,
    cx: 50,
    cy: 53
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {seats.map((seat) => {
        const pid = seat.playerId;
        const p = players.find((pl) => pl.id === pid);
        const count = state.handCounts[pid] ?? 0;
        const isTurn = state.phase === "playing" && currentTurnId === pid;
        const isCatchable = state.catchablePlayerIds.includes(pid);
        const isWinner = state.roundWinnerId === pid;
        const { style: posStyle, isRightSide, isTopSeat } = getOvalSeatPlacement(seat, 53);

        return (
          <div
            key={pid}
            style={posStyle}
            className={`pointer-events-auto absolute flex items-center transition-transform duration-200 ${
              isTopSeat
                ? "flex-col gap-0.5 sm:flex-row sm:gap-1.5"
                : isRightSide
                  ? "flex-row-reverse gap-1 sm:gap-1.5"
                  : "flex-row gap-1 sm:gap-1.5"
            }`}
          >
            <div className="flex flex-col items-center">
              <GamePlayerAvatar
                name={p?.name ?? pid}
                avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                isActive={isTurn}
                isWinner={isWinner}
                isOffline={Boolean(p && !p.connected && !p.isBot)}
                isSpeaking={voiceSpeakingIds.includes(pid)}
                voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                badgeText={count}
                size="sm"
              />
              {isCatchable && (
                <button
                  type="button"
                  onClick={() => onCatchUno(pid)}
                  className="mt-0.5 rounded-full bg-[#FF304D] px-2 py-0.5 text-[9.5px] font-black text-white shadow animate-bounce"
                >
                  CATCH!
                </button>
              )}
            </div>
            {count > 0 && <MiniCardFan count={count} />}
          </div>
        );
      })}
    </div>
  );
}
