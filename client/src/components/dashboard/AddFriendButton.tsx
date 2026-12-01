import { Plus } from "lucide-react";

interface AddFriendButtonProps {
  onClick: () => void;
}

export function AddFriendButton({ onClick }: AddFriendButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-[58px] flex-col items-center text-center transition active:scale-95"
    >
      <span className="flex h-13 w-13 items-center justify-center rounded-full border-2 border-dashed border-[#BD83FF]/70 bg-white/5 text-white transition hover:border-[#FFD43B] hover:bg-white/10 sm:h-14 sm:w-14">
        <Plus className="h-5 w-5" />
      </span>
      <span className="mt-1.5 font-ui text-[11px] font-bold leading-tight text-[#D8C9EA]">
        Add
        <br />
        Friend
      </span>
    </button>
  );
}
