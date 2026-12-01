import type { Friend } from "../../services/friendService";
import { FriendRequestsCard } from "./FriendRequestsCard";
import { FriendsPanel } from "./FriendsPanel";

interface SocialDashboardSectionProps {
  friends: Friend[];
  pendingRequestCount: number;
  onSeeAllFriends: () => void;
  onAddFriend: () => void;
  onViewRequests: () => void;
  onSelectFriend: (friend: Friend) => void;
}

export function SocialDashboardSection({
  friends,
  pendingRequestCount,
  onSeeAllFriends,
  onAddFriend,
  onViewRequests,
  onSelectFriend
}: SocialDashboardSectionProps) {
  return (
    <section className="mt-4 px-3">
      <div className="grid grid-cols-1 gap-2.5 min-[350px]:grid-cols-[minmax(0,7fr)_minmax(108px,3fr)]">
        <FriendsPanel
          friends={friends}
          onSeeAll={onSeeAllFriends}
          onAddFriend={onAddFriend}
          onSelectFriend={onSelectFriend}
        />
        <FriendRequestsCard
          pendingCount={pendingRequestCount}
          onView={onViewRequests}
        />
      </div>
    </section>
  );
}
