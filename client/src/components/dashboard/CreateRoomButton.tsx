import { ArrowRight } from "lucide-react";

interface CreateRoomButtonProps {
  onClick: () => void;
  className?: string;
}

export function CreateRoomButton({ onClick, className = "" }: CreateRoomButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`gm-create-btn group flex h-12 w-full max-w-[240px] items-center justify-center gap-2 rounded-[26px] px-5 font-ui text-base font-extrabold transition-all duration-150 hover:brightness-105 active:scale-[0.97] ${className}`}
    >
      <span>Create Room</span>
      <ArrowRight className="h-4 w-4 stroke-[2.75] transition-transform duration-150 group-hover:translate-x-1" />
    </button>
  );
}
