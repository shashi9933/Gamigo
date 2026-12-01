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
    name: "Cobalt Blue",
    fill: "#0072B2",
    border: "#93C5FD",
    glow: "rgba(0, 114, 178, 0.65)",
    textOnFill: "#FFFFFF",
    symbol: "●",
    patternLabel: "Circle"
  },
  {
    index: 1,
    name: "Amber Orange",
    fill: "#E69F00",
    border: "#FDE68A",
    glow: "rgba(230, 159, 0, 0.65)",
    textOnFill: "#1F1200",
    symbol: "▲",
    patternLabel: "Triangle"
  },
  {
    index: 2,
    name: "Bright Gold",
    fill: "#F0E442",
    border: "#FFFFFF",
    glow: "rgba(240, 228, 66, 0.65)",
    textOnFill: "#1B1600",
    symbol: "★",
    patternLabel: "Star"
  },
  {
    index: 3,
    name: "Orchid Magenta",
    fill: "#CC79A7",
    border: "#FBCFE8",
    glow: "rgba(204, 121, 167, 0.65)",
    textOnFill: "#1F0918",
    symbol: "◆",
    patternLabel: "Diamond"
  },
  {
    index: 4,
    name: "Sky Cyan",
    fill: "#56B4E9",
    border: "#E0F2FE",
    glow: "rgba(86, 180, 233, 0.65)",
    textOnFill: "#062336",
    symbol: "■",
    patternLabel: "Square"
  }
];

export function getGotiStyle(slotIndex: number): GotiStyle {
  return GOTI_PALETTE[((slotIndex % GOTI_PALETTE.length) + GOTI_PALETTE.length) % GOTI_PALETTE.length]!;
}
