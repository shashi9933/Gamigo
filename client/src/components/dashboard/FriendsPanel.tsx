import { ArrowRight, Users } from "lucide-react";
import type { Friend } from "../../services/friendService";
import { AddFriendButton } from "./AddFriendButton";
import { FriendAvatar } from "./FriendAvatar";

interface FriendsPanelProps {
  friends: Friend[];
  onSeeAll: () => void;
  onAddFriend: () => void;
  onSelectFriend: (friend: Friend) => void;
}

export function FriendsPanel({
  friends,
  onSeeAll,
  onAddFriend,
  onSelectFriend
}: FriendsPanelProps) {
  return (
    <div className="gm-panel flex flex-col justify-between p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Users className="h-4 w-4 text-[#D8C9EA]" />
          <h2 className="font-display text-base font-bold text-white">Friends</h2>
        </div>
        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#D8C9EA] hover:bg-white/15 active:scale-95"
        >
          <span>See All</span>
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      <div className="no-scrollbar mt-3 flex items-start gap-2.5 overflow-x-auto pb-0.5">
        {friends.slice(0, 3).map((friend) => (
          <FriendAvatar
            key={friend.id}
            friend={friend}
            onSelect={onSelectFriend}
          />
        ))}
        <AddFriendButton onClick={onAddFriend} />
      </div>
    </div>
  );
}
