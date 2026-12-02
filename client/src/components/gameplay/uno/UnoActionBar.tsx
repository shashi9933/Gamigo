import { Hand, Layers, Megaphone } from "lucide-react";

interface UnoActionBarProps {
  canCallUno: boolean;
  catchTargetId: string | null;
  canDraw: boolean;
  onCallUno: () => void;
  onCatchUno: (targetId: string) => void;
  onDraw: () => void;
}

export function UnoActionBar({
  canCallUno,
  catchTargetId,
  canDraw,
  onCallUno,
  onCatchUno,
  onDraw
}: UnoActionBarProps) {
  return (
    <div className="grid shrink-0 grid-cols-3 gap-1.5 sm:w-[218px] landscape:w-[214px]">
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
        <span className="text-[10px] font-extrabold leading-tight">Draw</span>
      </button>
    </div>
  );
}
