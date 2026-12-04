import type { Player } from "@shared/engine";
import type { PokerPublicState } from "@shared/games/poker/types";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../shared/GamePlayerAvatar";
import { resolvePlayerAvatarUrl } from "../shared/avatarMap";
import {
  computeOvalSeats,
  getOvalSeatPlacement
} from "../shared/ovalTableLayout";
import { PokerCard } from "./PokerCard";

interface PokerPlayerSeatsProps {
  state: PokerPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  voiceSpeakingIds?: string[];
}

export function PokerPlayerSeats({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  voicePeerIds = [],
  voiceMutedIds = [],
  voiceSpeakingIds = []
}: PokerPlayerSeatsProps) {
  const winnerIds = new Set(state.showdownWinners.flatMap((w) => w.playerIds));
  const highlightSet = new Set(state.winningCardsHighlight);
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
        const idx = state.playerOrder.indexOf(pid);
        const pl = players.find((p) => p.id === pid);
        const ps = state.players[pid]!;
        const isTurn = state.phase === "playing" && state.currentTurnPlayerId === pid;
        const isDealer = idx === state.dealerIndex;
        const isSB = idx === state.smallBlindIndex;
        const isBB = idx === state.bigBlindIndex;

        const { style: posStyle, isRightSide, isTopSeat } = getOvalSeatPlacement(seat, 53);

        return (
          <div
            key={pid}
            style={posStyle}
            className={`pointer-events-auto absolute flex items-center transition-transform duration-200 ${
              isTopSeat
                ? "flex-row gap-1.5"
                : isRightSide
                  ? "flex-row-reverse gap-1 sm:gap-1.5"
                  : "flex-row gap-1 sm:gap-1.5"
            }`}
          >
            <div className="relative flex flex-col items-center">
              <GamePlayerAvatar
                name={pl?.name ?? pid}
                avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                isActive={isTurn}
                isWinner={winnerIds.has(pid)}
                isOffline={Boolean(pl && !pl.connected && !pl.isBot) || ps.folded || ps.busted}
                isSpeaking={voiceSpeakingIds.includes(pid)}
                voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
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

              {ps.lastActionText && (
                <span className="mt-0.5 rounded-full bg-[#34145B]/95 px-1.5 py-0.5 text-[8.5px] font-extrabold leading-none text-[#BD83FF] shadow">
                  {ps.lastActionText}
                </span>
              )}
            </div>

            {!ps.folded && !ps.busted && (
              <div key={`${pid}_hand_${state.handNumber}`} className="flex items-center">
                {(ps.holeCards ?? [null, null]).map((c, cIdx) => (
                  <div
                    key={`${cIdx}_${c ?? "back"}`}
                    className={
                      cIdx > 0 ? "-ml-2.5 rotate-6" : "-rotate-3"
                    }
                  >
                    <PokerCard
                      card={c}
                      size="xs"
                      highlighted={Boolean(c && highlightSet.has(c))}
                      showdownReveal={
                        state.phase === "hand_over" || state.phase === "match_over"
                      }
                      dealDelayMs={cIdx * 90}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
