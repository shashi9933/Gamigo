import { Bell } from "lucide-react";
import { Badge } from "../common/Badge";

interface NotificationButtonProps {
  unreadCount: number;
  onClick: () => void;
}

export function NotificationButton({ unreadCount, onClick }: NotificationButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#BD83FF]/30 bg-[#34145B]/85 text-white shadow-[0_0_16px_rgba(148,46,255,0.28)] transition active:scale-90"
      aria-label={`Notifications (${unreadCount} unread)`}
    >
      <Bell className="h-4 w-4 fill-white/15" />
      <Badge count={unreadCount} className="absolute -right-1 -top-1" />
    </button>
  );
}
