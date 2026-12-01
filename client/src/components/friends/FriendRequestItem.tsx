import { Check, X } from "lucide-react";
import type { FriendRequest } from "../../services/friendService";
import { formatRelativeTime } from "../../hooks/useDashboard";
import { Avatar } from "../common/Avatar";

interface FriendRequestItemProps {
  request: FriendRequest;
  busy: boolean;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
}

export function FriendRequestItem({
  request,
  busy,
  onAccept,
  onReject
}: FriendRequestItemProps) {
  return (
    <div className="gm-panel flex items-center justify-between gap-2 px-3.5 py-2.5">
      <div className="flex items-center gap-3">
        <Avatar src={request.avatar} alt={request.username} sizeClass="h-11 w-11" />
        <div>
          <p className="text-sm font-extrabold text-white">{request.username}</p>
          <p className="text-[11px] font-semibold text-[#D8C9EA]">
            Sent {formatRelativeTime(request.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => onAccept(request.id)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#00D9A0] px-3 py-1.5 text-xs font-extrabold text-[#05291C] disabled:opacity-50 active:scale-95"
        >
          <Check className="h-3.5 w-3.5 stroke-[2.75]" />
          Accept
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onReject(request.id)}
          className="inline-flex items-center justify-center rounded-xl bg-white/10 p-2 text-[#FF304D] disabled:opacity-50 active:scale-95"
          aria-label="Decline request"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
