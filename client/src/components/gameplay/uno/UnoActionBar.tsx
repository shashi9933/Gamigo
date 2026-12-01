import { Hand, Layers, Megaphone, MessageCircle } from "lucide-react";

interface UnoActionBarProps {
  canCallUno: boolean;
  catchTargetId: string | null;
  canDraw: boolean;
  unreadChat?: boolean;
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
  onCallUno,
  onCatchUno,
  onDraw,
  onOpenChat
}: UnoActionBarProps) {
  return (
    <div className="grid grid-cols-4 gap-2 px-3 pb-2.5 pt-1">
      <button
        type="button"
        disabled={!canCallUno}
        onClick={onCallUno}
        className={`uno-action-primary flex h-12 items-center justify-center gap-1.5 rounded-2xl px-2 font-display text-sm font-black text-white transition active:scale-95 disabled:opacity-40 ${
          canCallUno ? "animate-bounce" : ""
        }`}
      >
        <Megaphone className="h-4 w-4" />
        <span>UNO!</span>
      </button>

      <button
        type="button"
        disabled={!catchTargetId}
        onClick={() => catchTargetId && onCatchUno(catchTargetId)}
        className={`uno-action-pill flex h-12 flex-col items-center justify-center rounded-2xl px-1 text-white transition active:scale-95 disabled:opacity-40 ${
          catchTargetId ? "ring-2 ring-[#FF304D] animate-pulse" : ""
        }`}
      >
        <Hand className="h-4 w-4 text-[#FFD43B]" />
        <span className="text-[10px] font-extrabold">CATCH!</span>
      </button>

      <button
        type="button"
        disabled={!canDraw}
        onClick={onDraw}
        className="uno-action-pill flex h-12 flex-col items-center justify-center rounded-2xl px-1 text-white transition active:scale-95 disabled:opacity-40"
      >
        <Layers className="h-4 w-4 text-[#BD83FF]" />
        <span className="text-[10px] font-extrabold">Draw Card</span>
      </button>

      <button
        type="button"
        onClick={onOpenChat}
        className="uno-action-pill relative flex h-12 flex-col items-center justify-center rounded-2xl px-1 text-white transition active:scale-95"
      >
        <MessageCircle className="h-4 w-4 text-[#19E58B]" />
        <span className="text-[10px] font-extrabold">Chat</span>
        {unreadChat && (
          <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-[#FF304D]" />
        )}
      </button>
    </div>
  );
}
