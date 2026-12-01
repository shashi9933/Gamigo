import { Avatar } from "../common/Avatar";

interface ProfileAvatarProps {
  avatarUrl: string;
  name: string;
  onClick: () => void;
}

export function ProfileAvatar({ avatarUrl, name, onClick }: ProfileAvatarProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex items-center justify-center rounded-full p-0.5 transition active:scale-95"
      aria-label={`Profile menu for ${name}`}
    >
      <Avatar
        src={avatarUrl}
        alt={name}
        sizeClass="h-11 w-11"
        ringClass="ring-2 ring-[#BD83FF]"
        badgeColor="#19E58B"
      />
    </button>
  );
}
