interface PokerCardProps {
  card: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  highlighted?: boolean;
  rabbit?: boolean;
  showdownReveal?: boolean;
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
  angleClass = "",
  dealDelayMs = 0
}: PokerCardProps) {
  const dims =
    size === "xs"
      ? "h-11 w-8 rounded-lg text-xs"
      : size === "sm"
        ? "h-13 w-9.5 rounded-lg text-xs"
        : size === "lg"
          ? "h-20 w-14 rounded-xl text-lg"
          : "h-15 w-11 rounded-xl text-sm";

  if (!card) {
    return (
      <div
        style={{ animationDelay: `${dealDelayMs}ms` }}
        className={`animate-poker-card-deal flex items-center justify-center border border-[#BD83FF]/65 bg-gradient-to-br from-[#421B70] to-[#170B2B] shadow-md ${dims} ${angleClass}`}
      >
        <span className="text-xs font-black text-[#FFD43B]">♠</span>
      </div>
    );
  }

  const rank = card[0] === "T" ? "10" : card[0];
  const suit = SUIT_MAP[card[1] ?? "s"] ?? { sym: "♠", red: false };

  return (
    <div
      style={{ animationDelay: `${dealDelayMs}ms` }}
      className={`poker-card-face ${
        showdownReveal ? "animate-poker-card-flip" : "animate-poker-card-deal"
      } relative flex flex-col items-center justify-center border font-black select-none ${dims} ${angleClass} ${
        suit.red ? "text-[#E11D48]" : "text-slate-900"
      } ${
        highlighted
          ? "border-[#FFD43B] ring-2 ring-[#FFD43B] scale-105"
          : rabbit
            ? "border-dashed border-sky-400 opacity-85"
            : "border-slate-300"
      }`}
    >
      <span className="leading-none">{rank}</span>
      <span className="leading-none">{suit.sym}</span>
    </div>
  );
}
