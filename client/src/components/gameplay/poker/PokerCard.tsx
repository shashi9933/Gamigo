interface PokerCardProps {
  card: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  highlighted?: boolean;
  rabbit?: boolean;
  angleClass?: string;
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
  angleClass = ""
}: PokerCardProps) {
  const dims =
    size === "xs"
      ? "h-8 w-6 rounded-md text-[10px]"
      : size === "sm"
        ? "h-11 w-8 rounded-lg text-xs"
        : size === "lg"
          ? "h-20 w-14 rounded-xl text-lg"
          : "h-15 w-11 rounded-xl text-sm";

  if (!card) {
    return (
      <div
        className={`flex items-center justify-center border border-[#BD83FF]/50 bg-gradient-to-br from-[#421B70] to-[#170B2B] shadow-md ${dims} ${angleClass}`}
      >
        <span className="text-[10px] font-black text-[#FFD43B]">♠</span>
      </div>
    );
  }

  const rank = card[0] === "T" ? "10" : card[0];
  const suit = SUIT_MAP[card[1] ?? "s"] ?? { sym: "♠", red: false };

  return (
    <div
      className={`poker-card-face animate-card-pop relative flex flex-col items-center justify-center border font-black select-none ${dims} ${angleClass} ${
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
