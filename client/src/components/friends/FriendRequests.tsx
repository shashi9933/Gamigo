import type { FriendRequest } from "../../services/friendService";
import { FriendRequestItem } from "./FriendRequestItem";

interface FriendRequestsProps {
  requests: FriendRequest[];
  busyId: string | null;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
}

export function FriendRequests({
  requests,
  busyId,
  onAccept,
  onReject
}: FriendRequestsProps) {
  if (requests.length === 0) {
    return (
      <div className="gm-panel p-6 text-center text-sm text-[#D8C9EA]">
        No pending friend requests right now.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {requests.map((req) => (
        <FriendRequestItem
          key={req.id}
          request={req}
          busy={busyId === req.id}
          onAccept={onAccept}
          onReject={onReject}
        />
      ))}
    </div>
  );
}
