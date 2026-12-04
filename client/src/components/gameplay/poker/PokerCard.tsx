interface PokerCardProps {
  card: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  highlighted?: boolean;
  rabbit?: boolean;
  showdownReveal?: boolean;
  flipDeal?: boolean;
  angleClass?: string;
  dealDelayMs?: number;
}

const SUIT_MAP: Record<string, { sym: string; red: boolean }> = {
  s: { sym: "♠", red: false },
  h: { sym: "♥", red: true },
  d: { sym: "♦", red: true },
  c: { sym: "♣", red: false }
};

export function PokerCard({
  card,
  size = "md",
  highlighted = false,
  rabbit = false,
  showdownReveal = false,
  flipDeal = false,
  angleClass = "",
  dealDelayMs = 0
}: PokerCardProps) {
  const dims =
    size === "xs"
      ? "h-9.5 w-7 rounded-md text-[10px] sm:h-11 sm:w-7.5 sm:rounded-lg sm:text-[11px]"
      : size === "sm"
        ? "h-11 w-8 rounded-md text-[11px] sm:h-13 sm:w-9.5 sm:rounded-lg sm:text-xs"
        : size === "lg"
          ? "h-20 w-14 rounded-xl text-lg"
          : "h-14 w-10 rounded-xl text-xs sm:h-15 sm:w-11 sm:text-sm";

  if (!card) {
    return (
      <div
        style={{ animationDelay: `${dealDelayMs}ms` }}
        className={`poker-card-back animate-poker-card-deal relative flex items-center justify-center overflow-hidden border-[2px] border-white ${dims} ${angleClass}`}
      >
        <div
          aria-hidden="true"
          style={{
            background:
              "linear-gradient(132deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 52%)"
          }}
          className="pointer-events-none absolute inset-0"
        />
        <span className="relative z-10 text-xs font-black text-[#FFD43B] drop-shadow">
          ♠
        </span>
      </div>
    );
  }

  const rank = card[0] === "T" ? "10" : card[0];
  const suit = SUIT_MAP[card[1] ?? "s"] ?? { sym: "♠", red: false };

  return (
    <div
      style={{ animationDelay: `${dealDelayMs}ms` }}
      className={`poker-card-face ${
        showdownReveal
          ? "animate-poker-card-flip"
          : flipDeal
            ? "animate-poker-card-deal-flip"
            : "animate-poker-card-deal"
      } relative flex flex-col items-center justify-center overflow-hidden border-[2px] font-black select-none ${dims} ${angleClass} ${
        suit.red ? "text-[#E11D48]" : "text-slate-900"
      } ${
        highlighted
          ? "border-[#FFD43B] ring-2 ring-[#FFD43B] scale-105"
          : rabbit
            ? "border-dashed border-sky-400"
            : "border-white"
      }`}
    >
      <div
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(132deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.12) 28%, rgba(255,255,255,0) 54%)"
        }}
        className="pointer-events-none absolute inset-0"
      />
      <span className="relative z-10 leading-none">{rank}</span>
      <span className="relative z-10 leading-none">{suit.sym}</span>
    </div>
  );
}
