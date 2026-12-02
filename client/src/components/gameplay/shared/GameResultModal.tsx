import type { ReactNode } from "react";
import { Crown, RotateCcw } from "lucide-react";

interface GameResultModalProps {
  open: boolean;
  title: string;
  winnerName: string | null;
  winnerAvatarUrl?: string | null;
  subtitle: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  isHost: boolean;
  onRematch?: () => void;
  onBackToLobby: () => void;
  extraContent?: ReactNode;
}

export function GameResultModal({
  open,
  title,
  winnerName,
  winnerAvatarUrl,
  subtitle,
  primaryActionLabel,
  onPrimaryAction,
  isHost,
  onRematch,
  onBackToLobby,
  extraContent
}: GameResultModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="gm-glass-card relative w-full max-w-xs overflow-hidden rounded-[26px] p-5 text-center">
        {/* Decorative Confetti dots */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 flex justify-around">
          {["#FFD43B", "#FF304D", "#00D9A0", "#942EFF", "#FF9E24"].map((c, idx) => (
            <span
              key={idx}
              className="animate-gm-confetti h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: c, animationDelay: `${idx * 0.22}s` }}
            />
          ))}
        </div>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FFE885]/60 bg-gradient-to-b from-[#FFE055] to-[#F57C00] shadow-[0_0_24px_rgba(255,212,59,0.65)]">
          <Crown className="h-6 w-6 fill-[#4B2300] text-[#FFF8CC]" />
        </div>

        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#FFD43B]/15 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#FFD43B]">
          <span>{title}</span>
        </div>

        {winnerAvatarUrl && (
          <div className="mt-3 flex flex-col items-center">
            <div className="relative">
              <img
                src={winnerAvatarUrl}
                alt={winnerName ?? "Winner"}
                className="h-20 w-20 rounded-full object-cover ring-4 ring-[#FFD43B] shadow-[0_0_28px_rgba(255,212,59,0.65)]"
              />
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-[#FFE885] bg-gradient-to-r from-[#FF9E24] to-[#FFD43B] px-2.5 py-0.5 text-[10px] font-black text-[#170B2B] shadow">
                Winner
              </span>
            </div>
            {winnerName && (
              <p className="mt-3 font-display text-xl font-bold text-white">
                {winnerName}
              </p>
            )}
          </div>
        )}

        <p className="mt-1.5 text-xs font-semibold text-[#D8C9EA]">{subtitle}</p>

        {extraContent && <div className="mt-3">{extraContent}</div>}

        <div className="mt-4 flex flex-col gap-2">
          {primaryActionLabel && onPrimaryAction && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="gm-create-btn w-full rounded-2xl py-2.5 text-sm font-extrabold"
            >
              {primaryActionLabel}
            </button>
          )}
          {isHost && onRematch && (
            <button
              type="button"
              onClick={onRematch}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#12C879] py-2.5 text-sm font-black text-[#052918] shadow active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              1-Tap Rematch
            </button>
          )}
          {isHost && (
            <button
              type="button"
              onClick={onBackToLobby}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-white/15 py-2.5 text-xs font-extrabold text-white active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Back to Lobby
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
