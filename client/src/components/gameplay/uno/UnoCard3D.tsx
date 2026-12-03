import type { UnoCard, UnoColor } from "@shared/games/uno/types";

interface UnoCard3DProps {
  card: UnoCard;
  size?: "sm" | "md" | "lg";
  highContrast?: boolean;
  playable?: boolean;
  /** True when this card matches the active table colour or number/symbol */
  matchesTable?: boolean;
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
  matchesTable = false,
  selected = false,
  disabled = false,
  onClick
}: UnoCard3DProps) {
  // Uniform sizing for hand cards matching horizontal dock spec
  const dims =
    size === "sm"
      ? "h-16 w-11 rounded-xl"
      : size === "lg"
        ? "h-28 w-20 rounded-2xl"
        : "h-[88px] w-[60px] rounded-xl sm:h-[96px] sm:w-[66px]";

  const label = labelFor(card.value);
  const bg = COLOR_HEX[card.color];
  const isYellow = card.color === "yellow";
  const isWild = card.color === "wild";
  const glowColor = isWild ? "#60A5FA" : bg;

  const boxShadow = playable
    ? `0 0 0 2.5px #FFFFFF, 0 8px 20px ${glowColor}AA, 0 0 18px rgba(96, 165, 250, 0.45)`
    : matchesTable
      ? `0 0 0 1.5px rgba(255,255,255,0.65), 0 0 14px ${glowColor}88`
      : undefined;

  const content = (
    <div
      style={{ backgroundColor: bg, boxShadow }}
      className={`uno-card-3d relative flex flex-col items-center justify-center overflow-hidden border-[2.5px] border-white select-none transition-transform duration-150 ease-out ${dims} ${
        playable ? "-translate-y-3.5 cursor-pointer" : matchesTable ? "-translate-y-1" : ""
      } ${selected ? "!-translate-y-5 ring-4 ring-[#FFD43B]" : ""} ${
        disabled && !matchesTable ? "opacity-65" : disabled ? "opacity-85" : ""
      }`}
    >
      {/* Glossy top-left sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-4 -top-4 h-14 w-20 rotate-12 rounded-full bg-white/20"
      />

      {/* Top-left corner index — kept bold & tight at left edge for overlapping fan readability */}
      <span
        className={`absolute left-1.5 top-1 font-display text-[11px] font-black leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] ${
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
        className="shrink-0 transition-transform duration-200 hover:-translate-y-1 focus:outline-none"
      >
        {content}
      </button>
    );
  }

  return content;
}
