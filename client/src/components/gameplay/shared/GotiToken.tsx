import { useId } from "react";
import { getGotiStyle } from "@shared/games/gotiPalette";

interface GotiTokenProps {
  slotIndex: number;
  size?: "xs" | "sm" | "md";
  highlight?: boolean;
  hopping?: boolean;
  activeGlow?: boolean;
  variant?: "pawn" | "badge";
  onClick?: () => void;
  title?: string;
}

/**
 * High-differential Okabe-Ito colorblind-safe 3D sculpted Pawn Goti with
 * glossy specular highlights and embossed geometric symbol.
 */
export function GotiToken({
  slotIndex,
  size = "sm",
  highlight = false,
  hopping = false,
  activeGlow = false,
  variant = "pawn",
  onClick,
  title
}: GotiTokenProps) {
  const uid = useId().replace(/:/g, "");
  const style = getGotiStyle(slotIndex);

  if (variant === "badge") {
    const dims =
      size === "xs"
        ? "h-4 w-4 text-[9px]"
        : size === "md"
          ? "h-7 w-7 text-xs"
          : "h-5 w-5 text-[10px]";
    return (
      <span
        title={title ?? `${style.name} (${style.patternLabel})`}
        style={{
          background: `radial-gradient(circle at 32% 28%, #FFFFFFAA 0%, ${style.fill} 42%, #00000055 100%)`,
          borderColor: style.border,
          color: style.textOnFill,
          boxShadow:
            highlight || activeGlow
              ? `0 0 0 2px #FFFFFF, 0 0 14px ${style.glow}`
              : "0 2px 6px rgba(0,0,0,0.55)"
        }}
        className={`relative inline-flex items-center justify-center rounded-full border-2 font-black leading-none select-none ${dims}`}
      >
        {style.symbol}
      </span>
    );
  }

  const svgDims =
    size === "xs"
      ? "h-[22px] w-[19px]"
      : size === "md"
        ? "h-[38px] w-[32px]"
        : "h-[28px] w-[24px]";

  const gradBody = `gb_${uid}`;
  const gradHead = `gh_${uid}`;

  const inner = (
    <span
      title={title ?? `${style.name} (${style.patternLabel})`}
      style={{
        filter: highlight
          ? `drop-shadow(0 0 8px #FFFFFF) drop-shadow(0 3px 6px rgba(0,0,0,0.7))`
          : activeGlow
            ? `drop-shadow(0 0 8px #FFD43B) drop-shadow(0 3px 5px rgba(0,0,0,0.65))`
            : `drop-shadow(0 3px 4px rgba(0,0,0,0.65))`,
        willChange: "transform"
      }}
      className={`relative inline-flex -translate-y-0.5 items-center justify-center select-none ${
        hopping
          ? "gm-goti-hopping"
          : highlight
            ? "gm-goti-playable"
            : activeGlow
              ? "scale-110 transition-transform duration-150"
              : ""
      }`}
    >
      <svg
        viewBox="0 0 32 38"
        className={`${svgDims} overflow-visible`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradBody} x1="15%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor={style.border} />
            <stop offset="32%" stopColor={style.fill} />
            <stop offset="100%" stopColor="#120624" stopOpacity="0.88" />
          </linearGradient>
          <radialGradient id={gradHead} cx="35%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="28%" stopColor={style.border} />
            <stop offset="68%" stopColor={style.fill} />
            <stop offset="100%" stopColor="#140726" stopOpacity="0.82" />
          </radialGradient>
        </defs>

        {/* Ground contact shadow */}
        <ellipse cx="16" cy="35.2" rx="10.5" ry="2.6" fill="rgba(0,0,0,0.52)" />

        {/* Active golden pedestal ring when highlighted */}
        {(highlight || activeGlow) && (
          <ellipse
            cx="16"
            cy="33.2"
            rx="12.2"
            ry="3.6"
            fill="none"
            stroke="#FFD43B"
            strokeWidth="1.6"
          />
        )}

        {/* 3D Pedestal Base */}
        <path
          d="M5.5 31.2 C5.5 27.6 26.5 27.6 26.5 31.2 L25.6 33.4 C25.6 36.2 6.4 36.2 6.4 33.4 Z"
          fill={`url(#${gradBody})`}
          stroke={style.border}
          strokeWidth="1.1"
        />
        <ellipse
          cx="16"
          cy="30.6"
          rx="9.5"
          ry="2.2"
          fill={style.fill}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="0.6"
        />

        {/* Tapered Conical Body */}
        <path
          d="M8.8 30.2 L12.3 15.8 L19.7 15.8 L23.2 30.2 C23.2 32.1 8.8 32.1 8.8 30.2 Z"
          fill={`url(#${gradBody})`}
          stroke={style.border}
          strokeWidth="0.9"
        />
        {/* Vertical glass gleam on body */}
        <path
          d="M11.6 28.4 L13.4 17.4 L15.2 17.4 L14.1 28.8 Z"
          fill="rgba(255,255,255,0.28)"
        />

        {/* Collar ring */}
        <ellipse
          cx="16"
          cy="15.8"
          rx="5.4"
          ry="1.9"
          fill={style.border}
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="0.6"
        />

        {/* 3D Spherical Head */}
        <circle
          cx="16"
          cy="9.6"
          r="6.8"
          fill={`url(#${gradHead})`}
          stroke={style.border}
          strokeWidth="1.1"
        />
        <ellipse
          cx="13.4"
          cy="6.8"
          rx="2.3"
          ry="1.2"
          transform="rotate(-26 13.4 6.8)"
          fill="rgba(255,255,255,0.75)"
        />

        {/* Colorblind Geometric Symbol Pill on Chest */}
        <circle
          cx="16"
          cy="24.2"
          r="4.2"
          fill={style.fill}
          stroke={style.border}
          strokeWidth="0.9"
        />
        <text
          x="16"
          y="25.8"
          textAnchor="middle"
          fontSize="5.6"
          fontWeight="900"
          fill={style.textOnFill}
        >
          {style.symbol}
        </text>
      </svg>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          onClick();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
        className="flex cursor-pointer touch-manipulation items-center justify-center p-1 focus:outline-none active:scale-90"
      >
        {inner}
      </button>
    );
  }

  return inner;
}
