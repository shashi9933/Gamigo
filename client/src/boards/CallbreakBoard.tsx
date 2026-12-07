import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";
import { Award, Crown, Sparkles, Trophy } from "lucide-react";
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

const SUIT_SYMBOL: Record<CallbreakSuit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣"
};

const SUIT_LABEL: Record<CallbreakSuit, string> = {
  spades: "Spades",
  hearts: "Hearts",
  diamonds: "Diamonds",
  clubs: "Clubs"
};

function formatRank(rank: number): string {
  if (rank === 14) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  return String(rank);
}

interface CallbreakCard3DProps {
  card: CallbreakCard;
  widthPx: number;
  heightPx: number;
  highlighted?: boolean;
  dimmed?: boolean;
  winnerGlow?: boolean;
  dealDelayMs?: number;
  compactCorner?: boolean;
}

function CallbreakCard3D({
  card,
  widthPx,
  heightPx,
  highlighted = false,
  dimmed = false,
  winnerGlow = false,
  dealDelayMs = 0,
  compactCorner = false
}: CallbreakCard3DProps) {
  const isRed = card.suit === "hearts" || card.suit === "diamonds";
  const sym = SUIT_SYMBOL[card.suit];
  const rankStr = formatRank(card.rank);
  const tight = widthPx <= 42;

  return (
    <div
      className={`relative select-none overflow-hidden rounded-[9px] border bg-gradient-to-b from-white via-[#FAF8FF] to-[#EDE9F8] shadow-[0_6px_14px_rgba(0,0,0,0.48)] transition-all duration-150 ${
        winnerGlow
          ? "animate-cb-winner-card border-[#FFD43B] ring-2 ring-[#FFD43B]"
          : highlighted
            ? "border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.45)]"
            : "border-slate-300/95"
      } ${dimmed ? "opacity-45 saturate-75" : ""}`}
      style={{
        width: `${widthPx}px`,
        height: `${heightPx}px`,
        animationDelay: dealDelayMs ? `${dealDelayMs}ms` : undefined
      }}
    >
      {/* Top-left corner index stays visible under tight 13-card overlap */}
      <div
        className={`absolute left-[3px] top-[2px] flex flex-col items-center leading-none ${
          isRed ? "text-[#DC2626]" : "text-[#0F172A]"
        }`}
      >
        <span
          className={`font-black tracking-tighter ${
            tight ? "text-[11px]" : compactCorner ? "text-xs" : "text-[13px]"
          }`}
        >
          {rankStr}
        </span>
        <span className={tight ? "text-[10px]" : "text-[11px]"}>{sym}</span>
      </div>

      {/* Center pip */}
      <div
        className={`flex h-full w-full items-center justify-center ${
          isRed ? "text-[#DC2626]/90" : "text-[#0F172A]/90"
        }`}
      >
        <span
          className={`leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
            tight ? "text-base" : widthPx < 50 ? "text-xl" : "text-2xl"
          }`}
        >
          {sym}
        </span>
      </div>

      {/* Bottom-right subtle mirrored corner */}
      {widthPx >= 40 && (
        <div
          className={`pointer-events-none absolute bottom-[2px] right-[3px] rotate-180 flex flex-col items-center leading-none opacity-85 ${
            isRed ? "text-[#DC2626]" : "text-[#0F172A]"
          }`}
        >
          <span className={tight ? "text-[9px]" : "text-[10px] font-black"}>
            {rankStr}
          </span>
        </div>
      )}
    </div>
  );
}

interface OpponentSeatPodProps {
  pid: string;
  name: string;
  avatarUrl: string;
  score: number;
  won: number;
  bid: number | null;
  cardCount: number;
  isTurn: boolean;
  isTrickWinner: boolean;
  isDealer: boolean;
  isSpeaking: boolean;
  voiceState: ReturnType<typeof resolveAvatarVoiceState>;
  layout: "top" | "side";
  compact: boolean;
}

function OpponentSeatPod({
  name,
  avatarUrl,
  score,
  won,
  bid,
  cardCount,
  isTurn,
  isTrickWinner,
  isDealer,
  isSpeaking,
  voiceState,
  layout,
  compact
}: OpponentSeatPodProps) {
  const bidLabel = bid ?? "—";

  if (layout === "top") {
    return (
      <div
        className={`relative flex items-center gap-2 rounded-2xl border px-2.5 py-1 shadow-lg backdrop-blur-md transition-all ${
          isTrickWinner
            ? "border-[#FFD43B] bg-[#2D144E]/95 ring-2 ring-[#FFD43B]/60"
            : isTurn
              ? "border-cyan-300 bg-[#1B123A]/95 ring-2 ring-cyan-400/50"
              : "border-white/15 bg-[#120A24]/90"
        }`}
      >
        <GamePlayerAvatar
          avatarUrl={avatarUrl}
          name={name}
          hideName
          size={compact ? "sm" : "md"}
          isActive={isTurn}
          isWinner={isTrickWinner}
          isSpeaking={isSpeaking}
          voiceState={voiceState}
        />
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1">
            {isTrickWinner && <Crown className="h-3 w-3 shrink-0 text-[#FFD43B]" />}
            <span className="max-w-[82px] truncate text-[11px] font-black text-white">
              {name}
            </span>
            {isDealer && (
              <span className="rounded bg-[#FFD43B] px-1 text-[8px] font-black text-[#170B2B]">
                D
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold">
            <span className="text-[#FFD43B]">{score.toFixed(1).replace(/\.0$/, "")}pt</span>
            <span className="text-emerald-300">
              {won}/{bidLabel}
            </span>
            <span className="rounded bg-white/10 px-1 py-px text-[9px] font-extrabold text-slate-200">
              {cardCount}🂠
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Side seat pod: vertical ultra-clean pill in compact portrait so it never crowds center table,
  // horizontal with optional fanned card backs on wide desktop/landscape.
  return (
    <div
      className={`relative flex flex-col items-center gap-1 rounded-2xl border p-1.5 shadow-lg backdrop-blur-md transition-all ${
        compact ? "w-[74px]" : "w-[104px] sm:w-[120px]"
      } ${
        isTrickWinner
          ? "border-[#FFD43B] bg-[#2D144E]/95 ring-2 ring-[#FFD43B]/60"
          : isTurn
            ? "border-cyan-300 bg-[#1B123A]/95 ring-2 ring-cyan-400/50"
            : "border-white/15 bg-[#120A24]/90"
      }`}
    >
      <div className="relative">
        <GamePlayerAvatar
          avatarUrl={avatarUrl}
          name={name}
          hideName
          size={compact ? "sm" : "md"}
          isActive={isTurn}
          isWinner={isTrickWinner}
          isSpeaking={isSpeaking}
          voiceState={voiceState}
        />
      </div>

      <div className="w-full text-center leading-tight">
        <p className="truncate text-[10.5px] font-black text-white">
          {name}
          {isDealer ? " · D" : ""}
        </p>
        <div className="mt-0.5 flex items-center justify-center gap-1 text-[9.5px] font-bold">
          <span className="text-[#FFD43B]">{score.toFixed(1).replace(/\.0$/, "")}pt</span>
          <span className="text-white/30">·</span>
          <span className="text-emerald-300">
            {won}/{bidLabel}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-1">
        {!compact && cardCount > 0 && (
          <div className="flex items-center">
            {Array.from({ length: Math.min(3, cardCount) }).map((_, i) => (
              <div
                key={i}
                className={`h-4 w-3 rounded-[3px] border border-amber-200/40 bg-gradient-to-br from-[#34165E] to-[#17082F] shadow ${
                  i > 0 ? "-ml-1.5" : ""
                }`}
              />
            ))}
          </div>
        )}
        <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-black text-slate-200">
          {cardCount} cards
        </span>
      </div>
    </div>
  );
}

interface SeatMapping {
  leftId: string | null;
  topId: string | null;
  rightId: string | null;
}

function resolveTableSeatOrder(playerOrder: string[], viewerId: string): SeatMapping {
  const n = playerOrder.length;
  if (n <= 1) return { leftId: null, topId: null, rightId: null };
  const myIdx = Math.max(0, playerOrder.indexOf(viewerId));
  const others: string[] = [];
  for (let i = 1; i < n; i++) {
    others.push(playerOrder[(myIdx + i) % n]!);
  }
  if (others.length === 1) {
    return { leftId: null, topId: others[0]!, rightId: null };
  }
  if (others.length === 2) {
    return { leftId: others[0]!, topId: null, rightId: others[1]! };
  }
  return {
    leftId: others[0]!,
    topId: others[1]!,
    rightId: others[2]!
  };
}

export function CallbreakBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "emerald-jade",
  turnDeadline = null,
  turnTimerSeconds: _turnTimerSeconds = 60,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: CallbreakBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const handContainerRef = useRef<HTMLDivElement | null>(null);

  const [rootSize, setRootSize] = useState<{ w: number; h: number }>({ w: 852, h: 393 });
  const [handWidth, setHandWidth] = useState<number>(600);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  const dragRef = useRef<{
    cardId: string;
    startY: number;
    movedUp: boolean;
  } | null>(null);
  const swipePlayedAtRef = useRef<number>(0);

  useLayoutEffect(() => {
    const updateSizes = () => {
      if (rootRef.current) {
        const rect = rootRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setRootSize({ w: rect.width, h: rect.height });
        }
      }
      if (handContainerRef.current) {
        const rect = handContainerRef.current.getBoundingClientRect();
        if (rect.width > 0) {
          setHandWidth(rect.width);
        }
      }
    };
    updateSizes();
    const ro = new ResizeObserver(updateSizes);
    if (rootRef.current) ro.observe(rootRef.current);
    if (handContainerRef.current) ro.observe(handContainerRef.current);
    window.addEventListener("resize", updateSizes);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateSizes);
    };
  }, []);

  // Hold finished 4-card trick on felt for 2.3s so players see all 4 cards and winner
  const [heldLastTrick, setHeldLastTrick] = useState<CallbreakLastTrick | null>(null);
  const prevTrickKeyRef = useRef<string>("");
  const prevTrickPlayCountRef = useRef<number>(state.currentTrick.length);
  const prevPhaseRef = useRef(state.phase);
  const holdTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const lt = state.lastTrick;
    if (!lt || lt.plays.length === 0) {
      prevTrickKeyRef.current = "";
      setHeldLastTrick(null);
      return;
    }
    const key = `${state.round}-${lt.trickNumber ?? ""}-${lt.plays
      .map((p) => p.card.id)
      .join(",")}`;
    if (key !== prevTrickKeyRef.current && state.currentTrick.length === 0) {
      prevTrickKeyRef.current = key;
      setHeldLastTrick(lt);
      playSound(lt.winnerId === viewerId ? "score" : "card");
      triggerHaptic([12, 18]);

      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
      holdTimerRef.current = window.setTimeout(() => {
        setHeldLastTrick(null);
        holdTimerRef.current = null;
      }, 2300);
    } else if (state.currentTrick.length > 0) {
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
  }, [state.lastTrick, state.currentTrick.length, state.round, viewerId]);

  useEffect(() => {
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      playSound(state.winnerIds?.includes(viewerId) ? "win" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerIds, viewerId]);

  const isPortrait = rootSize.h > rootSize.w * 1.05;
  const isShortLandscape = !isPortrait && rootSize.h <= 460;
  const isNarrow = rootSize.w < 460;

  const isMyTurn = state.currentTurnId === viewerId;
  const legalSet = useMemo(() => new Set(state.legalCardIds), [state.legalCardIds]);

  const seatOrder = useMemo(
    () => resolveTableSeatOrder(state.playerOrder, viewerId),
    [state.playerOrder, viewerId]
  );

  const getPlayerName = (pid: string) => {
    if (pid === viewerId) return "You";
    return players.find((p) => p.id === pid)?.name ?? "Player";
  };

  const renderAvatarUrl = (pid: string) =>
    resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players);

  const renderVoiceState = (pid: string) =>
    resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds);

  const activePlays = heldLastTrick ? heldLastTrick.plays : state.currentTrick;
  const showingResolvedTrick = Boolean(heldLastTrick);
  const myBid = state.bids[viewerId];
  const myWon = state.tricksWon[viewerId] ?? 0;
  const myScore = state.scores[viewerId] ?? 0;
  const spadesCount = state.myHand.filter((c) => c.suit === "spades").length;
  const faceCount = state.myHand.filter((c) => c.rank >= 12).length;
  const recommendedBid = Math.min(
    8,
    Math.max(1, Math.round(spadesCount * 0.75 + faceCount * 0.55))
  );

  const winnerId = state.winnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const playCardById = (cardId: string) => {
    if (state.phase !== "play" || !isMyTurn || showingResolvedTrick) return;
    if (!legalSet.has(cardId)) return;
    setSelectedCardId(null);
    triggerHaptic(12);
    playSound("card");
    sendGameAction({ type: "play_card", cardId });
  };

  // Compute responsive hand card sizing & guaranteed non-clipping overlap
  const handMetrics = useMemo(() => {
    const count = Math.max(1, state.myHand.length);
    const availW = Math.max(250, handWidth - 16);

    let cardW = 54;
    if (isShortLandscape) {
      cardW = 46;
    } else if (isPortrait) {
      cardW = Math.min(54, Math.max(38, Math.floor(availW / 8.2)));
    } else {
      cardW = Math.min(60, Math.max(46, Math.floor(availW / 10)));
    }

    const cardH = isShortLandscape
      ? Math.round(cardW * 1.24)
      : Math.round(cardW * 1.38);

    const rawTotal = count * cardW;
    let marginLeft = -6;
    if (count > 1 && rawTotal > availW) {
      const neededOverlap = Math.ceil((rawTotal - availW) / (count - 1));
      const maxOverlap = Math.floor(cardW * 0.62);
      marginLeft = -Math.min(maxOverlap, Math.max(4, neededOverlap));
    } else if (count > 1 && isShortLandscape) {
      marginLeft = -Math.min(10, Math.round(cardW * 0.16));
    }

    const trickCardW = isShortLandscape ? 38 : isPortrait ? 38 : 48;
    const trickCardH = isShortLandscape ? 50 : isPortrait ? 52 : 66;

    return { cardW, cardH, marginLeft, trickCardW, trickCardH };
  }, [state.myHand.length, handWidth, isShortLandscape, isPortrait]);

  // Trick cards sit strictly in a centered 3x3 cross grid inside the center oval,
  // cleanly isolated from outer opponent seat bays.
  const getTrickGridPosClass = (pid: string): string => {
    if (pid === viewerId) return "col-start-2 row-start-3 justify-self-center self-end";
    if (pid === seatOrder.topId)
      return "col-start-2 row-start-1 justify-self-center self-start";
    if (pid === seatOrder.leftId)
      return "col-start-1 row-start-2 justify-self-start self-center";
    if (pid === seatOrder.rightId)
      return "col-start-3 row-start-2 justify-self-end self-center";
    return "col-start-2 row-start-2 justify-self-center self-center";
  };

  const getThrowOffsetVars = (pid: string): CSSProperties => {
    if (pid === viewerId)
      return { "--cb-from-x": "0px", "--cb-from-y": "52px" } as CSSProperties;
    if (pid === seatOrder.topId)
      return { "--cb-from-x": "0px", "--cb-from-y": "-52px" } as CSSProperties;
    if (pid === seatOrder.leftId)
      return { "--cb-from-x": "-56px", "--cb-from-y": "0px" } as CSSProperties;
    return { "--cb-from-x": "56px", "--cb-from-y": "0px" } as CSSProperties;
  };

  const renderOpponent = (pid: string | null, layout: "top" | "side") => {
    if (!pid) return null;
    return (
      <OpponentSeatPod
        pid={pid}
        name={getPlayerName(pid)}
        avatarUrl={renderAvatarUrl(pid)}
        score={state.scores[pid] ?? 0}
        won={state.tricksWon[pid] ?? 0}
        bid={state.bids[pid] ?? null}
        cardCount={state.handCounts[pid] ?? 0}
        isTurn={state.currentTurnId === pid && !showingResolvedTrick}
        isTrickWinner={showingResolvedTrick && heldLastTrick?.winnerId === pid}
        isDealer={state.dealerId === pid}
        isSpeaking={voiceSpeakingIds.includes(pid)}
        voiceState={renderVoiceState(pid)}
        layout={layout}
        compact={isPortrait || isShortLandscape || isNarrow}
      />
    );
  };

  const handleCardPointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    cardId: string,
    playable: boolean
  ) => {
    if (!playable) return;
    dragRef.current = {
      cardId,
      startY: e.clientY,
      movedUp: false
    };
  };

  const handleCardPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    if (dragRef.current.startY - e.clientY >= 24) {
      dragRef.current.movedUp = true;
      setSelectedCardId(dragRef.current.cardId);
    }
  };

  const handleCardPointerUp = (cardId: string, playable: boolean) => {
    const cur = dragRef.current;
    dragRef.current = null;
    if (!playable) return;
    if (cur && cur.cardId === cardId && cur.movedUp) {
      swipePlayedAtRef.current = Date.now();
      playCardById(cardId);
    }
  };

  return (
    <div
      ref={rootRef}
      className="relative grid h-full min-h-0 w-full grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden"
    >
      <ArenaBackground theme={boardTheme} />

      {/* Top Match Status Pill + Turn Timer */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-1.5 px-2.5 pt-1 sm:px-4 sm:pt-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-full border border-white/15 bg-[#120822]/90 px-2.5 py-0.5 text-[10px] font-black shadow backdrop-blur-md sm:text-[11px]">
          <span className="text-[#FFD43B]">
            R{state.round}/{state.maxRounds}
          </span>
          <span className="text-white/25">·</span>
          <span className="text-cyan-300">T{state.trickNumber}/13</span>
          <span className="text-white/25">·</span>
          <span className="text-white">♠ TRUMP</span>
          {!isPortrait && state.lastTrick && (
            <>
              <span className="text-white/25 hidden sm:inline">|</span>
              <span className="hidden max-w-[230px] truncate font-bold text-emerald-300 sm:inline">
                Prev: {getPlayerName(state.lastTrick.winnerId)}
                {state.lastTrick.reason ? ` (${state.lastTrick.reason})` : ""}
              </span>
            </>
          )}
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "bid" || state.phase === "play"}
        />
      </div>

      {/* Center Arena: Clean 3-row x 3-col Grid so outer seats NEVER overlap center trick cards */}
      <div className="relative z-10 grid min-h-0 w-full grid-rows-[auto_minmax(0,1fr)] px-1.5 py-1 sm:px-4 sm:py-1.5">
        {/* Top Seat Row */}
        <div className="flex items-center justify-center pb-1">
          {renderOpponent(seatOrder.topId, "top")}
        </div>

        {/* Middle Row: Left Seat | Center Emerald Oval Felt | Right Seat */}
        <div className="grid min-h-0 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 sm:gap-3">
          <div className="flex items-center justify-start">
            {renderOpponent(seatOrder.leftId, "side")}
          </div>

          {/* Center Emerald Felt Oval */}
          <div className="flex h-full min-h-0 w-full items-center justify-center">
            <div
              className={`cb-table-rail relative flex w-full items-center justify-center border-[6px] border-[#613419] transition-all sm:border-[8px] ${
                isPortrait
                  ? "h-full max-h-[340px] max-w-[260px] rounded-[115px] px-2.5 py-3"
                  : isShortLandscape
                    ? "h-full max-h-[210px] max-w-[560px] rounded-[999px] px-5 py-2"
                    : "h-full max-h-[340px] max-w-[640px] rounded-[999px] px-7 py-4"
              }`}
              style={{
                background: boardTheme.tableFeltBg,
                boxShadow:
                  "inset 0 0 38px rgba(0,0,0,0.45), 0 12px 32px rgba(0,0,0,0.65)"
              }}
            >
              {/* Inner subtle gold felt ring */}
              <div
                className={`pointer-events-none absolute inset-2 border border-[#FFD43B]/20 ${
                  isPortrait ? "rounded-[105px]" : "rounded-[999px]"
                }`}
              />

              {/* Subtle Callbreak Spade Watermark */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center opacity-15">
                <span className="text-2xl text-white sm:text-3xl">♠</span>
                <span className="text-[8px] font-black uppercase tracking-[0.28em] text-white sm:text-[9px]">
                  Callbreak
                </span>
              </div>

              {/* Lead Suit Pill tucked at top of felt */}
              {state.leadSuit && !showingResolvedTrick && (
                <div className="pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#FFD43B]/45 bg-[#160B2C]/95 px-2.5 py-0.5 text-[9.5px] font-black text-[#FFD43B] shadow">
                  Lead: {SUIT_LABEL[state.leadSuit]} {SUIT_SYMBOL[state.leadSuit]}
                </div>
              )}

              {/* Dedicated Centered Trick Diamond: zero overlap with any seat */}
              {state.phase === "play" || showingResolvedTrick ? (
                <div
                  className={`relative z-10 grid grid-cols-3 grid-rows-3 items-center justify-items-center ${
                    isShortLandscape
                      ? "h-[146px] w-[190px]"
                      : isPortrait
                        ? "h-[176px] w-[166px]"
                        : "h-[205px] w-[240px]"
                  }`}
                >
                  {activePlays.map((play) => {
                    const isWinnerCard =
                      showingResolvedTrick &&
                      heldLastTrick?.winningCardId === play.card.id;
                    return (
                      <div
                        key={`${heldLastTrick?.trickNumber ?? state.trickNumber}-${play.playerId}-${play.card.id}`}
                        className={`flex flex-col items-center gap-0.5 ${getTrickGridPosClass(
                          play.playerId
                        )}`}
                      >
                        <div
                          className="animate-cb-trick-throw"
                          style={getThrowOffsetVars(play.playerId)}
                        >
                          <CallbreakCard3D
                            card={play.card}
                            widthPx={handMetrics.trickCardW}
                            heightPx={handMetrics.trickCardH}
                            winnerGlow={isWinnerCard}
                            compactCorner
                          />
                        </div>
                        <span
                          className={`max-w-[66px] truncate rounded px-1 py-px text-[8px] font-black shadow sm:text-[9px] ${
                            isWinnerCard
                              ? "bg-[#FFD43B] text-[#170B2B]"
                              : "bg-black/75 text-white"
                          }`}
                        >
                          {getPlayerName(play.playerId)}
                        </span>
                      </div>
                    );
                  })}

                  {activePlays.length === 0 && (
                    <div className="col-span-3 row-span-3 flex flex-col items-center justify-center gap-1 text-center">
                      <span className="rounded-full bg-black/35 px-3 py-1 text-[10px] font-extrabold text-emerald-100/90">
                        {isMyTurn
                          ? "Your lead — tap or slide a card up"
                          : `${getPlayerName(state.currentTurnId ?? "")}'s lead`}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative z-10 flex flex-col items-center gap-1 text-center">
                  <Sparkles className="h-4 w-4 text-[#FFD43B]" />
                  <p className="text-[11px] font-black text-white sm:text-xs">
                    {state.phase === "bid"
                      ? isMyTurn
                        ? "Choose your trick bid below"
                        : `Waiting for ${getPlayerName(state.currentTurnId ?? "")} to bid…`
                      : state.lastEvent}
                  </p>
                </div>
              )}

              {/* Trick Winner Banner centered cleanly over bottom edge of felt */}
              {showingResolvedTrick && heldLastTrick && (
                <div className="pointer-events-none absolute -bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-[#FFD43B] bg-[#160B2E]/98 px-3 py-1 text-[10px] font-black text-[#FFD43B] shadow-[0_0_24px_rgba(255,212,59,0.5)] sm:text-[11px]">
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {getPlayerName(heldLastTrick.winnerId)} wins Trick #
                    {heldLastTrick.trickNumber ?? state.trickNumber}
                    {heldLastTrick.reason ? ` · ${heldLastTrick.reason}` : ""}
                  </span>
                </div>
              )}

              {/* Round Summary Modal Overlay Inside Felt */}
              {state.phase === "round_over" && !showingResolvedTrick && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-[inherit] bg-[#120722]/92 p-3 backdrop-blur-md">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#FFD43B] sm:text-sm">
                    <Award className="h-4 w-4" />
                    <span>
                      Round {state.round}/{state.maxRounds} Complete
                    </span>
                  </div>
                  <div className="mt-2 grid w-full max-w-[360px] grid-cols-2 gap-1.5">
                    {state.playerOrder.map((pid) => {
                      const latest = state.roundHistory[state.roundHistory.length - 1];
                      const delta = latest?.deltas[pid] ?? 0;
                      return (
                        <div
                          key={pid}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-[10.5px]"
                        >
                          <span className="truncate font-bold text-white">
                            {getPlayerName(pid)}
                          </span>
                          <span
                            className={`font-black ${
                              delta >= 0 ? "text-emerald-300" : "text-rose-300"
                            }`}
                          >
                            {delta >= 0 ? "+" : ""}
                            {delta.toFixed(1).replace(/\.0$/, "")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      sendGameAction({ type: "next_round" });
                    }}
                    className="mt-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-1.5 text-xs font-black text-slate-950 shadow-lg transition active:scale-95"
                  >
                    Start Round {state.round + 1}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end">
            {renderOpponent(seatOrder.rightId, "side")}
          </div>
        </div>
      </div>

      {/* Bottom Player Dock: Bidding Tray + Player Info + Full-Fit Dynamically Overlapped 13-Card Hand */}
      <div
        className={`relative z-20 flex flex-col border-t border-white/15 bg-[#120822]/95 shadow-[0_-8px_28px_rgba(0,0,0,0.65)] backdrop-blur-md pb-[max(0.45rem,env(safe-area-inset-bottom))] ${
          isShortLandscape ? "gap-1 px-2.5 pt-1" : "gap-1.5 px-2.5 pt-1.5 sm:px-4"
        }`}
      >
        {/* Bid Tray floating cleanly when it's your bid turn */}
        {state.phase === "bid" && isMyTurn && (
          <div className="mx-auto flex w-full max-w-[540px] flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-[#FFD43B]/45 bg-[#20103D]/95 px-2.5 py-1.5 shadow-xl">
            <div className="text-[10.5px] font-bold text-[#E9D5FF] sm:text-xs">
              <span className="font-black text-[#FFD43B]">Bid Tricks: </span>
              <span>
                {spadesCount}♠ · {faceCount} Face · Best:{" "}
                <strong className="text-white">{recommendedBid}</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    playSound("chip");
                    sendGameAction({ type: "bid", amount: n });
                  }}
                  className={`h-7 w-7 rounded-lg border text-xs font-black transition active:scale-90 sm:h-8 sm:w-8 ${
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

        {/* Compact Player Info + Turn Hint Bar */}
        <div className="mx-auto flex w-full max-w-[820px] items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <GamePlayerAvatar
              avatarUrl={viewerAvatarUrl}
              name="You"
              hideName
              size={isShortLandscape ? "sm" : "md"}
              isActive={isMyTurn && !showingResolvedTrick}
              isWinner={showingResolvedTrick && heldLastTrick?.winnerId === viewerId}
              isSpeaking={voiceSpeakingIds.includes(viewerId)}
              voiceState={renderVoiceState(viewerId)}
            />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white">You</span>
                {state.dealerId === viewerId && (
                  <span className="rounded bg-[#FFD43B] px-1 text-[8px] font-black text-[#170B2B]">
                    DEALER
                  </span>
                )}
                <span className="rounded-full bg-white/10 px-1.5 py-px text-[9.5px] font-black text-[#FFD43B]">
                  {myScore.toFixed(1).replace(/\.0$/, "")} pts
                </span>
              </div>
              <p className="text-[10px] font-bold text-emerald-300">
                Won {myWon} / Bid {myBid ?? "—"} · {state.myHand.length} cards
              </p>
            </div>
          </div>

          <div
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black sm:text-[11px] ${
              isMyTurn && state.phase === "play" && !showingResolvedTrick
                ? "border border-cyan-300/70 bg-cyan-500/20 text-cyan-200"
                : "bg-white/10 text-[#D8C9EA]"
            }`}
          >
            {state.phase === "play" && isMyTurn && !showingResolvedTrick
              ? state.leadSuit
                ? `Play ${SUIT_LABEL[state.leadSuit]} ${SUIT_SYMBOL[state.leadSuit]} or ♠`
                : "Your Lead"
              : state.phase === "bid"
                ? isMyTurn
                  ? "Pick Bid"
                  : `${getPlayerName(state.currentTurnId ?? "")} bidding…`
                : showingResolvedTrick
                  ? `${getPlayerName(heldLastTrick!.winnerId)} won trick`
                  : `${getPlayerName(state.currentTurnId ?? "")}'s turn`}
          </div>
        </div>

        {/* Full-Width Adaptive Player Hand: All 13 cards guaranteed inside viewport */}
        <div
          ref={handContainerRef}
          className="cb-hand-strip mx-auto flex w-full max-w-[920px] items-end overflow-x-auto overflow-y-visible pt-1.5"
          style={{
            minHeight: `${handMetrics.cardH + 12}px`
          }}
        >
          <div className="mx-auto flex w-fit items-end justify-center px-1">
            {state.myHand.map((card, idx) => {
              const playable =
                state.phase === "play" &&
                isMyTurn &&
                !showingResolvedTrick &&
                legalSet.has(card.id);
              const dimmed =
                state.phase === "play" &&
                isMyTurn &&
                !showingResolvedTrick &&
                !legalSet.has(card.id);
              const isSelected = selectedCardId === card.id;

              const mid = (state.myHand.length - 1) / 2;
              const offset = idx - mid;
              const archLift = isShortLandscape ? 0 : Math.abs(offset) * 0.45;
              const tiltDeg = isShortLandscape
                ? 0
                : Math.max(-3.5, Math.min(3.5, offset * 0.45));

              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!playable}
                  onPointerDown={(e) => handleCardPointerDown(e, card.id, playable)}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={() => handleCardPointerUp(card.id, playable)}
                  onPointerCancel={() => {
                    dragRef.current = null;
                  }}
                  onClick={() => {
                    if (Date.now() - swipePlayedAtRef.current < 300) return;
                    playCardById(card.id);
                  }}
                  style={{
                    marginLeft: idx > 0 ? `${handMetrics.marginLeft}px` : "0px",
                    zIndex: isSelected ? 50 : playable ? 20 + idx : idx + 1,
                    transform: isSelected
                      ? "translateY(-12px) scale(1.06)"
                      : `translateY(${archLift}px) rotate(${tiltDeg.toFixed(1)}deg)`
                  }}
                  className={`relative shrink-0 touch-manipulation transition-transform duration-150 ease-out focus:outline-none ${
                    playable
                      ? "cursor-pointer hover:z-40 hover:-translate-y-2.5 active:-translate-y-3"
                      : "cursor-default"
                  }`}
                  aria-label={`${formatRank(card.rank)} of ${card.suit}`}
                >
                  <CallbreakCard3D
                    card={card}
                    widthPx={handMetrics.cardW}
                    heightPx={handMetrics.cardH}
                    highlighted={playable || isSelected}
                    dimmed={dimmed}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <GameResultModal
        open={state.phase === "match_over" && !showingResolvedTrick}
        title="Callbreak Champion!"
        winnerName={
          winnerPlayer
            ? winnerPlayer.id === viewerId
              ? "You"
              : winnerPlayer.name
            : "Winner"
        }
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players)
            : null
        }
        subtitle={state.lastEvent}
        isHost={Boolean(players.find((p) => p.id === viewerId)?.isHost)}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
        extraContent={
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-left text-xs">
            {state.playerOrder.map((pid) => (
              <div
                key={pid}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5"
              >
                <span className="truncate font-bold text-white">
                  {getPlayerName(pid)}
                </span>
                <span className="font-black text-[#FFD43B]">
                  {(state.scores[pid] ?? 0).toFixed(1).replace(/\.0$/, "")}
                </span>
              </div>
            ))}
          </div>
        }
      />
    </div>
  );
}
