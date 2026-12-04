import { ArrowRight } from "lucide-react";

interface CreateRoomButtonProps {
  onClick: () => void;
  compact?: boolean;
  className?: string;
}

export function CreateRoomButton({
  onClick,
  compact = false,
  className = ""
}: CreateRoomButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`gm-create-btn group flex items-center justify-center gap-1.5 font-ui font-extrabold transition-all duration-150 hover:brightness-105 active:scale-[0.97] ${
        compact
          ? "h-10 rounded-[20px] px-4 text-xs sm:h-11 sm:px-5 sm:text-sm whitespace-nowrap"
          : "h-12 w-full max-w-[240px] rounded-[26px] px-5 text-base"
      } ${className}`}
    >
      <span>Create Room</span>
      <ArrowRight className="h-4 w-4 stroke-[2.75] transition-transform duration-150 group-hover:translate-x-1" />
    </button>
  );
}
