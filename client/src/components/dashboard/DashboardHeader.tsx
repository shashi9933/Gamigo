import { HelpCircle, Settings } from "lucide-react";
import { CoinWallet } from "./CoinWallet";
import { NotificationButton } from "./NotificationButton";
import { ProfileAvatar } from "./ProfileAvatar";

interface DashboardHeaderProps {
  coins: number;
  unreadNotifications: number;
  profileName: string;
  profileAvatarUrl: string;
  settingsActive?: boolean;
  onOpenWallet: () => void;
  onAddCoins: () => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  onOpenSettings?: () => void;
  onOpenGuide?: () => void;
}

export function DashboardHeader({
  coins,
  unreadNotifications,
  profileName,
  profileAvatarUrl,
  settingsActive = false,
  onOpenWallet,
  onAddCoins,
  onOpenNotifications,
  onOpenProfile,
  onOpenSettings,
  onOpenGuide
}: DashboardHeaderProps) {
  return (
    <header className="relative z-20 flex items-center justify-between gap-1.5 px-3 pt-3 pb-2 sm:gap-2 sm:px-4">
      <div className="flex min-w-0 items-center">
        <img
          src="/assets/brand/gamigo-logo.svg"
          alt="Gamigo"
          className="h-8 w-auto select-none sm:h-10"
        />
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <CoinWallet
          balance={coins}
          onOpenWallet={onOpenWallet}
          onAddCoins={onAddCoins}
        />
        <NotificationButton
          unreadCount={unreadNotifications}
          onClick={onOpenNotifications}
        />
        {onOpenGuide && (
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Newcomer Tour"
            title="How Gamigo Works (Guide)"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#FFD43B]/35 bg-[#34145B]/85 text-[#FFD43B] shadow transition active:scale-95"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        )}
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            title="Settings & Profile"
            className={`flex h-9 w-9 items-center justify-center rounded-full border shadow transition active:scale-95 ${
              settingsActive
                ? "border-[#FFD43B] bg-[#942EFF] text-white"
                : "border-[#BD83FF]/25 bg-[#34145B]/85 text-[#D8C9EA]"
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        )}
        <ProfileAvatar
          avatarUrl={profileAvatarUrl}
          name={profileName}
          onClick={onOpenProfile}
        />
      </div>
    </header>
  );
}
