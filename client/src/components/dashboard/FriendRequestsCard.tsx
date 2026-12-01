import { ArrowRight, Send } from "lucide-react";
import { Badge } from "../common/Badge";

interface FriendRequestsCardProps {
  pendingCount: number;
  onView: () => void;
}

export function FriendRequestsCard({ pendingCount, onView }: FriendRequestsCardProps) {
  return (
    <div className="gm-requests-card relative flex flex-col items-center justify-between p-3 text-center">
      <div className="relative mt-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-[#BD83FF]">
        <Send className="h-5 w-5" />
        <Badge
          count={pendingCount}
          className="absolute -right-2 -top-1.5 ring-2 ring-[#34145B]"
        />
      </div>

      <p className="mt-2 font-ui text-xs font-extrabold leading-tight text-white">
        Friend
        <br />
        Requests
      </p>

      <button
        type="button"
        onClick={onView}
        className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-[18px] bg-[#942EFF] py-1.5 text-xs font-extrabold text-white shadow-md transition hover:brightness-110 active:scale-95"
      >
        <span>View</span>
        <ArrowRight className="h-3 w-3" />
      </button>
    </div>
  );
}
