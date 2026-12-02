import { Hand, Layers, Megaphone, MessageCircle } from "lucide-react";

interface UnoActionBarProps {
  canCallUno: boolean;
  catchTargetId: string | null;
  canDraw: boolean;
  unreadChat?: boolean;
  voiceActive?: boolean;
  onCallUno: () => void;
  onCatchUno: (targetId: string) => void;
  onDraw: () => void;
  onOpenChat: () => void;
}

export function UnoActionBar({
  canCallUno,
  catchTargetId,
  canDraw,
  unreadChat = false,
  voiceActive = false,
  onCallUno,
  onCatchUno,
  onDraw,
  onOpenChat
}: UnoActionBarProps) {
  return (
    <div className="grid shrink-0 grid-cols-4 gap-1.5 sm:w-[224px] sm:grid-cols-2 landscape:w-[220px] landscape:grid-cols-2">
      <button
        type="button"
        disabled={!canCallUno}
        onClick={onCallUno}
        className={`uno-action-primary flex h-11 items-center justify-center gap-1 rounded-xl px-2.5 font-display text-xs font-black text-white transition active:scale-95 disabled:opacity-45 sm:h-11 ${
          canCallUno ? "animate-bounce" : ""
        }`}
      >
        <Megaphone className="h-3.5 w-3.5" />
        <span>UNO!</span>
      </button>

      <button
        type="button"
        disabled={!catchTargetId}
        onClick={() => catchTargetId && onCatchUno(catchTargetId)}
        className={`uno-action-pill flex h-11 flex-col items-center justify-center rounded-xl px-2 text-white transition active:scale-95 disabled:opacity-45 ${
          catchTargetId ? "ring-2 ring-[#FF304D] animate-pulse" : ""
        }`}
      >
        <Hand className="h-3.5 w-3.5 text-[#FFD43B]" />
        <span className="text-[10px] font-extrabold leading-tight">CATCH!</span>
      </button>

      <button
        type="button"
        disabled={!canDraw}
        onClick={onDraw}
        className="uno-action-pill flex h-11 flex-col items-center justify-center rounded-xl px-2 text-white transition active:scale-95 disabled:opacity-45"
      >
        <Layers className="h-3.5 w-3.5 text-[#BD83FF]" />
        <span className="text-[10px] font-extrabold leading-tight">Draw Card</span>
      </button>

      <button
        type="button"
        onClick={onOpenChat}
        className="uno-action-pill relative flex h-11 flex-col items-center justify-center rounded-xl px-2 text-white transition active:scale-95"
      >
        <MessageCircle className="h-3.5 w-3.5 text-[#19E58B]" />
        <span className="text-[10px] font-extrabold leading-tight">
          {voiceActive ? "Chat/Voice" : "Chat"}
        </span>
        {voiceActive && (
          <span className="absolute left-1.5 top-1.5 h-2 w-2 animate-pulse rounded-full bg-[#19E58B]" />
        )}
        {unreadChat && (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#FF304D]" />
        )}
      </button>
    </div>
  );
}
