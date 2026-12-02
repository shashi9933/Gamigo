import { MessageCircle } from "lucide-react";

interface PokerActionBarProps {
  isMyTurn: boolean;
  callAmount: number;
  currentBet: number;
  canBetOrRaise: boolean;
  raiseAmount: number;
  canStraddle: boolean;
  unreadChat?: boolean;
  voiceActive?: boolean;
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
  voiceActive = false,
  onFold,
  onCheck,
  onCall,
  onBetOrRaise,
  onStraddle,
  onOpenChat
}: PokerActionBarProps) {
  return (
    <div className="grid shrink-0 grid-cols-4 gap-1.5 sm:w-[232px] sm:grid-cols-2 landscape:w-[228px] landscape:grid-cols-2">
      <button
        type="button"
        disabled={!isMyTurn}
        onClick={onFold}
        className="flex h-11 items-center justify-center rounded-xl bg-[#34145B] px-2.5 text-xs font-extrabold text-white ring-1 ring-white/15 transition active:scale-95 disabled:opacity-40"
      >
        Fold
      </button>

      {callAmount === 0 ? (
        <button
          type="button"
          disabled={!isMyTurn}
          onClick={onCheck}
          className="flex h-11 items-center justify-center rounded-xl bg-[#942EFF] px-2.5 text-xs font-extrabold text-white shadow transition active:scale-95 disabled:opacity-40"
        >
          Check
        </button>
      ) : (
        <button
          type="button"
          disabled={!isMyTurn}
          onClick={onCall}
          className="flex h-11 items-center justify-center rounded-xl bg-[#00D9A0] px-2 text-xs font-black text-[#05291C] shadow transition active:scale-95 disabled:opacity-40"
        >
          Call ${callAmount}
        </button>
      )}

      {canBetOrRaise ? (
        <button
          type="button"
          onClick={onBetOrRaise}
          className="gm-create-btn flex h-11 items-center justify-center rounded-xl px-2 text-xs font-black transition active:scale-95"
        >
          {currentBet === 0 ? "Bet" : "Raise"} ${raiseAmount}
        </button>
      ) : canStraddle ? (
        <button
          type="button"
          onClick={onStraddle}
          className="flex h-11 items-center justify-center rounded-xl bg-[#FFD43B] px-2 text-[11px] font-black text-[#170B2B] active:scale-95"
        >
          Straddle
        </button>
      ) : (
        <button
          type="button"
          disabled
          className="flex h-11 items-center justify-center rounded-xl bg-[#34145B]/70 px-2 text-xs font-bold text-[#D8C9EA] opacity-40"
        >
          {currentBet === 0 ? "Bet" : "Raise"}
        </button>
      )}

      <button
        type="button"
        onClick={onOpenChat}
        className="uno-action-pill relative flex h-11 items-center justify-center gap-1 rounded-xl px-2 text-xs font-extrabold text-white transition active:scale-95"
        aria-label="Open chat and voice room"
      >
        <MessageCircle className="h-3.5 w-3.5 text-[#19E58B]" />
        <span>{voiceActive ? "Voice" : "Chat"}</span>
        {voiceActive && (
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#19E58B]" />
        )}
        {unreadChat && (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#FF304D]" />
        )}
      </button>
    </div>
  );
}
