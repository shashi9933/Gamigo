import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Crown, Sparkles, Trophy } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type {
  CallbreakCard,
  CallbreakLastTrick,
  CallbreakPublicState,
  CallbreakSuit
} from "@shared/games/callbreak/types";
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
import {
  computeOvalSeats,
  getOvalSeatPlacement
} from "../components/gameplay/shared/ovalTableLayout";
import { PokerCard } from "../components/gameplay/poker/PokerCard";
import "../theme/poker.css";

interface CallbreakBoardProps {
  state: CallbreakPublicState;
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

const SUIT_GLYPH: Record<CallbreakSuit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣"
};

const SUIT_NAME: Record<CallbreakSuit, string> = {
  spades: "Spades ♠",
  hearts: "Hearts ♥",
  diamonds: "Diamonds ♦",
  clubs: "Clubs ♣"
};

function rankLabel(rank: number): string {
  if (rank === 14) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  return String(rank);
}

function CallbreakCard3D({
  card,
  size = "md",
  highlighted = false,
  winner = false,
  dimmed = false,
  throwVector,
  dealDelayMs = 0
}: {
  card: CallbreakCard;
  size?: "sm" | "md" | "lg";
  highlighted?: boolean;
  winner?: boolean;
  dimmed?: boolean;
  throwVector?: { x: number; y: number };
  dealDelayMs?: number;
}) {
  const red = card.suit === "hearts" || card.suit === "diamonds";
  const isSpade = card.suit === "spades";
  const label = rankLabel(card.rank);
  const glyph = SUIT_GLYPH[card.suit];

  const dims =
    size === "sm"
      ? "h-14 w-10 rounded-lg"
      : size === "lg"
        ? "h-20 w-14 rounded-xl sm:h-24 sm:w-[66px]"
        : "h-16 w-11 rounded-xl sm:h-[74px] sm:w-[52px]";

  const cornerCls =
    size === "sm" ? "text-[10px]" : size === "lg" ? "text-xs sm:text-sm" : "text-[11px] sm:text-xs";
  const centerCls =
    size === "sm" ? "text-lg" : size === "lg" ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl";

  const animClass = winner
    ? "animate-cb-winner-card"
    : throwVector
      ? "animate-cb-trick-throw"
      : "animate-poker-card-deal";

  return (
    <div
      style={
        {
          animationDelay: `${dealDelayMs}ms`,
          ...(throwVector
            ? {
                "--cb-from-x": `${throwVector.x}px`,
                "--cb-from-y": `${throwVector.y}px`
              }
            : {})
        } as CSSProperties
      }
      className={`poker-card-face ${animClass} relative flex flex-col justify-between overflow-hidden border-2 p-1 select-none transition-transform duration-150 ${dims} ${
        red ? "text-[#E11D48]" : "text-slate-900"
      } ${
        winner
          ? "border-[#FFD43B] ring-2 ring-[#FFD43B]"
          : highlighted
            ? "border-cyan-400 ring-2 ring-cyan-300/75"
            : isSpade
              ? "border-indigo-200"
              : "border-white"
      } ${dimmed ? "opacity-45 grayscale-[30%]" : ""}`}
    >
      {/* Glossy 3D light sheen */}
      <div
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(132deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0.12) 32%, rgba(255,255,255,0) 58%)"
        }}
        className="pointer-events-none absolute inset-0"
      />

      <div className={`relative z-10 flex items-center justify-between font-black leading-none ${cornerCls}`}>
        <span>{label}</span>
        <span>{glyph}</span>
      </div>

      <span className={`relative z-10 self-center leading-none drop-shadow-sm ${centerCls}`}>
        {glyph}
      </span>

      <div
        className={`relative z-10 flex rotate-180 items-center justify-between font-black leading-none ${cornerCls}`}
      >
        <span>{label}</span>
        <span>{glyph}</span>
      </div>
    </div>
  );
}

export function CallbreakBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "emerald-jade",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: CallbreakBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);

  const [heldLastTrick, setHeldLastTrick] = useState<CallbreakLastTrick | null>(null);
  const prevTrickKeyRef = useRef<string>("");
  const prevTrickPlayCountRef = useRef<number>(state.currentTrick.length);
  const prevPhaseRef = useRef(state.phase);
  const holdTimerRef = useRef<number | null>(null);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.currentTurnId === viewerId;
  const legalSet = useMemo(() => new Set(state.legalCardIds), [state.legalCardIds]);

  const seats = useMemo(
    () =>
      computeOvalSeats(state.playerOrder, viewerId, {
        rx: 43,
        ry: 40,
        cx: 50,
        cy: 51
      }),
    [state.playerOrder, viewerId]
  );

  // Hold completed trick on 3D table for 2.3s so players always see the 4th card & win reason
  useEffect(() => {
    const lt = state.lastTrick;
    if (!lt) {
      prevTrickKeyRef.current = "";
      setHeldLastTrick(null);
      return;
    }

    const key = `${state.round}-${lt.trickNumber ?? state.trickNumber}-${lt.winnerId}-${lt.plays
      .map((p) => p.card.id)
      .join(",")}`;

    if (key !== prevTrickKeyRef.current) {
      prevTrickKeyRef.current = key;
      setHeldLastTrick(lt);
      playSound("win");
      triggerHaptic([12, 18]);

      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
      holdTimerRef.current = window.setTimeout(() => {
        setHeldLastTrick(null);
        holdTimerRef.current = null;
      }, 2300);
    }
  }, [state.lastTrick, state.round, state.trickNumber]);

  // Clear held trick immediately if next trick already receives a fresh lead card
  useEffect(() => {
    if (state.currentTrick.length > 0) {
      if (state.currentTrick.length > prevTrickPlayCountRef.current) {
        playSound("card");
      }
      setHeldLastTrick(null);
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }
    prevTrickPlayCountRef.current = state.currentTrick.length;
  }, [state.currentTrick.length]);

  useEffect(() => {
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  const getPlayerName = (pid: string): string => {
    if (pid === viewerId) return "You";
    return players.find((p) => p.id === pid)?.name ?? "Player";
  };

  const getSeatVector = (pid: string): { x: number; y: number } => {
    if (pid === viewerId) return { x: 0, y: 78 };
    const seat = seats.find((s) => s.playerId === pid);
    if (!seat) return { x: 0, y: -64 };
    return { x: Math.round(seat.vectorX * 1.1), y: Math.round(seat.vectorY * 1.1) };
  };

  // Directional slot inside center 3D felt for 2p..4p seats
  const getTrickCardSlotStyle = (pid: string): CSSProperties => {
    if (pid === viewerId) {
      return { left: "50%", bottom: "4px", transform: "translateX(-50%)" };
    }
    const seat = seats.find((s) => s.playerId === pid);
    if (!seat) {
      return { left: "50%", top: "4px", transform: "translateX(-50%)" };
    }
    if (seat.yPct < 34) {
      return { left: "50%", top: "4px", transform: "translateX(-50%)" };
    }
    if (seat.xPct < 50) {
      return { left: "6%", top: "50%", transform: "translateY(-50%)" };
    }
    return { right: "6%", top: "50%", transform: "translateY(-50%)" };
  };

  const activePlays = heldLastTrick ? heldLastTrick.plays : state.currentTrick;
  const showingResolvedTrick = Boolean(heldLastTrick);
  const myBid = state.bids[viewerId];
  const myWon = state.tricksWon[viewerId] ?? 0;
  const myScore = state.scores[viewerId] ?? 0;
  const spadesCount = state.myHand.filter((c) => c.suit === "spades").length;
  const faceCount = state.myHand.filter((c) => c.rank >= 12).length;
  const recommendedBid = Math.min(8, Math.max(1, Math.round(spadesCount * 0.75 + faceCount * 0.55)));

  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;
  const showRoundSummary = state.phase === "round_over" && !showingResolvedTrick;
  const lastRoundSummary = state.roundHistory[state.roundHistory.length - 1];

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#071917]">
      <ArenaBackground theme={boardTheme} />

      {/* Compact Top Command Pill */}
      <div className="relative z-20 mx-auto flex w-full max-w-5xl shrink-0 items-center justify-between gap-2 px-2.5 pt-1.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 rounded-full border border-[#FFD43B]/35 bg-[#110822]/90 px-3 py-1 shadow-lg backdrop-blur">
          <span className="shrink-0 text-[11px] font-black uppercase tracking-wider text-[#FFD43B]">
            R{state.round}/{state.maxRounds} · Trick {state.trickNumber}/13 · ♠ Trump
          </span>
          {state.lastTrick && !showingResolvedTrick && (
            <span className="hidden truncate border-l border-white/15 pl-2 text-[10px] font-bold text-emerald-300 md:inline">
              Prev: {getPlayerName(state.lastTrick.winnerId)} ({state.lastTrick.reason ?? "Won"})
            </span>
          )}
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "bid" || state.phase === "play"}
        />
      </div>

      {/* Center 3D Oval Table Stage */}
      <div className="poker-3d-stage relative min-h-0 flex-1 w-full overflow-hidden">
        {/* Opponent Pods Positioned Around Oval */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {seats.map((seat) => {
            const pid = seat.playerId;
            const bid = state.bids[pid];
            const won = state.tricksWon[pid] ?? 0;
            const score = state.scores[pid] ?? 0;
            const cardCount = state.handCounts[pid] ?? 0;
            const isDealer = state.dealerId === pid;
            const isTurn =
              (state.phase === "bid" || state.phase === "play") &&
              state.currentTurnId === pid &&
              !showingResolvedTrick;
            const isTrickWinner = showingResolvedTrick && heldLastTrick?.winnerId === pid;

            const { style: posStyle, isRightSide, isTopSeat } = getOvalSeatPlacement(seat, 51);
            const visibleBacks = Math.min(4, cardCount);

            return (
              <div
                key={pid}
                style={posStyle}
                className={`pointer-events-auto absolute flex items-center gap-1.5 transition-transform duration-200 ${
                  isTopSeat
                    ? "flex-row"
                    : isRightSide
                      ? "flex-row-reverse"
                      : "flex-row"
                }`}
              >
                <div className="relative flex flex-col items-center">
                  <GamePlayerAvatar
                    name={getPlayerName(pid)}
                    avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    isActive={isTurn}
                    isWinner={isTrickWinner || state.winnerIds.includes(pid)}
                    isSpeaking={voiceSpeakingIds.includes(pid)}
                    voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                    size="sm"
                    hideName
                  />
                  {isDealer && (
                    <span className="absolute -left-1 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-[#FFD43B] text-[9px] font-black text-[#170B2B] shadow">
                      D
                    </span>
                  )}
                </div>

                <div
                  className={`flex flex-col rounded-2xl border px-2.5 py-1 shadow-lg backdrop-blur ${
                    isTrickWinner
                      ? "border-[#FFD43B] bg-amber-950/85 ring-2 ring-[#FFD43B]/60"
                      : isTurn
                        ? "border-cyan-400 bg-slate-900/95"
                        : "border-white/15 bg-[#120926]/85"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="max-w-[74px] truncate text-[11px] font-black text-white">
                      {getPlayerName(pid)}
                    </span>
                    <span className="text-[10px] font-black tabular-nums text-[#FFD43B]">
                      {score}pt
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-extrabold">
                    <span className={won >= (bid ?? 99) ? "text-emerald-400" : "text-emerald-200"}>
                      Won {won}/{bid ?? "?"}
                    </span>
                    {visibleBacks > 0 && (
                      <div className="hidden items-center sm:flex">
                        {Array.from({ length: visibleBacks }).map((_, i) => (
                          <div key={i} className={i > 0 ? "-ml-4 scale-75" : "scale-75"}>
                            <PokerCard card={null} size="xs" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 3D Tilted Casino Oval Felt Table */}
        <div
          style={
            {
              left: "50%",
              top: "51%",
              background: boardTheme.tableFeltBg,
              "--poker-rim-border": boardTheme.tableRimBorder
            } as CSSProperties
          }
          className="poker-oval-table absolute z-10 flex h-[60%] min-h-[168px] max-h-[380px] w-[72%] min-w-[248px] max-w-[690px] flex-col items-center justify-center rounded-[999px] px-4 py-3 transition-[background,box-shadow] duration-300 sm:h-[62%] sm:w-[66%]"
        >
          {/* Inner recessed race-track felt trim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2.5 rounded-[999px] border border-[#FFD43B]/25 bg-[radial-gradient(ellipse_at_50%_40%,rgba(255,255,255,0.12),transparent_70%)] shadow-inner sm:inset-3.5"
          />

          {/* Embossed Center Felt Stage (counter-tilted cleanly toward viewer) */}
          <div
            style={{ transform: "translateZ(18px) rotateX(-12deg)" }}
            className="relative z-10 flex h-full w-full flex-col items-center justify-center"
          >
            {/* Subtle Felt Watermark */}
            <div className="pointer-events-none flex flex-col items-center opacity-25">
              <span className="text-2xl leading-none text-white sm:text-3xl">♠</span>
              <span className="text-[9px] font-black uppercase tracking-[0.25em] text-white">
                Callbreak
              </span>
            </div>

            {/* Lead Suit Chip */}
            {state.phase === "play" && state.leadSuit && !showingResolvedTrick && (
              <div className="pointer-events-none absolute top-0.5 rounded-full border border-white/20 bg-black/45 px-2.5 py-0.5 text-[10px] font-black text-white">
                Lead: {SUIT_NAME[state.leadSuit]}
              </div>
            )}

            {/* Directional 3D Trick Cards */}
            {activePlays.length > 0 && !showRoundSummary && (
              <div className="pointer-events-none absolute inset-1 sm:inset-3">
                {activePlays.map((play) => {
                  const isWinningPlay =
                    showingResolvedTrick &&
                    heldLastTrick?.winningCardId === play.card.id;
                  return (
                    <div
                      key={`${heldLastTrick?.trickNumber ?? state.trickNumber}-${play.playerId}-${play.card.id}`}
                      style={getTrickCardSlotStyle(play.playerId)}
                      className="absolute flex flex-col items-center gap-0.5"
                    >
                      {isWinningPlay && (
                        <span className="flex items-center gap-0.5 rounded-full bg-[#FFD43B] px-1.5 py-0.5 text-[9px] font-black text-[#170B2B] shadow-md">
                          <Crown className="h-2.5 w-2.5 fill-current" />
                          WIN
                        </span>
                      )}
                      <CallbreakCard3D
                        card={play.card}
                        size="md"
                        winner={isWinningPlay}
                        throwVector={
                          showingResolvedTrick ? undefined : getSeatVector(play.playerId)
                        }
                      />
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-black shadow ${
                          isWinningPlay
                            ? "bg-[#FFD43B] text-[#170B2B]"
                            : "bg-slate-950/85 text-white"
                        }`}
                      >
                        {getPlayerName(play.playerId)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Trick Winner & Explanation Banner Right Over Center Felt */}
            {showingResolvedTrick && heldLastTrick && (
              <div className="pointer-events-none relative z-30 mt-1 flex flex-col items-center gap-0.5 rounded-2xl border-2 border-[#FFD43B] bg-[#160B2E]/95 px-3.5 py-1.5 text-center shadow-[0_0_26px_rgba(255,212,59,0.5)]">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#FFD43B]">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>
                    {getPlayerName(heldLastTrick.winnerId)} wins Trick #
                    {heldLastTrick.trickNumber ?? state.trickNumber}!
                  </span>
                </div>
                {heldLastTrick.reason && (
                  <p className="text-[10px] font-extrabold text-emerald-300">
                    {heldLastTrick.reason}
                  </p>
                )}
              </div>
            )}

            {/* Waiting Prompt When Table Is Empty */}
            {activePlays.length === 0 && !showRoundSummary && state.phase !== "match_over" && (
              <div className="relative z-20 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-extrabold text-emerald-100 backdrop-blur">
                {state.phase === "bid"
                  ? isMyTurn
                    ? "Your turn to bid tricks (1–8)"
                    : `Waiting for ${getPlayerName(state.currentTurnId ?? "")} to bid...`
                  : isMyTurn
                    ? "Lead any card onto the table!"
                    : `${getPlayerName(state.currentTurnId ?? "")} to lead...`}
              </div>
            )}

            {/* Round Complete Scorecard Overlay */}
            {showRoundSummary && (
              <div className="relative z-30 flex w-[92%] max-w-md flex-col items-center gap-2 rounded-2xl border-2 border-[#FFD43B]/60 bg-[#120829]/95 p-3 text-white shadow-2xl backdrop-blur">
                <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#FFD43B]">
                  <Sparkles className="h-4 w-4" />
                  <span>Round {state.round} Complete</span>
                </div>
                {lastRoundSummary && (
                  <div className="grid w-full grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-4">
                    {state.playerOrder.map((pid) => {
                      const bid = lastRoundSummary.bids[pid] ?? 0;
                      const won = lastRoundSummary.tricksWon[pid] ?? 0;
                      const delta = lastRoundSummary.deltas[pid] ?? 0;
                      return (
                        <div
                          key={pid}
                          className="flex flex-col items-center rounded-xl border border-white/10 bg-white/5 px-2 py-1"
                        >
                          <span className="max-w-full truncate font-black">
                            {getPlayerName(pid)}
                          </span>
                          <span className="text-[10px] text-slate-300">
                            {won}/{bid} tricks
                          </span>
                          <span
                            className={`font-black ${
                              delta >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {delta >= 0 ? `+${delta}` : delta}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    sendGameAction({ type: "next_round" });
                  }}
                  className="rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-1.5 text-xs font-black text-slate-950 shadow-lg active:scale-95"
                >
                  Deal Round {state.round + 1} →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Interactive Deck: Bid Panel OR Fanned 3D Player Hand */}
      <div className="relative z-20 mx-auto w-full max-w-4xl shrink-0 border-t border-white/10 bg-[#0A101E]/95 px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:rounded-t-3xl sm:border sm:px-4">
        {/* Viewer Status Row */}
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GamePlayerAvatar
              name="You"
              avatarUrl={viewerAvatarUrl}
              isActive={
                (state.phase === "bid" || state.phase === "play") &&
                isMyTurn &&
                !showingResolvedTrick
              }
              isWinner={state.winnerIds.includes(viewerId)}
              isSpeaking={voiceSpeakingIds.includes(viewerId)}
              voiceState={resolveAvatarVoiceState(viewerId, voicePeerIds, voiceMutedIds)}
              size="sm"
              hideName
            />
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white">You</span>
                {state.dealerId === viewerId && (
                  <span className="rounded bg-[#FFD43B] px-1 text-[9px] font-black text-[#170B2B]">
                    DEALER
                  </span>
                )}
                <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-300">
                  {myScore} pts
                </span>
              </div>
              <p className="text-[10px] font-bold text-emerald-300">
                Won {myWon} / Bid {myBid ?? "—"} · {state.myHand.length} cards
              </p>
            </div>
          </div>

          <div className="text-right">
            {state.phase === "play" && isMyTurn && !showingResolvedTrick ? (
              <span className="rounded-full border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 text-[10px] font-black text-cyan-200">
                {state.leadSuit
                  ? `Follow ${SUIT_NAME[state.leadSuit]} or Trump ♠`
                  : "Lead a Card!"}
              </span>
            ) : (
              <span className="text-[10px] font-bold text-slate-300">{state.lastEvent}</span>
            )}
          </div>
        </div>

        {/* Inline Bidding Pills When It's Your Turn to Bid */}
        {state.phase === "bid" && isMyTurn && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/40 bg-amber-950/35 px-3 py-2">
            <div className="text-[11px] font-bold text-amber-200">
              <span className="font-black text-[#FFD43B]">Call Your Bid:</span>{" "}
              {spadesCount} ♠ Trumps · {faceCount} Face · Suggested:{" "}
              <span className="font-black text-white">{recommendedBid}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    playSound("chip");
                    sendGameAction({ type: "bid", amount: n });
                  }}
                  className={`h-8 w-8 rounded-xl border text-xs font-black transition active:scale-90 sm:h-9 sm:w-9 ${
                    n === recommendedBid
                      ? "border-white bg-gradient-to-b from-[#FFE066] to-[#F59E0B] text-[#170B2B] ring-2 ring-amber-300/60"
                      : "border-amber-400/50 bg-slate-900 text-amber-300 hover:bg-amber-400 hover:text-slate-950"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Fanned 3D Interactive Player Hand */}
        <div className="flex items-end justify-start overflow-x-auto px-3 pb-1 pt-3 sm:justify-center no-scrollbar">
          {state.myHand.map((card, idx) => {
            const playable =
              state.phase === "play" &&
              isMyTurn &&
              !showingResolvedTrick &&
              legalSet.has(card.id);
            const muted =
              state.phase === "play" &&
              isMyTurn &&
              !showingResolvedTrick &&
              !legalSet.has(card.id);
            const tilt = (idx - (state.myHand.length - 1) / 2) * 1.4;
            return (
              <button
                key={card.id}
                type="button"
                disabled={!playable}
                onClick={() => {
                  triggerHaptic(12);
                  playSound("card");
                  sendGameAction({ type: "play_card", cardId: card.id });
                }}
                style={{
                  zIndex: playable ? 20 + idx : idx + 1,
                  transform: playable
                    ? `translate3d(0, -10px, 0) rotate(${(tilt * 0.5).toFixed(1)}deg)`
                    : `rotate(${tilt.toFixed(1)}deg)`
                }}
                className={`gm-card-fan-btn relative shrink-0 ${
                  idx > 0 ? "-ml-2.5 sm:-ml-1.5" : ""
                } ${
                  playable
                    ? "cursor-pointer hover:-translate-y-4 active:scale-95"
                    : "cursor-default"
                }`}
              >
                <CallbreakCard3D
                  card={card}
                  size="md"
                  highlighted={playable}
                  dimmed={muted}
                  dealDelayMs={Math.min(idx * 24, 280)}
                />
              </button>
            );
          })}
        </div>
      </div>

      <GameResultModal
        open={state.phase === "match_over" && !showingResolvedTrick}
        title="Callbreak Champion!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Tie"
        }
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players)
            : null
        }
        subtitle={`${state.lastEvent} · Final Scores: ${state.playerOrder
          .map((pid) => `${getPlayerName(pid)} ${state.scores[pid] ?? 0}`)
          .join(" · ")}`}
        isHost={isHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
