import { QrCode } from "lucide-react";

interface JoinRoomButtonProps {
  onClick: () => void;
  compact?: boolean;
  className?: string;
}

export function JoinRoomButton({
  onClick,
  compact = false,
  className = ""
}: JoinRoomButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`gm-join-btn flex items-center justify-center gap-1.5 font-ui font-bold transition-all duration-150 hover:bg-[#34145B] active:scale-[0.97] ${
        compact
          ? "h-10 rounded-[20px] px-3.5 text-xs sm:h-11 sm:px-4 sm:text-sm whitespace-nowrap"
          : "h-11 w-full max-w-[240px] rounded-[26px] px-5 text-sm"
      } ${className}`}
    >
      <span>Join Room</span>
      <QrCode className="h-4 w-4 text-[#BD83FF]" />
    </button>
  );
}
