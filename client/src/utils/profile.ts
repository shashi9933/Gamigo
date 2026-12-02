import type { GameId } from "@shared/engine";
import { cryptoRandomId } from "@shared/random";
import { DEFAULT_GAME_BOARD_THEMES, type BoardThemeId } from "./boardThemes";

export type ThemeId = "obsidian" | "emerald" | "paper" | "high-contrast";

export interface GuestProfile {
  playerId: string;
  name: string;
  avatar: string;
  avatarUrl: string;
  color: string;
  theme: ThemeId;
  boardThemes: Record<GameId, BoardThemeId>;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export const AVATAR_CHOICES = [
  "😎", "🦊", "🐼", "🦁", "🐸", "🐙", "🦉", "🐲", "🦄", "⚡", "🔥", "🃏",
  "👑", "🚀", "🥷", "👾", "🧙", "🤖"
];

export const PORTRAIT_AVATARS = [
  { id: "default", label: "Gamer", url: "/assets/avatars/avatar-default.jpg" },
  { id: "boy1", label: "Shades", url: "/assets/avatars/avatar-boy-01.jpg" },
  { id: "girl1", label: "Priya", url: "/assets/avatars/avatar-girl-01.jpg" },
  { id: "boy2", label: "Specs", url: "/assets/avatars/avatar-boy-02.jpg" },
  { id: "fox", label: "Fox", url: "/assets/avatars/avatar-fox.svg" },
  { id: "panda", label: "Panda", url: "/assets/avatars/avatar-panda.svg" },
  { id: "cat", label: "Cat", url: "/assets/avatars/avatar-cat.svg" },
  { id: "ninja", label: "Ninja", url: "/assets/avatars/avatar-ninja.svg" },
  { id: "astro", label: "Astro", url: "/assets/avatars/avatar-astronaut.svg" },
  { id: "wizard", label: "Wizard", url: "/assets/avatars/avatar-wizard.svg" },
  { id: "robot", label: "Robot", url: "/assets/avatars/avatar-robot.svg" },
  { id: "queen", label: "Queen", url: "/assets/avatars/avatar-queen.svg" },
  { id: "cap", label: "Cap", url: "/assets/avatars/avatar-cap.svg" },
  { id: "alien", label: "Alien", url: "/assets/avatars/avatar-alien.svg" }
];

export const COLOR_CHOICES = [
  "#6366f1", "#ec4899", "#10b981", "#f59e0b", "#3b82f6", "#ef4444", "#8b5cf6", "#14b8a6"
];

export const THEME_OPTIONS: { id: ThemeId; label: string; badge: string }[] = [
  { id: "obsidian", label: "Obsidian Glass", badge: "🌙" },
  { id: "emerald", label: "Emerald Lounge", badge: "♣️" },
  { id: "paper", label: "Clean Paper", badge: "☀️" },
  { id: "high-contrast", label: "Colorblind Pro", badge: "👁️" }
];

/**
 * Generates an SVG data-URI avatar from any emoji + gradient colors so custom
 * avatars work seamlessly in every <img> tag across the app.
 */
export function buildCustomEmojiAvatarUrl(
  emoji: string,
  fromColor: string,
  toColor: string
): string {
  const safeEmoji = emoji.slice(0, 4) || "😎";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${fromColor}"/><stop offset="100%" stop-color="${toColor}"/></linearGradient></defs><rect width="160" height="160" fill="url(#g)"/><circle cx="80" cy="80" r="62" fill="rgba(255,255,255,0.14)"/><text x="80" y="102" text-anchor="middle" font-size="76" font-family="Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif">${safeEmoji}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const STORAGE_KEY = "gamito_guest_profile_v1";

export function loadProfile(): GuestProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestProfile>;
      if (parsed.playerId && parsed.name) {
        const profile: GuestProfile = {
          playerId: parsed.playerId,
          name: parsed.name,
          avatar: parsed.avatar ?? "😎",
          avatarUrl: parsed.avatarUrl ?? "/assets/avatars/avatar-default.jpg",
          color: parsed.color ?? "#6366f1",
          theme: parsed.theme ?? "obsidian",
          boardThemes: {
            ...DEFAULT_GAME_BOARD_THEMES,
            ...(parsed.boardThemes ?? {})
          },
          soundEnabled: parsed.soundEnabled ?? true,
          hapticsEnabled: parsed.hapticsEnabled ?? true
        };
        applyTheme(profile.theme);
        return profile;
      }
    }
  } catch {
    // Ignore storage failures
  }

  const fresh: GuestProfile = {
    playerId: `p_${cryptoRandomId(10)}`,
    name: `Player_${cryptoRandomId(3)}`,
    avatar: AVATAR_CHOICES[Math.floor(Math.random() * AVATAR_CHOICES.length)]!,
    avatarUrl: "/assets/avatars/avatar-default.jpg",
    color: COLOR_CHOICES[Math.floor(Math.random() * COLOR_CHOICES.length)]!,
    theme: "obsidian",
    boardThemes: { ...DEFAULT_GAME_BOARD_THEMES },
    soundEnabled: true,
    hapticsEnabled: true
  };
  saveProfile(fresh);
  applyTheme(fresh.theme);
  return fresh;
}

export function saveProfile(profile: GuestProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
  applyTheme(profile.theme);
}

export function applyTheme(theme: ThemeId): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", theme);
  }
}
