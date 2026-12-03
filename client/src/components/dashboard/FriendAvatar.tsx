import { Gamepad2 } from "lucide-react";
import type { Friend } from "../../services/friendService";
import { Avatar } from "../common/Avatar";

interface FriendAvatarProps {
  friend: Friend;
  onSelect?: (friend: Friend) => void;
}

export function FriendAvatar({ friend, onSelect }: FriendAvatarProps) {
  const statusColor =
    friend.status === "online"
      ? "#19E58B"
      : friend.status === "in-room"
        ? "#FFD43B"
        : friend.status === "in-game"
          ? "#942EFF"
          : "#6B7280";

  const ringClass =
    friend.status === "online"
      ? "ring-2 ring-[#19E58B]/80"
      : friend.status === "in-room"
        ? "ring-2 ring-[#FFD43B]"
        : friend.status === "in-game"
          ? "ring-2 ring-[#BD83FF]"
          : "ring-2 ring-white/25";

  return (
    <button
      type="button"
      onClick={() => onSelect?.(friend)}
      className="flex min-w-[62px] flex-col items-center text-center transition active:scale-95"
    >
      <Avatar
        src={friend.avatar}
        alt={friend.username}
        sizeClass="h-13 w-13 sm:h-14 sm:w-14"
        ringClass={ringClass}
        badgeColor={statusColor}
      />

      <span className="mt-1.5 max-w-[64px] truncate font-ui text-xs font-bold text-white">
        {friend.username}
      </span>

      <span className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-[#D8C9EA]">
        {friend.status === "in-game" ? (
          <>
            <Gamepad2 className="h-2.5 w-2.5 text-[#BD83FF]" />
            <span>
              {friend.currentGame ? friend.currentGame.toUpperCase() : "In Game"}
            </span>
          </>
        ) : friend.status === "in-room" ? (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-[#FFD43B] animate-pulse" />
            <span className="text-[#FFD43B]">
              In Room{friend.currentGame ? ` · ${friend.currentGame.toUpperCase()}` : ""}
            </span>
          </>
        ) : friend.status === "online" ? (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-[#19E58B] animate-pulse" />
            <span>Online</span>
          </>
        ) : (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
            <span>Offline</span>
          </>
        )}
      </span>
    </button>
  );
}
