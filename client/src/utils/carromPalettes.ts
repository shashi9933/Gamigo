export type CarromColorThemeId =
  | "royal-neon"
  | "cyber-slate"
  | "emerald-plasma"
  | "crimson-ruby"
  | "imperial-wood"
  | "ocean-sapphire"
  | "amethyst-magenta"
  | "pearl-frost"
  | "golden-onyx";

export interface CarromBoardPalette {
  id: CarromColorThemeId;
  label: string;
  swatch: string;
  dotColor: string;
  railTop: string;
  railMid: string;
  railBottom: string;
  railBorder: string;
  surfaceCenter: string;
  surfaceMid: string;
  surfaceEdge: string;
  lineColor: string;
  lineAccent: string;
  pocketNeon: string;
  aimRay: string;
  bankRay: string;
  frameShadow: string;
}

/** Shared Carrom 3D surface & neon rail palettes used by both the in-game board switcher and Lobby preferences. */
export const CARROM_PALETTES: readonly CarromBoardPalette[] = [
  {
    id: "royal-neon",
    label: "Royal Neon",
    swatch: "linear-gradient(135deg, #4C1D95, #22D3EE)",
    dotColor: "#4C1D95",
    railTop: "#311E68",
    railMid: "#1C1042",
    railBottom: "#100726",
    railBorder: "rgba(34, 211, 238, 0.52)",
    surfaceCenter: "#3B2378",
    surfaceMid: "#261452",
    surfaceEdge: "#150A35",
    lineColor: "#F59E0B",
    lineAccent: "#FDE68A",
    pocketNeon: "#22D3EE",
    aimRay: "#22D3EE",
    bankRay: "#A855F7",
    frameShadow: "rgba(34, 211, 238, 0.24)"
  },
  {
    id: "cyber-slate",
    label: "Cyber Obsidian",
    swatch: "linear-gradient(135deg, #0F172A, #38BDF8)",
    dotColor: "#0F172A",
    railTop: "#1E293B",
    railMid: "#0F172A",
    railBottom: "#020617",
    railBorder: "rgba(56, 189, 248, 0.58)",
    surfaceCenter: "#1E293B",
    surfaceMid: "#0F172A",
    surfaceEdge: "#090E1A",
    lineColor: "#38BDF8",
    lineAccent: "#E0F2FE",
    pocketNeon: "#38BDF8",
    aimRay: "#7DD3FC",
    bankRay: "#FACC15",
    frameShadow: "rgba(56, 189, 248, 0.25)"
  },
  {
    id: "emerald-plasma",
    label: "Emerald Plasma",
    swatch: "linear-gradient(135deg, #065F46, #34D399)",
    dotColor: "#065F46",
    railTop: "#065F46",
    railMid: "#064E3B",
    railBottom: "#022C22",
    railBorder: "rgba(52, 211, 153, 0.55)",
    surfaceCenter: "#0F513D",
    surfaceMid: "#083A2C",
    surfaceEdge: "#042219",
    lineColor: "#FBBF24",
    lineAccent: "#FEF08A",
    pocketNeon: "#34D399",
    aimRay: "#34D399",
    bankRay: "#FDE047",
    frameShadow: "rgba(52, 211, 153, 0.25)"
  },
  {
    id: "crimson-ruby",
    label: "Crimson Ruby",
    swatch: "linear-gradient(135deg, #7F1D1D, #FB7185)",
    dotColor: "#7F1D1D",
    railTop: "#500724",
    railMid: "#3B071B",
    railBottom: "#1C040E",
    railBorder: "rgba(251, 113, 133, 0.55)",
    surfaceCenter: "#5B132D",
    surfaceMid: "#3C0B1D",
    surfaceEdge: "#210510",
    lineColor: "#F59E0B",
    lineAccent: "#FDE68A",
    pocketNeon: "#FB7185",
    aimRay: "#FDE047",
    bankRay: "#38BDF8",
    frameShadow: "rgba(244, 63, 94, 0.25)"
  },
  {
    id: "imperial-wood",
    label: "Imperial Maple",
    swatch: "linear-gradient(135deg, #78350F, #FDE68A)",
    dotColor: "#B45309",
    railTop: "#6D3314",
    railMid: "#4A200A",
    railBottom: "#2B1104",
    railBorder: "rgba(251, 191, 36, 0.52)",
    surfaceCenter: "#FEF3C7",
    surfaceMid: "#FDE68A",
    surfaceEdge: "#F5D08A",
    lineColor: "#991B1B",
    lineAccent: "#B45309",
    pocketNeon: "#F59E0B",
    aimRay: "#0284C7",
    bankRay: "#E11D48",
    frameShadow: "rgba(245, 158, 11, 0.25)"
  },
  {
    id: "ocean-sapphire",
    label: "Ocean Sapphire",
    swatch: "linear-gradient(135deg, #1E3A8A, #06B6D4)",
    dotColor: "#1D4ED8",
    railTop: "#1E40AF",
    railMid: "#1E3A8A",
    railBottom: "#0B173D",
    railBorder: "rgba(34, 211, 238, 0.55)",
    surfaceCenter: "#1D4ED8",
    surfaceMid: "#1E3A8A",
    surfaceEdge: "#0F2259",
    lineColor: "#FACC15",
    lineAccent: "#FEF08A",
    pocketNeon: "#06B6D4",
    aimRay: "#67E8F9",
    bankRay: "#FDE047",
    frameShadow: "rgba(6, 182, 212, 0.28)"
  },
  {
    id: "amethyst-magenta",
    label: "Neon Magenta",
    swatch: "linear-gradient(135deg, #701A75, #F472B6)",
    dotColor: "#A21CAF",
    railTop: "#701A75",
    railMid: "#4A044E",
    railBottom: "#29022B",
    railBorder: "rgba(244, 114, 182, 0.6)",
    surfaceCenter: "#7E1D7A",
    surfaceMid: "#4E0B52",
    surfaceEdge: "#2B042E",
    lineColor: "#F472B6",
    lineAccent: "#FBCFE8",
    pocketNeon: "#F472B6",
    aimRay: "#22D3EE",
    bankRay: "#FACC15",
    frameShadow: "rgba(244, 114, 182, 0.28)"
  },
  {
    id: "pearl-frost",
    label: "Arctic Pearl",
    swatch: "linear-gradient(135deg, #E2E8F0, #38BDF8)",
    dotColor: "#E2E8F0",
    railTop: "#334155",
    railMid: "#1E293B",
    railBottom: "#0F172A",
    railBorder: "rgba(56, 189, 248, 0.58)",
    surfaceCenter: "#F8FAFC",
    surfaceMid: "#E2E8F0",
    surfaceEdge: "#CBD5E1",
    lineColor: "#1D4ED8",
    lineAccent: "#0284C7",
    pocketNeon: "#38BDF8",
    aimRay: "#0284C7",
    bankRay: "#9333EA",
    frameShadow: "rgba(125, 211, 252, 0.28)"
  },
  {
    id: "golden-onyx",
    label: "Golden Onyx",
    swatch: "linear-gradient(135deg, #18181B, #FACC15)",
    dotColor: "#FACC15",
    railTop: "#27272A",
    railMid: "#18181B",
    railBottom: "#09090B",
    railBorder: "rgba(250, 204, 21, 0.58)",
    surfaceCenter: "#26231F",
    surfaceMid: "#171512",
    surfaceEdge: "#090807",
    lineColor: "#FACC15",
    lineAccent: "#FEF08A",
    pocketNeon: "#F59E0B",
    aimRay: "#FDE047",
    bankRay: "#38BDF8",
    frameShadow: "rgba(250, 204, 21, 0.26)"
  }
];
