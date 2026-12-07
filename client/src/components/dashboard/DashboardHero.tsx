import { useState } from "react";
import { ChevronRight, Users } from "lucide-react";
import type { Friend } from "../../services/friendService";
import { CreateRoomButton } from "./CreateRoomButton";
import { HeroCharacter } from "./HeroCharacter";
import { JoinRoomButton } from "./JoinRoomButton";

interface DashboardHeroProps {
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onOpenCommunity?: () => void;
  celebrating?: boolean;
  onlineFriends?: Friend[];
  totalFriendsCount?: number;
  onOpenOnlineFriends?: () => void;
}

const STATUS_PRIORITY: Record<Friend["status"], number> = {
  "in-room": 0,
  "in-game": 1,
  online: 2,
  offline: 3
};

export function DashboardHero({
  onCreateRoom,
  onJoinRoom,
  onOpenCommunity,
  celebrating = false,
  onlineFriends = [],
  totalFriendsCount = 0,
  onOpenOnlineFriends
}: DashboardHeroProps) {
  const [hovered, setHovered] = useState(false);

  const sortedOnline = [...onlineFriends].sort(
    (a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]
  );
  const previewPlayers = sortedOnline.slice(0, 2);
  const extraCount = Math.max(0, sortedOnline.length - previewPlayers.length);

  return (
    <section
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group relative mx-3 mt-1 overflow-hidden rounded-[24px] border border-[#BD83FF]/25 shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
    >
      {/* Top Interactive Cozy Lounge Hero Area */}
      <div className="relative overflow-hidden">
        {/* Cozy 3D Gaming Room + Boy & Sleeping Cat Background */}
        <img
          src="/assets/backgrounds/cozy-gaming-room.jpg"
          alt="Cozy 3D gaming lounge with gamer boy and sleeping cat"
          className={`absolute inset-0 h-full w-full object-cover object-[78%_center] transition-transform duration-700 ease-out sm:object-right ${
            hovered || celebrating ? "scale-[1.03]" : "scale-100"
          }`}
        />

        {/* Left readability gradient preserving the character on the right */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#170B2B]/95 via-[#170B2B]/75 via-54% to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#170B2B] to-transparent"
        />

        <HeroCharacter celebrating={celebrating} boosted={hovered} />

        {/* Content */}
        <div className="gm-hero-inner relative z-10 flex min-h-[158px] flex-col justify-center px-4 py-3.5 sm:min-h-[188px] sm:px-6 sm:py-4">
          <div className="max-w-[66%] sm:max-w-[60%]">
            <h1 className="gm-hero-title font-display font-bold leading-[1.04] drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
              <span className="block text-white">Good Vibes,</span>
              <span className="block text-[#FFD43B]">Great Games!</span>
            </h1>

            <p className="mt-1.5 font-ui text-xs font-semibold leading-snug text-[#D8C9EA] drop-shadow sm:text-sm">
              Choose your game and play with friends.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <CreateRoomButton compact onClick={onCreateRoom} />
              <JoinRoomButton compact onClick={onJoinRoom} />
              {onOpenCommunity && (
                <button
                  type="button"
                  onClick={onOpenCommunity}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-[#19E58B]/55 bg-[#0D2E49]/85 px-3 py-2 text-xs font-black text-[#19E58B] shadow-[0_6px_16px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-md transition hover:border-[#19E58B] hover:bg-[#113D5F] active:scale-95"
                >
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#19E58B]" />
                  <Users className="h-3.5 w-3.5" />
                  <span>Community</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Compact Live Online Strip (Shows up to 2 friends, click to expand all in Friends) */}
      {onOpenOnlineFriends && (
        <button
          type="button"
          onClick={onOpenOnlineFriends}
          className="relative z-10 flex w-full items-center justify-between gap-2 border-t border-[#BD83FF]/20 bg-[#140826]/92 px-3.5 py-2 text-left transition hover:bg-[#1E0C38] active:scale-[0.995] sm:px-5"
        >
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
              {sortedOnline.length > 0 && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#19E58B]/75" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  sortedOnline.length > 0 ? "bg-[#19E58B]" : "bg-[#BD83FF]/60"
                }`}
              />
            </span>
            <span className="text-[11px] font-extrabold text-white sm:text-xs">
              {sortedOnline.length > 0
                ? `${sortedOnline.length} Online`
                : "Live Online"}
            </span>
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
            {previewPlayers.length > 0 ? (
              <>
                <div className="flex min-w-0 items-center gap-1.5">
                  {previewPlayers.map((friend) => {
                    const dotColor =
                      friend.status === "in-room"
                        ? "#FFD43B"
                        : friend.status === "in-game"
                          ? "#942EFF"
                          : "#19E58B";
                    return (
                      <span
                        key={friend.id}
                        className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-[#BD83FF]/25 bg-[#2A114B]/90 py-0.5 pl-1 pr-2"
                      >
                        <span className="relative shrink-0">
                          <img
                            src={friend.avatar}
                            alt={friend.username}
                            className="h-5 w-5 rounded-full object-cover"
                          />
                          <span
                            style={{ backgroundColor: dotColor }}
                            className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-1 ring-[#140826]"
                          />
                        </span>
                        <span className="max-w-[68px] truncate text-[11px] font-bold text-white sm:max-w-[96px]">
                          {friend.username}
                        </span>
                        {friend.currentGame && (
                          <span className="hidden text-[10px] font-extrabold uppercase text-[#FFD43B] sm:inline">
                            · {friend.currentGame}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
                {extraCount > 0 && (
                  <span className="shrink-0 rounded-full bg-[#942EFF]/40 px-2 py-0.5 text-[10px] font-extrabold text-[#FFD43B]">
                    +{extraCount}
                  </span>
                )}
              </>
            ) : (
              <span className="truncate text-[11px] font-semibold text-[#D8C9EA]">
                {totalFriendsCount > 0
                  ? "No friends online · View all"
                  : "Find & add online friends"}
              </span>
            )}

            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-extrabold text-[#E9D5FF]">
              <span className="hidden sm:inline">View</span>
              <ChevronRight className="h-3 w-3" />
            </span>
          </div>
        </button>
      )}
    </section>
  );
}
