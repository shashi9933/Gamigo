import { useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { ChessPublicState } from "@shared/games/chess/types";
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

interface ChessBoardProps {
  state: ChessPublicState;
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

const PIECE_UNICODE: Record<string, string> = {
  wp: "♙",
  wn: "♘",
  wb: "♗",
  wr: "♖",
  wq: "♕",
  wk: "♔",
  bp: "♟",
  bn: "♞",
  bb: "♝",
  br: "♜",
  bq: "♛",
  bk: "♚"
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

export function ChessBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "cyber-cyan",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: ChessBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const [selectedSq, setSelectedSq] = useState<Square | null>(null);
  const [promoMove, setPromoMove] = useState<{ from: Square; to: Square } | null>(null);
  const prevMovesLenRef = useRef<number>(state.pgnMoves.length);
  const prevPhaseRef = useRef(state.phase);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isBlack = state.playerOrder[1] === viewerId;
  const myColor = isBlack ? "b" : "w";
  const isMyTurn = state.phase === "playing" && state.currentTurnId === viewerId;

  const chess = useMemo(() => new Chess(state.fen), [state.fen]);
  const boardGrid = useMemo(() => chess.board(), [chess]);

  const legalMovesFromSelected = useMemo(() => {
    if (!selectedSq || !isMyTurn) return [];
    return chess.moves({ square: selectedSq, verbose: true });
  }, [chess, selectedSq, isMyTurn]);

  const legalTargetMap = useMemo(() => {
    const map = new Map<string, { capture: boolean; promotion: boolean }>();
    for (const m of legalMovesFromSelected) {
      map.set(m.to, {
        capture: m.isCapture() || m.isEnPassant(),
        promotion: m.isPromotion()
      });
    }
    return map;
  }, [legalMovesFromSelected]);

  useEffect(() => {
    setSelectedSq(null);
    setPromoMove(null);
    if (state.pgnMoves.length > prevMovesLenRef.current) {
      prevMovesLenRef.current = state.pgnMoves.length;
      const lastSan = state.pgnMoves[state.pgnMoves.length - 1] ?? "";
      if (lastSan.includes("+") || lastSan.includes("#")) {
        playSound("uno");
      } else if (lastSan.includes("x")) {
        playSound("capture");
      } else {
        playSound("wood_tap");
      }
    }
    if (state.phase === "match_over" && prevPhaseRef.current !== "match_over") {
      const won = state.winnerIds.includes(viewerId);
      const draw = state.winnerIds.length !== 1;
      playSound(won ? "win" : draw ? "draw" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevPhaseRef.current = state.phase;
  }, [state.pgnMoves, state.pgnMoves.length, state.phase, state.fen, state.winnerIds, viewerId]);

  const p0Id = state.playerOrder[0];
  const p1Id = state.playerOrder[1];
  const p0 = players.find((p) => p.id === p0Id);
  const p1 = players.find((p) => p.id === p1Id);

  const winnerId = state.winnerIds.length === 1 ? state.winnerIds[0]! : null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  const displayRows = isBlack ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayCols = isBlack ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const handleSquareClick = (sq: Square, piece: { color: "w" | "b"; type: string } | null) => {
    if (!isMyTurn) return;

    const targetInfo = legalTargetMap.get(sq);
    if (selectedSq && targetInfo) {
      if (targetInfo.promotion) {
        setPromoMove({ from: selectedSq, to: sq });
        return;
      }
      triggerHaptic(10);
      sendGameAction({ type: "move", from: selectedSq, to: sq });
      setSelectedSq(null);
      return;
    }

    if (piece && piece.color === myColor) {
      playSound("select");
      triggerHaptic(6);
      setSelectedSq(selectedSq === sq ? null : sq);
      return;
    }

    setSelectedSq(null);
  };

  const confirmPromotion = (piece: "q" | "r" | "b" | "n") => {
    if (!promoMove) return;
    triggerHaptic(12);
    sendGameAction({
      type: "move",
      from: promoMove.from,
      to: promoMove.to,
      promotion: piece
    });
    setPromoMove(null);
    setSelectedSq(null);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#120A24]">
      <ArenaBackground theme={boardTheme} />

      {/* Top Player Bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-slate-300/40 bg-[#1F123A]/90 px-2.5 py-1.5 shadow-lg">
          <GamePlayerAvatar
            name={p0Id === viewerId ? "You" : p0?.name ?? "White"}
            avatarUrl={resolvePlayerAvatarUrl(p0Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p0Id}
            isWinner={state.winnerIds.includes(p0Id)}
            isSpeaking={voiceSpeakingIds.includes(p0Id)}
            voiceState={resolveAvatarVoiceState(p0Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
          <div>
            <p className="text-[11px] font-black text-white">♔ White</p>
            <p className="text-[10px] font-semibold text-indigo-200">
              {state.currentTurnId === p0Id && state.phase === "playing" ? "Thinking…" : "Ready"}
            </p>
          </div>
        </div>

        <TurnTimer
          turnDeadline={turnDeadline}
          pausedRemainingMs={null}
          isPlaying={state.phase === "playing"}
        />

        <div className="flex items-center gap-2 rounded-2xl border border-indigo-400/40 bg-[#1F123A]/90 px-2.5 py-1.5 shadow-lg">
          <div className="text-right">
            <p className="text-[11px] font-black text-white">♚ Black</p>
            <p className="text-[10px] font-semibold text-indigo-200">
              {state.currentTurnId === p1Id && state.phase === "playing" ? "Thinking…" : "Ready"}
            </p>
          </div>
          <GamePlayerAvatar
            name={p1Id === viewerId ? "You" : p1?.name ?? "Black"}
            avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
            isActive={state.phase === "playing" && state.currentTurnId === p1Id}
            isWinner={state.winnerIds.includes(p1Id)}
            isSpeaking={voiceSpeakingIds.includes(p1Id)}
            voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
            size="sm"
          />
        </div>
      </div>

      {/* 8x8 Chess Board */}
      <div
        style={{ width: "min(94vw, 400px, calc(100dvh - 225px))" }}
        className="relative z-10 mx-auto my-1 flex flex-col items-center px-2"
      >
        <div className="gm-board-3d-frame w-full overflow-hidden rounded-2xl border-[4px] border-indigo-400/60 bg-[#1E1B4B] p-1.5">
          <div className="grid grid-cols-8 overflow-hidden rounded-xl border border-black/40">
            {displayRows.map((r) =>
              displayCols.map((c) => {
                const sq = `${FILES[c]}${RANKS[r]}` as Square;
                const isDark = (r + c) % 2 === 1;
                const piece = boardGrid[r]?.[c] ?? null;
                const isSelected = selectedSq === sq;
                const isLast = state.lastMove?.from === sq || state.lastMove?.to === sq;
                const targetInfo = legalTargetMap.get(sq);
                const isCheckedKing =
                  state.inCheck &&
                  piece?.type === "k" &&
                  piece.color === chess.turn();

                const symbol = piece ? PIECE_UNICODE[`${piece.color}${piece.type}`] : "";

                return (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => handleSquareClick(sq, piece)}
                    aria-label={`Square ${sq}`}
                    className={`relative flex aspect-square items-center justify-center select-none transition-colors ${
                      isCheckedKing
                        ? "bg-rose-600/90"
                        : isSelected
                          ? "bg-amber-400/80"
                          : isLast
                            ? isDark
                              ? "bg-indigo-700/85"
                              : "bg-amber-200/85"
                            : isDark
                              ? "bg-[#4338CA]"
                              : "bg-[#E2E8F0]"
                    }`}
                  >
                    {targetInfo && !targetInfo.capture && (
                      <span className="h-3 w-3 rounded-full bg-emerald-500/80 ring-2 ring-white/50" />
                    )}
                    {targetInfo && targetInfo.capture && (
                      <span className="pointer-events-none absolute inset-1 rounded-full border-[3px] border-rose-500/90" />
                    )}
                    {symbol && (
                      <span
                        className={`text-[26px] leading-none sm:text-[31px] ${
                          piece?.color === "w"
                            ? "text-white drop-shadow-[0_2px_2px_rgba(15,23,42,0.95)]"
                            : "text-slate-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.65)]"
                        }`}
                      >
                        {symbol}
                      </span>
                    )}
                    {c === displayCols[0] && (
                      <span
                        className={`pointer-events-none absolute left-0.5 top-0.5 text-[8px] font-bold ${
                          isDark ? "text-indigo-200/70" : "text-slate-600/80"
                        }`}
                      >
                        {RANKS[r]}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="mt-2 flex w-full items-center justify-between gap-2 px-1">
          <p className="truncate rounded-full bg-[#1F123A]/90 px-3 py-1 text-xs font-bold text-indigo-100 ring-1 ring-white/15">
            {state.inCheck && state.phase === "playing"
              ? "⚠️ Check!"
              : isMyTurn
                ? `Your turn (${isBlack ? "Black" : "White"})`
                : state.lastEvent}
          </p>
          {state.phase === "playing" && (viewerId === p0Id || viewerId === p1Id) && (
            <button
              type="button"
              onClick={() => sendGameAction({ type: "resign" })}
              className="shrink-0 rounded-full border border-rose-400/50 bg-rose-950/70 px-3 py-1 text-[11px] font-extrabold text-rose-200 hover:bg-rose-900"
            >
              Resign
            </button>
          )}
        </div>
      </div>

      {/* Promotion Picker Modal */}
      {promoMove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="rounded-2xl border border-indigo-400/50 bg-[#1B1035] p-4 text-center shadow-2xl">
            <p className="mb-3 text-sm font-black text-white">Promote Pawn</p>
            <div className="flex gap-2">
              {(["q", "r", "b", "n"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => confirmPromotion(p)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-2xl text-white hover:bg-indigo-500"
                >
                  {PIECE_UNICODE[`${myColor}${p}`]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <GameResultModal
        open={state.phase === "match_over"}
        title={state.winnerIds.length === 1 ? "Checkmate & Victory!" : "Chess Draw!"}
        winnerName={
          winnerPlayer
            ? winnerPlayer.id === viewerId
              ? "You"
              : winnerPlayer.name
            : "Draw"
        }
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
