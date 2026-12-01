import { MessageCircle } from "lucide-react";

interface PokerActionBarProps {
  isMyTurn: boolean;
  callAmount: number;
  currentBet: number;
  canBetOrRaise: boolean;
  raiseAmount: number;
  canStraddle: boolean;
  unreadChat?: boolean;
  onFold: () => void;
  onCheck: () => void;
  onCall: () => void;
  onBetOrRaise: () => void;
  onStraddle: () => void;
  onOpenChat: () => void;
}

export function PokerActionBar({
  isMyTurn,
  callAmount,
  currentBet,
  canBetOrRaise,
  raiseAmount,
  canStraddle,
  unreadChat = false,
  onFold,
  onCheck,
  onCall,
  onBetOrRaise,
  onStraddle,
  onOpenChat
}: PokerActionBarProps) {
  return (
    <div className="flex items-center gap-1.5 px-3 pb-2.5 pt-1">
      <button
        type="button"
        disabled={!isMyTurn}
        onClick={onFold}
        className="flex-1 rounded-2xl bg-[#34145B] py-3 text-xs font-extrabold text-white ring-1 ring-white/15 transition active:scale-95 disabled:opacity-40"
      >
        Fold
      </button>

      {callAmount === 0 ? (
        <button
          type="button"
          disabled={!isMyTurn}
          onClick={onCheck}
          className="flex-1 rounded-2xl bg-[#942EFF] py-3 text-xs font-extrabold text-white shadow transition active:scale-95 disabled:opacity-40"
        >
          Check
        </button>
      ) : (
        <button
          type="button"
          disabled={!isMyTurn}
          onClick={onCall}
          className="flex-1 rounded-2xl bg-[#00D9A0] py-3 text-xs font-black text-[#05291C] shadow transition active:scale-95 disabled:opacity-40"
        >
          Call ${callAmount}
        </button>
      )}

      {canBetOrRaise && (
        <button
          type="button"
          onClick={onBetOrRaise}
          className="gm-create-btn flex-[1.25] rounded-2xl py-3 text-xs font-black transition active:scale-95"
        >
          {currentBet === 0 ? "Bet" : "Raise"} ${raiseAmount}
        </button>
      )}

      {canStraddle && (
        <button
          type="button"
          onClick={onStraddle}
          className="rounded-2xl bg-[#FFD43B] px-2.5 py-3 text-[11px] font-black text-[#170B2B] active:scale-95"
        >
          Straddle
        </button>
      )}

      <button
        type="button"
        onClick={onOpenChat}
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#BD83FF]/30 bg-[#34145B] text-white active:scale-95"
        aria-label="Open chat"
      >
        <MessageCircle className="h-4 w-4 text-[#BD83FF]" />
        {unreadChat && (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#FF304D]" />
        )}
      </button>
    </div>
  );
}
