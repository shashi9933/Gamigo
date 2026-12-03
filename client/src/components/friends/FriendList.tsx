import { useState } from "react";
import { Clock, DoorOpen, Gamepad2, Trash2 } from "lucide-react";
import type { Friend } from "../../services/friendService";
import { Avatar } from "../common/Avatar";
import {
  PlayerProfileModal,
  type ProfilePreviewTarget
} from "../common/PlayerProfileModal";

interface FriendListProps {
  friends: Friend[];
  busyId: string | null;
  pendingJoinRoomCode?: string | null;
  onInvite: (friend: Friend) => void;
  onAskToJoin?: (friend: Friend) => void;
  onRemove: (userId: string) => void;
}

export function FriendList({
  friends,
  busyId,
  pendingJoinRoomCode = null,
  onInvite,
  onAskToJoin,
  onRemove
}: FriendListProps) {
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);

  if (friends.length === 0) {
    return (
      <div className="gm-panel p-6 text-center text-sm text-[#D8C9EA]">
        No friends match this filter.
      </div>
    );
  }

  const profileTarget: ProfilePreviewTarget | null = selectedFriend
    ? {
        playerId: selectedFriend.id,
        name: selectedFriend.username,
        avatarUrl: selectedFriend.avatar,
        friendCode: selectedFriend.friendCode
      }
    : null;

  return (
    <>
      <div className="space-y-2.5">
        {friends.map((f) => {
          const badgeColor =
            f.status === "online"
              ? "#19E58B"
              : f.status === "in-room"
                ? "#FFD43B"
                : f.status === "in-game"
                  ? "#942EFF"
                  : "#6B7280";

          const inActiveRoom =
            (f.status === "in-room" || f.status === "in-game") && Boolean(f.roomCode);
          const alreadyRequested = Boolean(
            inActiveRoom && pendingJoinRoomCode && f.roomCode === pendingJoinRoomCode
          );

          const seatInfo =
            f.playerCount && f.maxPlayers ? ` (${f.playerCount}/${f.maxPlayers})` : "";

          return (
            <div
              key={f.id}
              className="gm-panel flex items-center justify-between gap-2 px-3.5 py-2.5"
            >
              <button
                type="button"
                onClick={() => setSelectedFriend(f)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left transition active:scale-[0.99]"
              >
                <Avatar
                  src={f.avatar}
                  alt={f.username}
                  sizeClass="h-12 w-12"
                  badgeColor={badgeColor}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-white">
                    {f.username}
                  </p>
                  <p className="text-xs font-semibold text-[#D8C9EA]">
                    {f.status === "online"
                      ? "Online"
                      : f.status === "in-room"
                        ? `In Room${f.currentGame ? ` · ${f.currentGame.toUpperCase()}` : ""}${seatInfo}`
                        : f.status === "in-game"
                          ? `In Game${f.currentGame ? ` · ${f.currentGame.toUpperCase()}` : ""}${seatInfo}`
                          : "Offline"}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1.5">
                {inActiveRoom && onAskToJoin ? (
                  <button
                    type="button"
                    disabled={alreadyRequested}
                    onClick={() => onAskToJoin(f)}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold active:scale-95 ${
                      alreadyRequested
                        ? "bg-[#FFD43B]/20 text-[#FFD43B]"
                        : "bg-[#12C879] text-[#052918] shadow"
                    }`}
                  >
                    {alreadyRequested ? (
                      <>
                        <Clock className="h-3.5 w-3.5" />
                        <span>Requested</span>
                      </>
                    ) : (
                      <>
                        <DoorOpen className="h-3.5 w-3.5" />
                        <span>Ask to Join</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onInvite(f)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#942EFF] px-3 py-1.5 text-xs font-bold text-white active:scale-95"
                  >
                    <Gamepad2 className="h-3.5 w-3.5" />
                    Play
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === f.id}
                  onClick={() => onRemove(f.id)}
                  className="rounded-xl bg-white/10 p-2 text-[#FF304D] hover:bg-white/15 active:scale-95"
                  title="Remove friend"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <PlayerProfileModal
        target={profileTarget}
        onClose={() => setSelectedFriend(null)}
        actionButton={
          selectedFriend ? (
            (selectedFriend.status === "in-room" || selectedFriend.status === "in-game") &&
            selectedFriend.roomCode &&
            onAskToJoin ? (
              <button
                type="button"
                onClick={() => {
                  const f = selectedFriend;
                  setSelectedFriend(null);
                  onAskToJoin(f);
                }}
                className="gm-create-btn w-full rounded-2xl py-2.5 text-sm font-extrabold"
              >
                Ask to Join Room {selectedFriend.roomCode}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const f = selectedFriend;
                  setSelectedFriend(null);
                  onInvite(f);
                }}
                className="w-full rounded-2xl bg-[#942EFF] py-2.5 text-sm font-extrabold text-white"
              >
                Invite to Play
              </button>
            )
          ) : undefined
        }
      />
    </>
  );
}
