import { Gamepad2, Home, Settings, Users } from "lucide-react";
import { Badge } from "../common/Badge";

export type NavTab = "home" | "games" | "friends" | "settings";

interface MobileBottomNavProps {
  activeTab: NavTab;
  pendingFriendCount: number;
  onSelectTab: (tab: NavTab) => void;
  onCentralPlay: () => void;
}

export function MobileBottomNav({
  activeTab,
  pendingFriendCount,
  onSelectTab,
  onCentralPlay
}: MobileBottomNavProps) {
  const tabClass = (tab: NavTab) =>
    activeTab === tab
      ? "rounded-[18px] bg-gradient-to-b from-[#FF9E24] to-[#E65C1C] text-white shadow-[0_6px_18px_rgba(255,158,36,0.45)]"
      : "text-[#D8C9EA] hover:text-white";

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="mobile-bottom-nav"
    >
      <div className="mx-auto max-w-md px-2">
        <div className="relative flex h-[68px] items-center justify-between rounded-t-[28px] border-t border-x border-[#BD83FF]/25 bg-[#230D40]/95 px-2 shadow-[0_-10px_28px_rgba(0,0,0,0.45)] backdrop-blur-xl">
          {/* Home */}
          <button
            type="button"
            onClick={() => onSelectTab("home")}
            className={`flex h-12 w-16 flex-col items-center justify-center gap-0.5 transition active:scale-95 ${tabClass("home")}`}
          >
            <Home className="h-5 w-5" />
            <span className="text-[11px] font-bold">Home</span>
          </button>

          {/* Games */}
          <button
            type="button"
            onClick={() => onSelectTab("games")}
            className={`flex h-12 w-16 flex-col items-center justify-center gap-0.5 transition active:scale-95 ${tabClass("games")}`}
          >
            <Gamepad2 className="h-5 w-5 text-[#BD83FF]" />
            <span className="text-[11px] font-bold">Games</span>
          </button>

          {/* Central Play Crown Button */}
          <div className="relative -mt-8 flex flex-col items-center">
            <button
              type="button"
              onClick={onCentralPlay}
              aria-label="Quick Play — Create or Join Room"
              className="gm-central-play-btn animate-gm-crown-glow flex h-[68px] w-[68px] items-center justify-center rounded-full transition-transform duration-150 active:scale-90"
            >
              <img
                src="/assets/brand/gamigo-crown.svg"
                alt=""
                className="h-9 w-9 drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
              />
            </button>
          </div>

          {/* Friends */}
          <button
            type="button"
            onClick={() => onSelectTab("friends")}
            className={`relative flex h-12 w-16 flex-col items-center justify-center gap-0.5 transition active:scale-95 ${tabClass("friends")}`}
          >
            <Users className="h-5 w-5" />
            <span className="text-[11px] font-bold">Friends</span>
            <Badge
              count={pendingFriendCount}
              className="absolute right-2 top-0.5"
            />
          </button>

          {/* Settings */}
          <button
            type="button"
            onClick={() => onSelectTab("settings")}
            className={`flex h-12 w-16 flex-col items-center justify-center gap-0.5 transition active:scale-95 ${tabClass("settings")}`}
          >
            <Settings className="h-5 w-5" />
            <span className="text-[11px] font-bold">Settings</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
