import { useEffect, useState } from "react";
import { ArrowLeft, Globe, UserPlus } from "lucide-react";
import type { Friend, FriendRequest, FriendStatus } from "../services/friendService";
import { FriendList } from "../components/friends/FriendList";
import { FriendRequests } from "../components/friends/FriendRequests";
import { FriendSearch } from "../components/friends/FriendSearch";
import { Badge } from "../components/common/Badge";

export type FriendFilterMode = "all" | "active" | FriendStatus;

interface FriendsViewProps {
  friends: Friend[];
  requests: FriendRequest[];
  busyId: string | null;
  pendingJoinRoomCode?: string | null;
  initialView?: "friends" | "requests";
  initialFilter?: FriendFilterMode;
  onBack: () => void;
  onOpenLounge?: () => void;
  onOpenAddFriend: () => void;
  onAcceptRequest: (id: string) => Promise<void>;
  onRejectRequest: (id: string) => Promise<void>;
  onRemoveFriend: (id: string) => Promise<void>;
  onInviteFriendToPlay: (friend: Friend) => void;
  onAskToJoinFriend?: (friend: Friend) => void;
}

const STATUS_SORT_ORDER: Record<FriendStatus, number> = {
  "in-room": 0,
  "in-game": 1,
  online: 2,
  offline: 3
};

export function Friends({
  friends,
  requests,
  busyId,
  pendingJoinRoomCode = null,
  initialView = "friends",
  initialFilter = "all",
  onBack,
  onOpenLounge,
  onOpenAddFriend,
  onAcceptRequest,
  onRejectRequest,
  onRemoveFriend,
  onInviteFriendToPlay,
  onAskToJoinFriend
}: FriendsViewProps) {
  const [section, setSection] = useState<"friends" | "requests">(initialView);
  const [filter, setFilter] = useState<FriendFilterMode>(initialFilter);
  const [search, setSearch] = useState("");

  useEffect(() => {
    setSection(initialView);
  }, [initialView]);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const activeCount = friends.filter((f) => f.status !== "offline").length;

  const filteredFriends = friends
    .filter((f) => {
      if (filter === "active") {
        if (f.status === "offline") return false;
      } else if (filter !== "all" && f.status !== filter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          f.username.toLowerCase().includes(q) ||
          f.friendCode.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status]);

  return (
    <div className="px-3 py-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl bg-[#34145B] p-2 text-white active:scale-95"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="font-display text-2xl font-bold text-white">Friends</h1>
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenLounge && (
            <button
              type="button"
              onClick={onOpenLounge}
              className="inline-flex items-center gap-1 rounded-2xl border border-[#BD83FF]/45 bg-[#34145B] px-3 py-2 text-xs font-extrabold text-white shadow active:scale-95"
            >
              <Globe className="h-3.5 w-3.5 text-[#19E58B]" />
              <span>Lounge</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAddFriend}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FF9E24] px-3.5 py-2 text-xs font-extrabold text-[#170B2B] shadow active:scale-95"
          >
            <UserPlus className="h-4 w-4" />
            Add Friend
          </button>
        </div>
      </div>

      {/* Section Switcher: All Friends vs Requests */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#230D40] p-1">
        <button
          type="button"
          onClick={() => setSection("friends")}
          className={`rounded-xl py-2 text-xs font-extrabold transition ${
            section === "friends" ? "bg-[#942EFF] text-white" : "text-[#D8C9EA]"
          }`}
        >
          Friends ({friends.length})
        </button>
        <button
          type="button"
          onClick={() => setSection("requests")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
            section === "requests" ? "bg-[#942EFF] text-white" : "text-[#D8C9EA]"
          }`}
        >
          <span>Requests</span>
          <Badge count={requests.length} />
        </button>
      </div>

      {section === "friends" ? (
        <>
          <FriendSearch value={search} onChange={setSearch} />
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {(["all", "active", "online", "in-room", "in-game", "offline"] as const).map(
              (status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilter(status)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold capitalize ${
                    filter === status
                      ? "bg-[#FFD43B] text-[#170B2B]"
                      : "bg-[#34145B] text-[#D8C9EA]"
                  }`}
                >
                  {status === "active"
                    ? `Online Now (${activeCount})`
                    : status.replace("-", " ")}
                </button>
              )
            )}
          </div>

          {filter === "active" && filteredFriends.length === 0 ? (
            <div className="gm-panel space-y-3 p-6 text-center">
              <p className="text-sm font-bold text-[#D8C9EA]">
                No friends are online right now.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="rounded-xl bg-[#34145B] px-3.5 py-2 text-xs font-extrabold text-white active:scale-95"
                >
                  Show All Friends
                </button>
                <button
                  type="button"
                  onClick={onOpenAddFriend}
                  className="rounded-xl bg-[#FF9E24] px-3.5 py-2 text-xs font-extrabold text-[#170B2B] active:scale-95"
                >
                  Find Online Players
                </button>
              </div>
            </div>
          ) : (
            <FriendList
              friends={filteredFriends}
              busyId={busyId}
              pendingJoinRoomCode={pendingJoinRoomCode}
              onInvite={onInviteFriendToPlay}
              onAskToJoin={onAskToJoinFriend}
              onRemove={(id) => void onRemoveFriend(id)}
            />
          )}
        </>
      ) : (
        <FriendRequests
          requests={requests}
          busyId={busyId}
          onAccept={(id) => void onAcceptRequest(id)}
          onReject={(id) => void onRejectRequest(id)}
        />
      )}
    </div>
  );
}
