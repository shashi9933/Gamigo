import { useEffect, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { UnoCard, UnoColor, UnoPublicState } from "@shared/games/uno/types";
import { useVoiceSpeakingIds, type VoiceChatController } from "../hooks/useVoiceChat";
import type { ThemeId } from "../utils/profile";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { UnoPlayerSeats } from "../components/gameplay/uno/UnoPlayerSeats";
import { Uno3DTable } from "../components/gameplay/uno/Uno3DTable";
import { UnoPenaltyEffect } from "../components/gameplay/uno/UnoPenaltyEffect";
import { UnoPlayerHand } from "../components/gameplay/uno/UnoPlayerHand";
import { UnoActionBar } from "../components/gameplay/uno/UnoActionBar";
import { UnoColorPicker } from "../components/gameplay/uno/UnoColorPicker";

interface UnoTableProps {
  state: UnoPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  theme: ThemeId;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  unreadChat?: boolean;
  onOpenChat: () => void;
  voice?: VoiceChatController;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

function isPlayableClient(state: UnoPublicState, card: UnoCard): boolean {
  if (state.pendingDrawCount > 0 && state.pendingDrawType) {
    if (state.config.stacking === "off") return false;
    if (state.config.stacking === "standard") {
      return state.pendingDrawType === "draw2"
        ? card.value === "draw2"
        : card.value === "wild4";
    }
    return state.pendingDrawType === "draw2"
      ? card.value === "draw2" || card.value === "wild4"
      : card.value === "wild4";
  }
  if (card.color === "wild") return true;
  if (card.color === state.activeColor) return true;
  return card.value === state.topCard.value;
}

export function UnoTable({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  theme,
  boardThemeId = "violet-lounge",
  onChangeBoardTheme,
  unreadChat = false,
  onOpenChat,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: UnoTableProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [wildPickerCard, setWildPickerCard] = useState<{
    card: UnoCard;
    isJumpIn: boolean;
  } | null>(null);

  const me = players.find((p) => p.id === viewerId);
  const meHost = Boolean(me?.isHost);
  const currentTurnId = state.playerOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === "playing" && currentTurnId === viewerId;
  const highContrast = theme === "high-contrast";

  const prevTopCardIdRef = useRef(state.topCard.id);
  const prevPendingDrawRef = useRef(state.pendingDrawCount);
  const prevPhaseRef = useRef(state.phase);

  useEffect(() => {
    if (state.pendingDrawCount > prevPendingDrawRef.current) {
      playSound("penalty");
    } else if (state.topCard.id !== prevTopCardIdRef.current) {
      playSound("card");
    }
    if (
      (state.phase === "round_over" || state.phase === "match_over") &&
      prevPhaseRef.current === "playing"
    ) {
      const iWon = state.matchWinnerId === viewerId || state.roundWinnerId === viewerId;
      playSound(iWon ? "win" : "loss");
      triggerHaptic([15, 25, 20]);
    }
    prevTopCardIdRef.current = state.topCard.id;
    prevPendingDrawRef.current = state.pendingDrawCount;
    prevPhaseRef.current = state.phase;
  }, [
    state.topCard.id,
    state.pendingDrawCount,
    state.phase,
    state.matchWinnerId,
    state.roundWinnerId,
    viewerId
  ]);

  const canJumpInCard = (card: UnoCard) =>
    state.phase === "playing" &&
    state.config.jumpInRule &&
    !isMyTurn &&
    state.pendingDrawCount === 0 &&
    !state.pendingAction &&
    card.color === state.topCard.color &&
    card.value === state.topCard.value;

  const canPlayCard = (card: UnoCard) => {
    if (state.pendingAction?.type === "drawn_playable") {
      return state.pendingAction.cardId === card.id;
    }
    if (state.pendingAction?.type === "wild4_challenge") {
      return state.config.stacking !== "off" && card.value === "wild4";
    }
    if (state.pendingAction) return false;
    return isPlayableClient(state, card);
  };

  const playCardImmediate = (card: UnoCard) => {
    const jumpIn = canJumpInCard(card);
    const turnPlay = isMyTurn && canPlayCard(card);
    if (!turnPlay && !jumpIn) return;

    if (card.color === "wild") {
      setWildPickerCard({ card, isJumpIn: jumpIn });
      setSelectedCardId(null);
      return;
    }

    playSound("card");
    triggerHaptic(15);
    setSelectedCardId(null);
    sendGameAction({
      type: jumpIn ? "jump_in" : "play_card",
      cardId: card.id
    });
  };

  const handleCardTap = (card: UnoCard) => {
    const jumpIn = canJumpInCard(card);
    const turnPlay = isMyTurn && canPlayCard(card);
    if (!turnPlay && !jumpIn) return;

    if (selectedCardId !== card.id) {
      setSelectedCardId(card.id);
      playSound("select");
      triggerHaptic(8);
      return;
    }

    playCardImmediate(card);
  };

  const handleChooseWildColor = (color: UnoColor) => {
    if (!wildPickerCard) return;
    playSound("card");
    triggerHaptic(15);
    sendGameAction({
      type: wildPickerCard.isJumpIn ? "jump_in" : "play_card",
      cardId: wildPickerCard.card.id,
      chosenColor: color
    });
    setWildPickerCard(null);
  };

  const canCallUno =
    state.phase === "playing" &&
    state.myHand.length > 0 &&
    state.myHand.length <= 2 &&
    !state.unoCalled[viewerId];

  const catchTargetId =
    state.catchablePlayerIds.find((id) => id !== viewerId) ?? null;

  const winnerPlayer = state.roundWinnerId
    ? players.find((p) => p.id === state.roundWinnerId)
    : null;

  const boardTheme = getBoardTheme(boardThemeId);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[#170B2B]">
      <ArenaBackground theme={boardTheme} />

      {/* Center Horizontal Oval Table + Equal-Spaced Players Stage */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-between px-2 pb-1 pt-1 sm:pt-2">
        <div className="uno-3d-stage relative mx-auto min-h-[155px] w-full max-w-[1140px] flex-1">
          <Uno3DTable
            state={state}
            viewerId={viewerId}
            isMyTurn={isMyTurn}
            highContrast={highContrast}
            boardTheme={boardTheme}
            statusBanner={!state.pendingAction ? state.lastEvent : null}
            onDrawCard={() => {
              playSound("card");
              triggerHaptic(12);
              sendGameAction({ type: "draw_card" });
            }}
          />

          <UnoPlayerSeats
            state={state}
            players={players}
            viewerId={viewerId}
            viewerAvatarUrl={viewerAvatarUrl}
            voicePeerIds={voicePeerIds}
            voiceMutedIds={voiceMutedIds}
            voiceSpeakingIds={voiceSpeakingIds}
            onCatchUno={(targetId) => {
              playSound("uno");
              triggerHaptic(20);
              sendGameAction({ type: "catch_uno", targetId });
            }}
          />
        </div>

        <UnoPenaltyEffect
          state={state}
          players={players}
          viewerId={viewerId}
          onRespondWild4={(accept) =>
            sendGameAction({ type: "respond_wild4", accept })
          }
          onPassAfterDraw={() => sendGameAction({ type: "pass_after_draw" })}
          onChooseTarget={(type, targetId) =>
            sendGameAction({ type, targetId })
          }
        />
      </div>

      {/* 3-Column Horizontal Bottom Dock: Your Avatar | Uniform Slide Hand | 2x2 Action Cluster */}
      <div className="gm-card-bottom-dock relative z-20 mx-auto grid w-full max-w-[1060px] grid-cols-1 items-end gap-2 bg-gradient-to-t from-[#170B2B] via-[#170B2B]/90 to-transparent px-3 pb-2.5 pt-1 sm:grid-cols-[auto_1fr_auto] sm:gap-4 sm:px-5 landscape:grid-cols-[auto_1fr_auto] landscape:gap-3 landscape:px-4">
        {me && !me.isSpectator ? (
          <div className="flex items-center justify-center sm:pb-1 landscape:pb-1">
            <GamePlayerAvatar
              name="You"
              avatarUrl={viewerAvatarUrl}
              isActive={isMyTurn}
              isWinner={state.roundWinnerId === viewerId}
              isSpeaking={voiceSpeakingIds.includes(viewerId)}
              voiceState={resolveAvatarVoiceState(viewerId, voicePeerIds, voiceMutedIds)}
              badgeText={state.myHand.length}
              size="sm"
            />
          </div>
        ) : (
          <div className="hidden sm:block landscape:block" />
        )}

        <UnoPlayerHand
          state={state}
          isMyTurn={isMyTurn}
          highContrast={highContrast}
          selectedCardId={selectedCardId}
          canPlayCard={canPlayCard}
          canJumpInCard={canJumpInCard}
          onCardTap={handleCardTap}
          onSlidePlay={playCardImmediate}
        />

        <UnoActionBar
          canCallUno={canCallUno}
          catchTargetId={catchTargetId}
          canDraw={isMyTurn && !state.pendingAction && state.phase === "playing"}
          onCallUno={() => {
            playSound("uno");
            triggerHaptic(25);
            sendGameAction({ type: "call_uno" });
          }}
          onCatchUno={(targetId) => {
            playSound("uno");
            triggerHaptic(20);
            sendGameAction({ type: "catch_uno", targetId });
          }}
          onDraw={() => {
            playSound("card");
            triggerHaptic(12);
            sendGameAction({ type: "draw_card" });
          }}
        />
      </div>

      <UnoColorPicker
        open={Boolean(wildPickerCard)}
        onSelectColor={handleChooseWildColor}
        onCancel={() => setWildPickerCard(null)}
      />

      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
        title={state.phase === "match_over" ? "Match Winner!" : "Round Winner!"}
        winnerName={winnerPlayer?.name ?? "Winner"}
        winnerAvatarUrl={
          state.roundWinnerId
            ? resolvePlayerAvatarUrl(state.roundWinnerId, viewerId, viewerAvatarUrl)
            : null
        }
        subtitle={state.lastEvent ?? "Great game!"}
        primaryActionLabel={state.phase === "round_over" ? "Next Round" : undefined}
        onPrimaryAction={
          state.phase === "round_over"
            ? () => sendGameAction({ type: "next_round" })
            : undefined
        }
        isHost={meHost}
        onRematch={
          state.phase === "match_over" ? () => send({ type: "rematch" }) : undefined
        }
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
