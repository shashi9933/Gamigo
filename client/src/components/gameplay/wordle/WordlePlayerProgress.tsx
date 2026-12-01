import type { Player } from "@shared/engine";
import type { WordlePublicState } from "@shared/games/wordle/types";
import { resolvePlayerAvatarUrl } from "../shared/avatarMap";

interface WordlePlayerProgressProps {
  state: WordlePublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
}

export function WordlePlayerProgress({
  state,
  players,
  viewerId,
  viewerAvatarUrl
}: WordlePlayerProgressProps) {
  return (
    <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-3 pt-1 pb-0.5">
      {state.playerOrder.map((pid) => {
        const pl = players.find((p) => p.id === pid);
        const ws = state.players[pid]!;
        const isMe = pid === viewerId;
        const isCoopTurn =
          state.config.mode === "coop" && state.coopTurnPlayerId === pid;

        return (
          <div
            key={pid}
            className={`gm-glass-card flex shrink-0 items-center gap-2 rounded-2xl px-2 py-1 ${
              isCoopTurn ? "ring-2 ring-[#FFD43B]" : ""
            } ${ws.eliminated ? "opacity-45 grayscale" : ""}`}
          >
            <img
              src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl)}
              alt={pl?.name ?? pid}
              className="h-7 w-7 rounded-full object-cover ring-1 ring-[#BD83FF]"
            />
            <div className="text-[10px] leading-tight">
              <p className="max-w-[54px] truncate font-extrabold text-white">
                {isMe ? "You" : pl?.name ?? pid}
                {ws.solved ? " ✓" : ws.eliminated ? " ✕" : ""}
              </p>
              <div className="mt-0.5 flex flex-col gap-[1.5px]">
                {ws.rows.slice(-4).map((row, rIdx) => (
                  <div key={rIdx} className="flex gap-[1.5px]">
                    {row.map((m, cIdx) => (
                      <span
                        key={cIdx}
                        className={`h-1.5 w-1.5 rounded-[1px] ${
                          m === "correct"
                            ? "bg-[#12C879]"
                            : m === "present"
                              ? "bg-[#FF9E24]"
                              : "bg-slate-600"
                        }`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
