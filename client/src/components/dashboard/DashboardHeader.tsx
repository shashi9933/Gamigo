import { CoinWallet } from "./CoinWallet";
import { NotificationButton } from "./NotificationButton";
import { ProfileAvatar } from "./ProfileAvatar";

interface DashboardHeaderProps {
  coins: number;
  unreadNotifications: number;
  profileName: string;
  profileAvatarUrl: string;
  onOpenWallet: () => void;
  onAddCoins: () => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

export function DashboardHeader({
  coins,
  unreadNotifications,
  profileName,
  profileAvatarUrl,
  onOpenWallet,
  onAddCoins,
  onOpenNotifications,
  onOpenProfile
}: DashboardHeaderProps) {
  return (
    <header className="relative z-20 flex items-center justify-between gap-2 px-4 pt-3 pb-2">
      <div className="flex items-center">
        <img
          src="/assets/brand/gamigo-logo.svg"
          alt="Gamigo"
          className="h-10 w-auto select-none sm:h-11"
        />
      </div>

      <div className="flex items-center gap-2">
        <CoinWallet
          balance={coins}
          onOpenWallet={onOpenWallet}
          onAddCoins={onAddCoins}
        />
        <NotificationButton
          unreadCount={unreadNotifications}
          onClick={onOpenNotifications}
        />
        <ProfileAvatar
          avatarUrl={profileAvatarUrl}
          name={profileName}
          onClick={onOpenProfile}
        />
      </div>
    </header>
  );
}
