import { QrCode } from "lucide-react";

interface JoinRoomButtonProps {
  onClick: () => void;
  className?: string;
}

export function JoinRoomButton({ onClick, className = "" }: JoinRoomButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`gm-join-btn flex h-11 w-full max-w-[240px] items-center justify-center gap-2 rounded-[26px] px-5 font-ui text-sm font-bold backdrop-blur-md transition-all duration-150 hover:bg-[#34145B]/90 active:scale-[0.97] ${className}`}
    >
      <span>Join Room</span>
      <QrCode className="h-4 w-4 text-[#BD83FF]" />
    </button>
  );
}
