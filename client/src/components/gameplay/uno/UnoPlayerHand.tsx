import { Zap } from "lucide-react";
import type { UnoCard, UnoPublicState } from "@shared/games/uno/types";
import { UnoCard3D } from "./UnoCard3D";

interface UnoPlayerHandProps {
  state: UnoPublicState;
  isMyTurn: boolean;
  highContrast: boolean;
  selectedCardId: string | null;
  canPlayCard: (card: UnoCard) => boolean;
  canJumpInCard: (card: UnoCard) => boolean;
  onCardTap: (card: UnoCard) => void;
}

export function UnoPlayerHand({
  state,
  isMyTurn,
  highContrast,
  selectedCardId,
  canPlayCard,
  canJumpInCard,
  onCardTap
}: UnoPlayerHandProps) {
  if (state.myHand.length === 0) {
    return (
      <div className="py-5 text-center text-xs font-semibold text-[#D8C9EA]">
        Spectating table
      </div>
    );
  }

  return (
    <div className="px-2">
      <div className="mb-1 flex items-center justify-between px-2 text-[11px] font-bold text-[#D8C9EA]">
        <span>Your Cards ({state.myHand.length})</span>
        {selectedCardId ? (
          <span className="text-[#FFD43B]">Tap selected card again to play!</span>
        ) : isMyTurn ? (
          <span className="text-[#19E58B]">Your turn</span>
        ) : null}
      </div>

      <div className="no-scrollbar flex items-end gap-1.5 overflow-x-auto px-2 pb-1.5 pt-5">
        {state.myHand.map((card) => {
          const jumpIn = canJumpInCard(card);
          const playable = (isMyTurn && canPlayCard(card)) || jumpIn;
          return (
            <div key={card.id} className="relative shrink-0">
              <UnoCard3D
                card={card}
                size="md"
                highContrast={highContrast}
                playable={playable}
                selected={selectedCardId === card.id}
                disabled={!playable}
                onClick={() => onCardTap(card)}
              />
              {jumpIn && (
                <span className="pointer-events-none absolute -top-2 right-0 flex items-center gap-0.5 rounded-full bg-[#FFD43B] px-1.5 py-0.5 text-[9px] font-black text-[#170B2B] shadow">
                  <Zap className="h-2.5 w-2.5" /> JUMP
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
