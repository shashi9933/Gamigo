import { AlertTriangle, ShieldAlert } from "lucide-react";
import type { Player } from "@shared/engine";
import type { UnoPublicState } from "@shared/games/uno/types";

interface UnoPenaltyEffectProps {
  state: UnoPublicState;
  players: Player[];
  viewerId: string;
  onRespondWild4: (accept: boolean) => void;
  onPassAfterDraw: () => void;
  onChooseTarget: (type: "choose_swap_target" | "choose_draw_target", targetId: string) => void;
}

export function UnoPenaltyEffect({
  state,
  players,
  viewerId,
  onRespondWild4,
  onPassAfterDraw,
  onChooseTarget
}: UnoPenaltyEffectProps) {
  const pa = state.pendingAction;
  if (!pa) return null;

  if (pa.type === "wild4_challenge" && pa.challengerId === viewerId) {
    return (
      <div className="gm-glass-card mx-3 flex flex-col items-center gap-2 rounded-2xl p-3 text-center">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#FFD43B]">
          <AlertTriangle className="h-4 w-4 text-[#FF9E24]" />
          <span>Wild +4 Played! Accept penalty or challenge bluff?</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onRespondWild4(true)}
            className="rounded-xl bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white active:scale-95"
          >
            Accept (+{state.pendingDrawCount})
          </button>
          <button
            type="button"
            onClick={() => onRespondWild4(false)}
            className="rounded-xl bg-[#FF304D] px-3.5 py-1.5 text-xs font-black text-white shadow active:scale-95"
          >
            Challenge Bluff!
          </button>
        </div>
      </div>
    );
  }

  if (pa.type === "drawn_playable" && pa.playerId === viewerId) {
    return (
      <div className="gm-glass-card mx-3 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-bold text-[#19E58B]">
          <ShieldAlert className="h-4 w-4" />
          Drawn card is playable! Tap it to play or pass.
        </span>
        <button
          type="button"
          onClick={onPassAfterDraw}
          className="rounded-xl bg-white/15 px-3 py-1 font-bold text-white active:scale-95"
        >
          Pass
        </button>
      </div>
    );
  }

  if (
    (pa.type === "swap_hand" || pa.type === "target_draw2") &&
    pa.playerId === viewerId
  ) {
    return (
      <div className="gm-glass-card mx-3 rounded-2xl p-3 text-center">
        <p className="mb-2 text-xs font-extrabold text-[#FFD43B]">
          {pa.type === "swap_hand"
            ? "7-0 Rule: Choose a player to SWAP hands with"
            : "Targeted +2: Choose a player to hit"}
        </p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {state.playerOrder
            .filter((id) => id !== viewerId)
            .map((pid) => {
              const p = players.find((pl) => pl.id === pid);
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() =>
                    onChooseTarget(
                      pa.type === "swap_hand"
                        ? "choose_swap_target"
                        : "choose_draw_target",
                      pid
                    )
                  }
                  className="rounded-xl bg-[#942EFF] px-3 py-1.5 text-xs font-bold text-white active:scale-95"
                >
                  {p?.name ?? pid} ({state.handCounts[pid] ?? 0}c)
                </button>
              );
            })}
        </div>
      </div>
    );
  }

  return null;
}
