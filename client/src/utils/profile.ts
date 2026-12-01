import { cryptoRandomId } from "@shared/random";

export type ThemeId = "obsidian" | "emerald" | "paper" | "high-contrast";

export interface GuestProfile {
  playerId: string;
  name: string;
  avatar: string;
  color: string;
  theme: ThemeId;
  soundEnabled: boolean;
}

export const AVATAR_CHOICES = [
  "😎", "🦊", "🐼", "🦁", "🐸", "🐙", "🦉", "🐲", "🦄", "⚡", "🔥", "🃏"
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
          color: parsed.color ?? "#6366f1",
          theme: parsed.theme ?? "obsidian",
          soundEnabled: parsed.soundEnabled ?? true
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
    color: COLOR_CHOICES[Math.floor(Math.random() * COLOR_CHOICES.length)]!,
    theme: "obsidian",
    soundEnabled: true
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
