export interface GotiStyle {
  index: number;
  name: string;
  fill: string;
  border: string;
  glow: string;
  textOnFill: string;
  symbol: "●" | "▲" | "★" | "◆" | "■";
  patternLabel: string;
}

/**
 * Okabe-Ito inspired 5-player high-differential palette.
 * Designed so players with red-green color blindness (protanopia / deuteranopia)
 * can distinguish every goti by both hue/luminance AND geometric symbol.
 */
export const GOTI_PALETTE: readonly GotiStyle[] = [
  {
    index: 0,
    name: "Classic Red",
    fill: "#EF4444",
    border: "#FCA5A5",
    glow: "rgba(239, 68, 68, 0.7)",
    textOnFill: "#FFFFFF",
    symbol: "●",
    patternLabel: "Circle"
  },
  {
    index: 1,
    name: "Classic Green",
    fill: "#16A34A",
    border: "#86EFAC",
    glow: "rgba(22, 163, 74, 0.7)",
    textOnFill: "#FFFFFF",
    symbol: "▲",
    patternLabel: "Triangle"
  },
  {
    index: 2,
    name: "Classic Yellow",
    fill: "#FACC15",
    border: "#FEF08A",
    glow: "rgba(250, 204, 21, 0.72)",
    textOnFill: "#1F1600",
    symbol: "★",
    patternLabel: "Star"
  },
  {
    index: 3,
    name: "Classic Blue",
    fill: "#2563EB",
    border: "#93C5FD",
    glow: "rgba(37, 99, 235, 0.7)",
    textOnFill: "#FFFFFF",
    symbol: "◆",
    patternLabel: "Diamond"
  },
  {
    index: 4,
    name: "Royal Purple",
    fill: "#9333EA",
    border: "#D8B4FE",
    glow: "rgba(147, 51, 234, 0.7)",
    textOnFill: "#FFFFFF",
    symbol: "■",
    patternLabel: "Square"
  }
];

export function getGotiStyle(slotIndex: number): GotiStyle {
  return GOTI_PALETTE[((slotIndex % GOTI_PALETTE.length) + GOTI_PALETTE.length) % GOTI_PALETTE.length]!;
}
