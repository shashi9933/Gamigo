import { Crown, Eye } from "lucide-react";

interface GamePlayerAvatarProps {
  name: string;
  avatarUrl: string;
  isActive?: boolean;
  isWinner?: boolean;
  isOffline?: boolean;
  isSpectator?: boolean;
  badgeText?: string | number | null;
  subLabel?: string | null;
  size?: "sm" | "md" | "lg";
}

export function GamePlayerAvatar({
  name,
  avatarUrl,
  isActive = false,
  isWinner = false,
  isOffline = false,
  isSpectator = false,
  badgeText,
  subLabel,
  size = "md"
}: GamePlayerAvatarProps) {
  const sizeClass =
    size === "sm"
      ? "h-10 w-10"
      : size === "lg"
        ? "h-16 w-16"
        : "h-12 w-12";

  return (
    <div className={`relative flex flex-col items-center text-center ${isOffline ? "opacity-60" : ""}`}>
      {isWinner && (
        <span className="absolute -top-3.5 z-20 rounded-full bg-[#FFD43B] p-1 text-[#4B2300] shadow-lg animate-bounce">
          <Crown className="h-3 w-3 fill-current" />
        </span>
      )}

      <div
        className={`relative rounded-full p-0.5 transition-all ${
          isActive
            ? "animate-gm-active-avatar bg-gradient-to-tr from-[#FFD43B] to-[#942EFF]"
            : "bg-[#BD83FF]/45"
        }`}
      >
        <img
          src={avatarUrl}
          alt={name}
          className={`${sizeClass} rounded-full object-cover ${isOffline ? "grayscale" : ""}`}
        />

        {/* Online / Offline dot */}
        <span
          className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#170B2B] ${
            isOffline ? "bg-[#FF304D]" : "bg-[#19E58B]"
          }`}
        />

        {/* Spectator badge */}
        {isSpectator && (
          <span className="absolute -left-1 -top-1 rounded-full bg-[#34145B] p-0.5 text-[#BD83FF] ring-1 ring-[#BD83FF]/50">
            <Eye className="h-2.5 w-2.5" />
          </span>
        )}

        {/* Numeric / Count / Level Badge */}
        {badgeText !== undefined && badgeText !== null && (
          <span className="absolute -right-1.5 -top-1 flex min-w-[20px] items-center justify-center rounded-full bg-[#942EFF] px-1 py-0.5 font-mono text-[10px] font-black text-white ring-2 ring-[#170B2B]">
            {badgeText}
          </span>
        )}
      </div>

      <span className="mt-1 max-w-[74px] truncate rounded-full bg-[#170B2B]/80 px-2 py-0.5 text-[11px] font-extrabold text-white">
        {name}
      </span>

      {subLabel && (
        <span className="mt-0.5 font-mono text-[10px] font-bold text-[#FFD43B]">
          {subLabel}
        </span>
      )}
    </div>
  );
}
