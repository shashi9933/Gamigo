import type { UnoCard, UnoColor } from "@shared/games/uno/types";

interface UnoCard3DProps {
  card: UnoCard;
  size?: "sm" | "md" | "lg";
  highContrast?: boolean;
  playable?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

const COLOR_HEX: Record<UnoColor | "wild", string> = {
  red: "#FF304D",
  blue: "#1687FF",
  green: "#12C879",
  yellow: "#FFD43B",
  wild: "#24202B"
};

const HC_SYMBOLS: Record<UnoColor | "wild", string> = {
  red: "▲",
  yellow: "●",
  green: "■",
  blue: "◆",
  wild: "★"
};

function labelFor(value: UnoCard["value"]): string {
  switch (value) {
    case "skip":
      return "⊘";
    case "reverse":
      return "⇄";
    case "draw2":
      return "+2";
    case "wild":
      return "WILD";
    case "wild4":
      return "+4";
    case "discard_all":
      return "ALL";
    case "targeted_draw2":
      return "⊕2";
    default:
      return value;
  }
}

export function UnoCard3D({
  card,
  size = "md",
  highContrast = false,
  playable = false,
  selected = false,
  disabled = false,
  onClick
}: UnoCard3DProps) {
  const dims =
    size === "sm"
      ? "h-16 w-11 rounded-xl"
      : size === "lg"
        ? "h-28 w-20 rounded-2xl"
        : "h-24 w-16 rounded-2xl";

  const label = labelFor(card.value);
  const bg = COLOR_HEX[card.color];
  const isYellow = card.color === "yellow";
  const isWild = card.color === "wild";

  const content = (
    <div
      style={{ backgroundColor: bg }}
      className={`uno-card-3d relative flex flex-col items-center justify-center overflow-hidden border-[3px] border-white select-none ${dims} ${
        playable ? "uno-card-3d-playable" : ""
      } ${selected ? "-translate-y-4 scale-105 ring-4 ring-[#FFD43B]" : ""} ${
        disabled ? "opacity-50 saturate-50" : ""
      }`}
    >
      {/* Glossy top-left sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-4 -top-4 h-14 w-20 rotate-12 rounded-full bg-white/20"
      />

      {/* Top-left corner index */}
      <span
        className={`absolute left-1 top-0.5 font-display text-[10px] font-bold leading-none ${
          isYellow ? "text-[#2B1700]" : "text-white"
        }`}
      >
        {label}
        {highContrast ? ` ${HC_SYMBOLS[card.color]}` : ""}
      </span>

      {/* White tilted oval */}
      <div
        className={`flex items-center justify-center rounded-full border-2 border-white/85 shadow-inner ${
          size === "lg" ? "h-16 w-12 -rotate-12" : "h-12 w-9 -rotate-12"
        } ${isWild ? "bg-white" : "bg-white/95"}`}
      >
        {isWild ? (
          <div className="flex flex-col items-center">
            <div className="grid grid-cols-2 gap-0.5 rotate-12">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FF304D]" />
              <span className="h-2.5 w-2.5 rounded-sm bg-[#1687FF]" />
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FFD43B]" />
              <span className="h-2.5 w-2.5 rounded-sm bg-[#12C879]" />
            </div>
            <span className="mt-0.5 rotate-12 font-display text-[10px] font-black text-[#170B2B]">
              {label}
            </span>
          </div>
        ) : (
          <span
            style={{ color: isYellow ? "#C97A00" : bg }}
            className={`rotate-12 font-display font-black drop-shadow-sm ${
              size === "lg" ? "text-2xl" : "text-lg"
            }`}
          >
            {label}
          </span>
        )}
      </div>

      {/* Bottom-right corner index */}
      <span
        className={`absolute bottom-0.5 right-1 rotate-180 font-display text-[10px] font-bold leading-none ${
          isYellow ? "text-[#2B1700]" : "text-white"
        }`}
      >
        {label}
      </span>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="shrink-0 transition-transform duration-150 hover:-translate-y-1.5 focus:outline-none"
      >
        {content}
      </button>
    );
  }

  return content;
}
