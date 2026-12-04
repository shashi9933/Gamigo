import { useState } from "react";
import { Check, Coins, Eye, Flame, UserPlus } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage, SpectatorWager } from "@shared/protocol";

interface SpectatorBarProps {
  seatedPlayers: Player[];
  spectators?: Player[];
  maxPlayers?: number;
  viewerId: string;
  queuedForNextRound?: boolean;
  coins: number;
  wagers: SpectatorWager[];
  isPlaying: boolean;
  onSpendCoins: (amount: number) => void;
  send: (msg: ClientMessage) => void;
}

const STAKES: (50 | 100 | 250)[] = [50, 100, 250];
const CHEERS = [
  { emoji: "👏", label: "Clap!", soundId: "clapping" },
  { emoji: "🔥", label: "On Fire!", soundId: "booyaa" },
  { emoji: "🎉", label: "Wooo!", soundId: "cheer" },
  { emoji: "😂", label: "Haha!", soundId: "funky_laugh" }
];

/**
 * Floating spectator dock allowing waiting viewers to cheer live, queue for the next round, or place friendly coin wagers.
 */
export function SpectatorBar({
  seatedPlayers,
  spectators = [],
  maxPlayers = 8,
  viewerId,
  queuedForNextRound = false,
  coins,
  wagers,
  isPlaying,
  onSpendCoins,
  send
}: SpectatorBarProps) {
  const [selectedTarget, setSelectedTarget] = useState<string>(
    seatedPlayers[0]?.id ?? ""
  );
  const [stake, setStake] = useState<50 | 100 | 250>(50);

  const myWager = wagers.find((w) => w.spectatorId === viewerId);
  const targetId = seatedPlayers.some((p) => p.id === selectedTarget)
    ? selectedTarget
    : seatedPlayers[0]?.id ?? "";

  const backedPlayer = myWager
    ? seatedPlayers.find((p) => p.id === myWager.targetPlayerId)
    : null;

  const queuedSpectators = spectators.filter((s) => s.queuedForNextRound);
  const queuePosition = queuedForNextRound
    ? Math.max(1, queuedSpectators.findIndex((s) => s.id === viewerId) + 1)
    : 0;

  return (
    <div className="fixed bottom-3 left-1/2 z-40 flex w-[min(94vw,440px)] -translate-x-1/2 flex-col gap-1.5 rounded-2xl border border-[#BD83FF]/45 bg-[#170B2B]/98 px-3 py-2 text-xs shadow-2xl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Eye className="h-3.5 w-3.5 shrink-0 text-[#FFD43B]" />
          <span className="truncate font-extrabold text-[#BD83FF]">
            Spectating · {seatedPlayers.length}/{maxPlayers}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {CHEERS.map((c) => (
            <button
              key={c.emoji}
              type="button"
              onClick={() =>
                send({
                  type: "reaction",
                  emoji: c.emoji,
                  soundId: c.soundId,
                  label: c.label
                })
              }
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-xs transition hover:bg-white/20 active:scale-90"
              title={`Cheer ${c.label}`}
            >
              {c.emoji}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              send({
                type: "queue_next_round",
                queued: !queuedForNextRound
              })
            }
            className={`ml-0.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-black transition active:scale-95 ${
              queuedForNextRound
                ? "border border-[#19E58B]/60 bg-[#12C879]/25 text-[#19E58B]"
                : "bg-gradient-to-r from-[#FF9E24] to-[#FFD43B] text-[#170B2B] shadow"
            }`}
            title={
              queuedForNextRound
                ? "Queued to auto-join next round (tap to cancel)"
                : "Auto-join a seat when the next round starts"
            }
          >
            {queuedForNextRound ? (
              <>
                <Check className="h-3 w-3" />
                <span>Queued #{queuePosition}</span>
              </>
            ) : (
              <>
                <UserPlus className="h-3 w-3" />
                <span>Join Next Round</span>
              </>
            )}
          </button>
        </div>
      </div>

      {myWager ? (
        <div className="flex items-center justify-between rounded-xl bg-white/10 px-2.5 py-1 text-[11px]">
          <span className="font-bold text-[#D8C9EA]">
            Backed <strong className="text-[#FFD43B]">{backedPlayer?.name ?? "Player"}</strong>{" "}
            with {myWager.amount} coins
          </span>
          <span
            className={`font-black ${
              myWager.settledWon === true
                ? "text-[#19E58B]"
                : myWager.settledWon === false
                  ? "text-[#FF8A9E]"
                  : "text-[#FFD43B]"
            }`}
          >
            {myWager.settledWon === true
              ? `Won +${myWager.amount * 2}!`
              : myWager.settledWon === false
                ? "Missed"
                : "2x Live"}
          </span>
        </div>
      ) : (
        isPlaying &&
        seatedPlayers.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={targetId}
              onChange={(e) => setSelectedTarget(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-[#BD83FF]/35 bg-[#261144] px-2 py-1 text-[11px] font-bold text-white outline-none"
              aria-label="Choose player to back"
            >
              {seatedPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              {STAKES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStake(s)}
                  className={`rounded-lg px-1.5 py-1 text-[10px] font-extrabold ${
                    stake === s
                      ? "bg-[#FFD43B] text-[#170B2B]"
                      : "bg-white/10 text-[#D8C9EA]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!targetId || coins < stake}
              onClick={() => {
                onSpendCoins(stake);
                send({ type: "place_wager", targetPlayerId: targetId, amount: stake });
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-[#12C879] px-2.5 py-1 text-[11px] font-black text-[#052918] active:scale-95 disabled:opacity-45"
            >
              <Coins className="h-3 w-3" />
              Back <Flame className="h-3 w-3" />
            </button>
          </div>
        )
      )}
    </div>
  );
}
