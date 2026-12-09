import type { GameId } from "@shared/engine";

export type BoardThemeId =
  | "violet-lounge"
  | "sky-dream"
  | "cyber-cyan"
  | "emerald-jade"
  | "sunset-rose"
  | "frosted-pearl";

export interface BoardThemeSpec {
  id: BoardThemeId;
  name: string;
  tagline: string;
  previewSwatch: [string, string, string];
  // Outer Arena Background
  arenaBg: string;
  orbTop: string;
  orbBottom: string;
  hasClouds?: boolean;
  // Chassis & Glass Surfaces
  boardFrameBg: string;
  boardFrameBorder: string;
  boardFrameGlow: string;
  boardGridBg: string;
  // Ludo Tiles
  ludoTrackBg: string;
  ludoTrackBorder: string;
  ludoCenterBg: string;
  // Snakes & Ladders Alternating Tiles
  snakeTileA: string;
  snakeTileB: string;
  snakeTileText: string;
  // Card Tables (UNO / Poker)
  tableFeltBg: string;
  tableRimBorder: string;
  tableRimShadow: string;
  // Glass Cards & Badges
  pillBg: string;
  pillBorder: string;
  accentHex: string;
}

export const BOARD_THEMES: readonly BoardThemeSpec[] = [
  {
    id: "violet-lounge",
    name: "Royal Velvet",
    tagline: "Neon Obsidian Lounge",
    previewSwatch: ["#170B2B", "#6528C7", "#FFD43B"],
    arenaBg:
      "radial-gradient(circle at 50% 18%, rgba(148,46,255,0.3) 0%, #1E0C38 48%, #110622 100%)",
    orbTop: "rgba(189, 131, 255, 0.28)",
    orbBottom: "rgba(255, 158, 36, 0.16)",
    boardFrameBg: "rgba(27, 9, 54, 0.94)",
    boardFrameBorder: "rgba(189, 131, 255, 0.52)",
    boardFrameGlow:
      "0 18px 44px rgba(0,0,0,0.72), 0 0 28px rgba(148, 46, 255, 0.25), inset 0 1.5px 2px rgba(255,255,255,0.22)",
    boardGridBg: "rgba(18, 6, 36, 0.9)",
    ludoTrackBg:
      "linear-gradient(165deg, rgba(83, 40, 140, 0.85) 0%, rgba(40, 16, 74, 0.95) 100%)",
    ludoTrackBorder: "rgba(255, 255, 255, 0.16)",
    ludoCenterBg: "#1D0B38",
    snakeTileA: "linear-gradient(160deg, #8B64CF 0%, #5F399C 55%, #3E1F72 100%)",
    snakeTileB: "linear-gradient(160deg, #3A1A69 0%, #240E49 60%, #15062E 100%)",
    snakeTileText: "#FFFFFF",
    tableFeltBg: "radial-gradient(circle at 50% 42%, #4C1D95 0%, #240B4B 68%, #15052E 100%)",
    tableRimBorder: "rgba(189, 131, 255, 0.65)",
    tableRimShadow: "0 14px 34px rgba(0,0,0,0.65), 0 0 26px rgba(148,46,255,0.35)",
    pillBg: "rgba(35, 14, 68, 0.86)",
    pillBorder: "rgba(189, 131, 255, 0.32)",
    accentHex: "#BD83FF"
  },
  {
    id: "sky-dream",
    name: "Cloud Dream",
    tagline: "Airy Twilight & Pearl Glass",
    previewSwatch: ["#4169E1", "#93A5FF", "#FFF6E5"],
    arenaBg:
      "linear-gradient(180deg, #2E48C9 0%, #5A6BE2 44%, #8E84E8 78%, #3B49B8 100%)",
    orbTop: "rgba(255, 255, 255, 0.38)",
    orbBottom: "rgba(165, 216, 255, 0.35)",
    hasClouds: true,
    boardFrameBg: "rgba(225, 232, 255, 0.24)",
    boardFrameBorder: "rgba(255, 255, 255, 0.62)",
    boardFrameGlow:
      "0 20px 44px rgba(19, 32, 92, 0.55), 0 0 26px rgba(255, 255, 255, 0.25), inset 0 2px 3px rgba(255,255,255,0.65)",
    boardGridBg: "rgba(33, 52, 130, 0.36)",
    ludoTrackBg:
      "linear-gradient(160deg, #FFFFFF 0%, #EFF2FC 60%, #D9E2FA 100%)",
    ludoTrackBorder: "rgba(130, 150, 215, 0.55)",
    ludoCenterBg: "#24357A",
    snakeTileA: "linear-gradient(160deg, rgba(255,255,255,0.92) 0%, rgba(226,234,255,0.9) 100%)",
    snakeTileB: "linear-gradient(160deg, rgba(84,114,224,0.88) 0%, rgba(52,75,178,0.94) 100%)",
    snakeTileText: "#1E295E",
    tableFeltBg: "radial-gradient(circle at 50% 40%, #4E79EC 0%, #2D49AC 68%, #1E2E7A 100%)",
    tableRimBorder: "rgba(255, 255, 255, 0.72)",
    tableRimShadow: "0 16px 34px rgba(15,28,88,0.55), 0 0 24px rgba(255,255,255,0.3)",
    pillBg: "rgba(26, 42, 114, 0.72)",
    pillBorder: "rgba(255, 255, 255, 0.38)",
    accentHex: "#7DD3FC"
  },
  {
    id: "cyber-cyan",
    name: "Cyber Aurora",
    tagline: "Frosted Neon Sapphire",
    previewSwatch: ["#04182B", "#0891B2", "#22D3EE"],
    arenaBg:
      "radial-gradient(circle at 50% 15%, rgba(0,229,255,0.22) 0%, #061D36 48%, #020C18 100%)",
    orbTop: "rgba(34, 211, 238, 0.25)",
    orbBottom: "rgba(56, 189, 248, 0.2)",
    boardFrameBg: "rgba(6, 26, 48, 0.9)",
    boardFrameBorder: "rgba(34, 211, 238, 0.55)",
    boardFrameGlow:
      "0 18px 44px rgba(0,0,0,0.78), 0 0 30px rgba(6, 182, 212, 0.32), inset 0 1.5px 2px rgba(165,243,252,0.3)",
    boardGridBg: "rgba(4, 17, 34, 0.92)",
    ludoTrackBg:
      "linear-gradient(165deg, rgba(20, 74, 114, 0.88) 0%, rgba(9, 36, 62, 0.96) 100%)",
    ludoTrackBorder: "rgba(103, 232, 249, 0.28)",
    ludoCenterBg: "#05192D",
    snakeTileA: "linear-gradient(160deg, #0E7490 0%, #155E75 58%, #083344 100%)",
    snakeTileB: "linear-gradient(160deg, #0B2947 0%, #07192E 60%, #030E1A 100%)",
    snakeTileText: "#ECFEFF",
    tableFeltBg: "radial-gradient(circle at 50% 40%, #0E7490 0%, #083344 70%, #031521 100%)",
    tableRimBorder: "rgba(34, 211, 238, 0.65)",
    tableRimShadow: "0 14px 34px rgba(0,0,0,0.7), 0 0 26px rgba(34,211,238,0.35)",
    pillBg: "rgba(7, 29, 53, 0.86)",
    pillBorder: "rgba(34, 211, 238, 0.35)",
    accentHex: "#22D3EE"
  },
  {
    id: "emerald-jade",
    name: "Emerald Velvet",
    tagline: "Champagne Mint Glass",
    previewSwatch: ["#042119", "#059669", "#FBBF24"],
    arenaBg:
      "radial-gradient(circle at 50% 20%, rgba(16,185,129,0.24) 0%, #06281F 50%, #03140F 100%)",
    orbTop: "rgba(52, 211, 153, 0.24)",
    orbBottom: "rgba(251, 191, 36, 0.16)",
    boardFrameBg: "rgba(5, 32, 25, 0.92)",
    boardFrameBorder: "rgba(110, 231, 183, 0.48)",
    boardFrameGlow:
      "0 18px 44px rgba(0,0,0,0.75), 0 0 28px rgba(16, 185, 129, 0.26), inset 0 1.5px 2px rgba(209,250,229,0.24)",
    boardGridBg: "rgba(3, 21, 16, 0.94)",
    ludoTrackBg:
      "linear-gradient(165deg, rgba(20, 94, 72, 0.88) 0%, rgba(8, 46, 35, 0.95) 100%)",
    ludoTrackBorder: "rgba(167, 243, 208, 0.22)",
    ludoCenterBg: "#042219",
    snakeTileA: "linear-gradient(160deg, #10B981 0%, #047857 58%, #064E3B 100%)",
    snakeTileB: "linear-gradient(160deg, #0D3D30 0%, #07261D 60%, #03130E 100%)",
    snakeTileText: "#ECFDF5",
    tableFeltBg: "radial-gradient(circle at 50% 42%, #059669 0%, #064E3B 68%, #022C22 100%)",
    tableRimBorder: "rgba(251, 191, 36, 0.65)",
    tableRimShadow: "0 14px 34px rgba(0,0,0,0.7), 0 0 24px rgba(16,185,129,0.32)",
    pillBg: "rgba(6, 38, 29, 0.86)",
    pillBorder: "rgba(110, 231, 183, 0.34)",
    accentHex: "#34D399"
  },
  {
    id: "sunset-rose",
    name: "Sunset Velvet",
    tagline: "Rose-Gold & Plum Glass",
    previewSwatch: ["#29081F", "#BE185D", "#FB923C"],
    arenaBg:
      "radial-gradient(circle at 50% 18%, rgba(244,63,94,0.26) 0%, #2D0B25 48%, #160412 100%)",
    orbTop: "rgba(251, 113, 133, 0.26)",
    orbBottom: "rgba(251, 146, 60, 0.22)",
    boardFrameBg: "rgba(42, 10, 34, 0.92)",
    boardFrameBorder: "rgba(251, 113, 133, 0.52)",
    boardFrameGlow:
      "0 18px 44px rgba(0,0,0,0.75), 0 0 28px rgba(244, 63, 94, 0.28), inset 0 1.5px 2px rgba(255,228,230,0.24)",
    boardGridBg: "rgba(24, 5, 19, 0.94)",
    ludoTrackBg:
      "linear-gradient(165deg, rgba(131, 24, 67, 0.86) 0%, rgba(64, 12, 39, 0.95) 100%)",
    ludoTrackBorder: "rgba(253, 164, 175, 0.24)",
    ludoCenterBg: "#26081D",
    snakeTileA: "linear-gradient(160deg, #E11D48 0%, #9F1239 58%, #6B0B2A 100%)",
    snakeTileB: "linear-gradient(160deg, #4C0D2E 0%, #2F071C 60%, #1B0310 100%)",
    snakeTileText: "#FFF1F2",
    tableFeltBg: "radial-gradient(circle at 50% 42%, #9D174D 0%, #500724 68%, #2A0413 100%)",
    tableRimBorder: "rgba(251, 146, 60, 0.65)",
    tableRimShadow: "0 14px 34px rgba(0,0,0,0.7), 0 0 24px rgba(244,63,94,0.34)",
    pillBg: "rgba(52, 11, 41, 0.86)",
    pillBorder: "rgba(251, 113, 133, 0.35)",
    accentHex: "#FB7185"
  },
  {
    id: "frosted-pearl",
    name: "Frosted Quartz",
    tagline: "Translucent Slate & Ice",
    previewSwatch: ["#1E293B", "#64748B", "#F8FAFC"],
    arenaBg:
      "radial-gradient(circle at 50% 18%, rgba(148,163,184,0.28) 0%, #1E293B 50%, #0F172A 100%)",
    orbTop: "rgba(226, 232, 240, 0.24)",
    orbBottom: "rgba(129, 140, 248, 0.22)",
    boardFrameBg: "rgba(241, 245, 249, 0.16)",
    boardFrameBorder: "rgba(248, 250, 252, 0.55)",
    boardFrameGlow:
      "0 18px 44px rgba(2,6,23,0.68), 0 0 24px rgba(226, 232, 240, 0.2), inset 0 2px 3px rgba(255,255,255,0.48)",
    boardGridBg: "rgba(15, 23, 42, 0.55)",
    ludoTrackBg:
      "linear-gradient(160deg, rgba(248, 250, 252, 0.92) 0%, rgba(226, 232, 240, 0.86) 100%)",
    ludoTrackBorder: "rgba(148, 163, 184, 0.5)",
    ludoCenterBg: "#1E293B",
    snakeTileA: "linear-gradient(160deg, rgba(241,245,249,0.92) 0%, rgba(203,213,225,0.88) 100%)",
    snakeTileB: "linear-gradient(160deg, rgba(71,85,105,0.88) 0%, rgba(30,41,59,0.95) 100%)",
    snakeTileText: "#0F172A",
    tableFeltBg: "radial-gradient(circle at 50% 42%, #475569 0%, #1E293B 68%, #0F172A 100%)",
    tableRimBorder: "rgba(248, 250, 252, 0.65)",
    tableRimShadow: "0 14px 34px rgba(2,6,23,0.65), 0 0 22px rgba(248,250,252,0.22)",
    pillBg: "rgba(30, 41, 59, 0.78)",
    pillBorder: "rgba(226, 232, 240, 0.35)",
    accentHex: "#E2E8F0"
  }
];

export const DEFAULT_GAME_BOARD_THEMES: Record<GameId, BoardThemeId> = {
  ludo: "violet-lounge",
  snakes: "violet-lounge",
  uno: "violet-lounge",
  poker: "emerald-jade",
  wordle: "violet-lounge",
  scribble: "sky-dream",
  crossword: "cyber-cyan",
  crossplay: "cyber-cyan",
  imposter: "violet-lounge",
  spyfall: "cyber-cyan",
  werewolf: "violet-lounge",
  mafia: "sunset-rose",
  connect4: "cyber-cyan",
  tictactoe: "violet-lounge",
  dots: "cyber-cyan",
  rps: "sunset-rose",
  bluff: "violet-lounge",
  teenpatti: "emerald-jade",
  blackjack: "emerald-jade",
  chess: "violet-lounge",
  checkers: "sunset-rose",
  othello: "emerald-jade",
  battleship: "cyber-cyan",
  mancala: "sunset-rose",
  carrom: "frosted-pearl",
  dominoes: "violet-lounge",
  codenames: "cyber-cyan",
  gartic: "sky-dream",
  mindsync: "cyber-cyan",
  coup: "sunset-rose",
  callbreak: "emerald-jade",
  rummy: "emerald-jade",
  categories: "cyber-cyan",
  group4: "violet-lounge",
  "pocket-tanks": "cyber-cyan",
  "tank-ultra": "cyber-cyan",
  divyastra: "violet-lounge"
};

export function getBoardTheme(id?: BoardThemeId): BoardThemeSpec {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0]!;
}
