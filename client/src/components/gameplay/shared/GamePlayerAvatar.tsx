import { Crown, Eye, Mic, MicOff } from "lucide-react";

export type AvatarVoiceState = "live" | "muted" | null;

export function resolveAvatarVoiceState(
  playerId: string,
  voicePeerIds: string[],
  voiceMutedIds: string[]
): AvatarVoiceState {
  if (!voicePeerIds.includes(playerId)) return null;
  return voiceMutedIds.includes(playerId) ? "muted" : "live";
}

interface GamePlayerAvatarProps {
  name: string;
  avatarUrl: string;
  isActive?: boolean;
  isWinner?: boolean;
  isOffline?: boolean;
  isSpectator?: boolean;
  isSpeaking?: boolean;
  voiceState?: AvatarVoiceState;
  badgeText?: string | number | null;
  subLabel?: string | null;
  size?: "sm" | "md" | "lg";
  hideName?: boolean;
}

export function GamePlayerAvatar({
  name,
  avatarUrl,
  isActive = false,
  isWinner = false,
  isOffline = false,
  isSpectator = false,
  isSpeaking = false,
  voiceState = null,
  badgeText,
  subLabel,
  size = "md",
  hideName = false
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
        className={`relative rounded-full p-0.5 transition-colors duration-150 ${
          isSpeaking
            ? "bg-gradient-to-tr from-[#19E58B] via-[#34D399] to-[#10B981] ring-4 ring-[#19E58B]/45 shadow-[0_0_16px_rgba(25,229,139,0.75)]"
            : isActive
              ? "animate-gm-active-avatar bg-gradient-to-tr from-[#FFD43B] to-[#942EFF]"
              : "bg-[#BD83FF]/45"
        }`}
      >
        <img
          src={avatarUrl}
          alt={name}
          className={`${sizeClass} rounded-full object-cover ${isOffline ? "grayscale" : ""}`}
        />

        {/* Online / Offline / Speaking dot */}
        {voiceState ? (
          <span
            title={
              voiceState === "muted"
                ? "Mic muted"
                : isSpeaking
                  ? "Speaking"
                  : "In live voice"
            }
            className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#170B2B] ${
              voiceState === "muted"
                ? "bg-[#FF304D] text-white"
                : isSpeaking
                  ? "animate-pulse bg-[#19E58B] text-[#052918] shadow-[0_0_8px_#19E58B]"
                  : "bg-[#19E58B]/90 text-[#052918]"
            }`}
          >
            {voiceState === "muted" ? (
              <MicOff className="h-2.5 w-2.5" />
            ) : (
              <Mic className="h-2.5 w-2.5" />
            )}
          </span>
        ) : (
          <span
            className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#170B2B] ${
              isOffline ? "bg-[#FF304D]" : "bg-[#19E58B]"
            }`}
          />
        )}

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

      {!hideName && (
        <span className="mt-1 max-w-[74px] truncate rounded-full bg-[#170B2B]/80 px-2 py-0.5 text-[11px] font-extrabold text-white">
          {name}
        </span>
      )}

      {subLabel && (
        <span className="mt-0.5 font-mono text-[10px] font-bold text-[#FFD43B]">
          {subLabel}
        </span>
      )}
    </div>
  );
}
