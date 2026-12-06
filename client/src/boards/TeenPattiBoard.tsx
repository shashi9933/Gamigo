import { useEffect, useRef } from "react";
import { Coins, Eye, Flame, Flag, Sparkles } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { TeenPattiPublicState } from "@shared/games/teenpatti/types";
import { useVoiceSpeakingIds, type VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { TurnTimer } from "../components/gameplay/shared/TurnTimer";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { PokerChipStack } from "../components/gameplay/poker/PokerChipStack";
import { PokerCard } from "../components/gameplay/poker/PokerCard";
import {
  computeOvalSeats,
  getOvalSeatPlacement
} from "../components/gameplay/shared/ovalTableLayout";
import "../theme/poker.css";

interface TeenPattiBoardProps {
  state: TeenPattiPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  boardThemeId?: BoardThemeId;
  turnDeadline?: number | null;
  turnTimerSeconds?: number;
  voice?: VoiceChatController;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

export function TeenPattiBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "emerald-jade",
  turnDeadline = null,
  turnTimerSeconds = 30,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: TeenPattiBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;
  const myState = state.players[viewerId];
  const activeCount = state.playerOrder.filter((id) => !state.players[id]!.folded).length;

  useEffect(() => {
    if (state.phase !== "playing" && prevPhaseRef.current === "playing") {
      playSound("win");
      triggerHaptic(18);
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  const seats = computeOvalSeats(state.playerOrder, viewerId, {
    rx: 44,
    ry: 40,
    cx: 50,
    cy: 52
  });

  const stakeCost = myState?.seen ? state.currentStake * 2 : state.currentStake;
  const winnerId = state.matchWinnerIds[0] ?? state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-between px-2 pb-1.5 pt-2">
        <div className="poker-3d-stage relative mx-auto min-h-[210px] w-full max-w-[1080px] flex-1">
          <div
            style={{
              left: "50%",
              top: "52%",
              background: boardTheme.tableFeltBg,
              "--poker-rim-border": boardTheme.tableRimBorder,
              "--poker-rim-glow": boardTheme.tableRimShadow
            } as React.CSSProperties}
            className="poker-oval-table absolute z-10 flex h-[56%] min-h-[140px] max-h-[340px] w-[62%] min-w-[210px] max-w-[640px] flex-col items-center justify-center rounded-[999px] px-4 text-center"
          >
            <div style={{ transform: "translateZ(20px) rotateX(-12deg)" }} className="flex flex-col items-center space-y-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-3 py-0.5 text-xs font-black text-[#FFD43B] ring-1 ring-[#FFD43B]/45">
                <Coins className="h-3.5 w-3.5" />
                Pot: ${state.pot.toLocaleString()}
              </span>
              <div className="scale-90 py-0.5">
                <PokerChipStack potTotal={state.pot} />
              </div>
              <p className="text-[11px] font-bold text-[#E9D5FF]">
                Hand #{state.handNumber} · ${state.currentStake} Blind / $
                {state.currentStake * 2} Seen
              </p>
              {state.winningHandLabel && (
                <p className="inline-flex items-center gap-1 rounded-full bg-[#19E58B]/25 px-2.5 py-0.5 text-[11px] font-black text-[#6EE7B7]">
                  <Sparkles className="h-3 w-3" />
                  {state.winningHandLabel}
                </p>
              )}
            </div>
          </div>

          {seats.map((seat) => {
            const pid = seat.playerId;
            const pl = players.find((p) => p.id === pid);
            const ps = state.players[pid]!;
            const { style: posStyle, isRightSide } = getOvalSeatPlacement(seat, 52);
            return (
              <div
                key={pid}
                style={posStyle}
                className={`absolute z-20 flex items-center gap-1.5 ${
                  isRightSide ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div className="flex flex-col items-center">
                  <GamePlayerAvatar
                    name={pl?.name ?? pid}
                    avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    isActive={state.phase === "playing" && currentTurnId === pid}
                    isWinner={state.winnerIds.includes(pid)}
                    isOffline={ps.folded}
                    isSpeaking={voiceSpeakingIds.includes(pid)}
                    voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                    size="sm"
                    hideName
                  />
                  <div className="mt-0.5 flex flex-col items-center rounded-xl bg-[#170B2B]/90 px-2 py-0.5 shadow">
                    <span className="max-w-[66px] truncate text-[10px] font-black text-white">
                      {pl?.name ?? pid}
                    </span>
                    <span className="font-mono text-[9px] font-black text-[#FFD43B]">
                      ${ps.stack} · {ps.folded ? "Folded" : ps.seen ? "Seen" : "Blind"}
                    </span>
                  </div>
                </div>
                {!ps.folded && (
                  <div className="flex items-center -space-x-2">
                    {ps.cards.map((c, idx) => (
                      <PokerCard
                        key={`${pid}_${state.handNumber}_${idx}`}
                        card={c}
                        size="xs"
                        angleClass={idx === 0 ? "-rotate-6" : idx === 2 ? "rotate-6" : ""}
                        showdownReveal={state.phase !== "playing" && Boolean(c)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="relative z-20 flex items-center gap-2 py-1">
          <span className="rounded-full bg-[#230D40]/95 px-3 py-1 text-xs font-bold text-[#E9D5FF] ring-1 ring-white/15">
            {state.lastEvent}
          </span>
          <TurnTimer
            turnDeadline={turnDeadline}
            pausedRemainingMs={null}
            isPlaying={state.phase === "playing"}
          />
        </div>
      </div>

      {/* Bottom Dock */}
      {myState && (
        <div className="gm-card-bottom-dock relative z-20 mx-auto flex w-full max-w-[960px] flex-wrap items-center justify-between gap-3 bg-gradient-to-t from-[#120624] via-[#120624]/92 to-transparent px-4 pt-1 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2.5">
            <GamePlayerAvatar
              name="You"
              avatarUrl={viewerAvatarUrl}
              isActive={isMyTurn}
              isWinner={state.winnerIds.includes(viewerId)}
              subLabel={`$${myState.stack}`}
              size="sm"
              hideName
            />
            <div className="flex items-center -space-x-1.5 py-1">
              {myState.cards.map((c, idx) => (
                <div
                  key={`me_${state.handNumber}_${idx}`}
                  className={`gm-card-fan-btn ${
                    idx === 0 ? "-rotate-6" : idx === 2 ? "rotate-6" : "-translate-y-1"
                  }`}
                >
                  <PokerCard
                    card={c}
                    size="md"
                    showdownReveal={myState.seen}
                    dealDelayMs={idx * 75}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {state.phase === "playing" && !myState.folded && !myState.seen && (
              <button
                type="button"
                onClick={() => {
                  playSound("card");
                  triggerHaptic(10);
                  sendGameAction({ type: "see_cards" });
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#942EFF] px-3.5 py-2 text-xs font-black text-white shadow active:scale-95"
              >
                <Eye className="h-3.5 w-3.5" />
                See Cards
              </button>
            )}

            {isMyTurn && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    playSound("chip");
                    triggerHaptic(12);
                    sendGameAction({ type: "chaal", doubleStake: false });
                  }}
                  className="inline-flex items-center gap-1 rounded-2xl bg-[#12C879] px-3.5 py-2 text-xs font-black text-[#052918] shadow active:scale-95"
                >
                  <Coins className="h-3.5 w-3.5" />
                  {myState.seen ? "Chaal" : "Blind"} ${Math.min(myState.stack, stakeCost)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound("chip");
                    triggerHaptic(14);
                    sendGameAction({ type: "chaal", doubleStake: true });
                  }}
                  className="inline-flex items-center gap-1 rounded-2xl bg-[#FFD43B] px-3.5 py-2 text-xs font-black text-[#170B2B] shadow active:scale-95"
                >
                  <Flame className="h-3.5 w-3.5" />
                  2× Raise
                </button>
                {activeCount === 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("card");
                      sendGameAction({ type: "show" });
                    }}
                    className="inline-flex items-center gap-1 rounded-2xl bg-[#38BDF8] px-3.5 py-2 text-xs font-black text-[#042130] shadow active:scale-95"
                  >
                    Show!
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "fold" })}
                  className="inline-flex items-center gap-1 rounded-2xl border border-rose-400/40 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-200 active:scale-95"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Pack
                </button>
              </>
            )}

            {state.phase === "hand_over" && isHost && (
              <button
                type="button"
                onClick={() => sendGameAction({ type: "next_hand" })}
                className="gm-create-btn rounded-2xl px-4 py-2 text-xs font-black"
              >
                Deal Next Hand
              </button>
            )}
          </div>
        </div>
      )}

      <GameResultModal
        open={state.phase === "match_over"}
        title="Teen Patti Champion!"
        winnerName={winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Winner"}
        winnerAvatarUrl={
          winnerId ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players) : null
        }
        subtitle={state.lastEvent}
        isHost={isHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
