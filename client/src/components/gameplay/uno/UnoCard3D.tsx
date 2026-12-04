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
  dealFlip?: boolean;
  dealDelayMs?: number;
  onClick?: () => void;
}

const COLOR_HEX: Record<UnoColor | "wild", string> = {
  red: "#FF304D",
  blue: "#1687FF",
  green: "#12C879",
  yellow: "#FFD43B",
  wild: "#24202B"
};

const SOLID_GRADIENT_BRIGHT: Record<UnoColor | "wild", string> = {
  red: "linear-gradient(155deg, #FF5A70 0%, #E81C3A 54%, #9E0A24 100%)",
  blue: "linear-gradient(155deg, #3DA4FF 0%, #1672F0 54%, #0B3E99 100%)",
  green: "linear-gradient(155deg, #2EE69B 0%, #0EA866 54%, #075E39 100%)",
  yellow: "linear-gradient(155deg, #FFE866 0%, #F5B800 58%, #B87600 100%)",
  wild: "linear-gradient(155deg, #3A3248 0%, #1F1829 56%, #0E0916 100%)"
};

const SOLID_GRADIENT_MUTED: Record<UnoColor | "wild", string> = {
  red: "linear-gradient(155deg, #C72C42 0%, #96162A 56%, #5E0A17 100%)",
  blue: "linear-gradient(155deg, #2564B8 0%, #15458A 56%, #0B2552 100%)",
  green: "linear-gradient(155deg, #219162 0%, #126643 56%, #093B26 100%)",
  yellow: "linear-gradient(155deg, #CC9E1E 0%, #9E730B 58%, #6B4C04 100%)",
  wild: "linear-gradient(155deg, #2B2436 0%, #191422 56%, #0C0912 100%)"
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
  dealFlip = false,
  dealDelayMs = 0,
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
  const mutedCard = disabled && !matchesTable;
  const solidGradient = mutedCard
    ? SOLID_GRADIENT_MUTED[card.color]
    : SOLID_GRADIENT_BRIGHT[card.color];

  const boxShadow = playable
    ? `-4px 10px 20px rgba(0, 0, 0, 0.78), 0 4px 0 #FDE68A, 0 0 0 2.5px #FFFFFF, 0 0 20px ${glowColor}BB, inset 0 2px 2px rgba(255, 255, 255, 0.78)`
    : matchesTable
      ? `-4px 7px 15px rgba(0, 0, 0, 0.72), 0 4px 0 #E2E8F0, 0 0 0 1.5px #FFFFFF, 0 0 14px ${glowColor}88, inset 0 2px 1.5px rgba(255, 255, 255, 0.65)`
      : undefined;

  const content = (
    <div
      style={{
        background: solidGradient,
        boxShadow,
        animationDelay: dealFlip ? `${dealDelayMs}ms` : undefined
      }}
      className={`uno-card-3d relative flex flex-col items-center justify-center overflow-hidden border-[2.5px] border-[#FFFFFF] select-none transition-transform duration-200 ease-out ${dims} ${
        dealFlip ? "animate-uno-card-deal-flip" : ""
      } ${
        playable
          ? "uno-card-3d-playable -translate-y-3.5 cursor-pointer"
          : matchesTable
            ? "-translate-y-1"
            : ""
      } ${selected ? "!-translate-y-5 ring-4 ring-[#FFD43B]" : ""}`}
    >
      {/* Diagonal glossy 3D specular sheen — strictly non-transparent card body */}
      <div
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(132deg, rgba(255,255,255,0.44) 0%, rgba(255,255,255,0.16) 24%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.18) 100%)"
        }}
        className="pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-5 -top-5 h-16 w-24 rotate-12 rounded-full bg-white/25"
      />

      {/* Top-left corner index — kept bold & tight at left edge for overlapping fan readability */}
      <span
        className={`absolute left-1.5 top-1 z-10 font-display text-[11px] font-black leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)] ${
          isYellow ? "text-[#2B1700]" : "text-white"
        }`}
      >
        {label}
        {highContrast ? ` ${HC_SYMBOLS[card.color]}` : ""}
      </span>

      {/* Solid Crisp Tilted Oval */}
      <div
        className={`relative z-10 flex items-center justify-center rounded-full border-2 border-[#FFFFFF] bg-[#F8FAFC] shadow-[inset_0_2px_4px_rgba(0,0,0,0.22),0_2px_6px_rgba(0,0,0,0.3)] ${
          size === "lg" ? "h-16 w-12 -rotate-12" : "h-12 w-9 -rotate-12"
        }`}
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
