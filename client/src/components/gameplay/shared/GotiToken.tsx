import { getGotiStyle } from "@shared/games/gotiPalette";

interface GotiTokenProps {
  slotIndex: number;
  size?: "xs" | "sm" | "md";
  highlight?: boolean;
  onClick?: () => void;
  title?: string;
}

/**
 * High-differential Okabe-Ito colorblind-safe Goti (token) with
 * embossed geometric symbol so every player is distinct even in monochrome.
 */
export function GotiToken({
  slotIndex,
  size = "sm",
  highlight = false,
  onClick,
  title
}: GotiTokenProps) {
  const style = getGotiStyle(slotIndex);
  const dims =
    size === "xs"
      ? "h-4 w-4 text-[9px]"
      : size === "md"
        ? "h-7 w-7 text-xs"
        : "h-5 w-5 text-[10px]";

  const inner = (
    <span
      title={title ?? `${style.name} (${style.patternLabel})`}
      style={{
        backgroundColor: style.fill,
        borderColor: style.border,
        color: style.textOnFill,
        boxShadow: highlight
          ? `0 0 0 2px #FFFFFF, 0 0 14px ${style.glow}`
          : "0 2px 6px rgba(0,0,0,0.55)"
      }}
      className={`relative inline-flex items-center justify-center rounded-full border-2 font-black leading-none select-none transition-transform ${dims} ${
        highlight ? "scale-125 animate-bounce" : ""
      }`}
    >
      <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">{style.symbol}</span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex items-center justify-center focus:outline-none active:scale-90"
      >
        {inner}
      </button>
    );
  }

  return inner;
}
