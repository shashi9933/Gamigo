import type { GameId } from "@shared/engine";
import type { LinkedAuthInfo, SyncableProfileSnapshot } from "@shared/auth";
import { cryptoRandomId } from "@shared/random";
import { DEFAULT_GAME_BOARD_THEMES, type BoardThemeId } from "./boardThemes";
import type { CarromColorThemeId } from "./carromPalettes";

export type ThemeId = "obsidian" | "emerald" | "paper" | "high-contrast";
export type AvatarFrameId = "default" | "gold" | "neon" | "emerald";

export const COSMETIC_FRAMES: {
  id: AvatarFrameId;
  label: string;
  cost: number;
  ringClass: string;
  badge: string;
}[] = [
  {
    id: "default",
    label: "Classic Violet",
    cost: 0,
    ringClass: "bg-[#BD83FF]/45",
    badge: "✨"
  },
  {
    id: "gold",
    label: "Gold Crown",
    cost: 400,
    ringClass: "bg-gradient-to-tr from-[#FFE873] via-[#FFD43B] to-[#FF9E24] ring-2 ring-[#FFD43B]/60",
    badge: "👑"
  },
  {
    id: "neon",
    label: "Cyber Neon",
    cost: 650,
    ringClass: "bg-gradient-to-tr from-[#38BDF8] via-[#A855F7] to-[#EC4899] ring-2 ring-[#38BDF8]/60",
    badge: "⚡"
  },
  {
    id: "emerald",
    label: "Emerald VIP",
    cost: 900,
    ringClass: "bg-gradient-to-tr from-[#19E58B] via-[#10B981] to-[#FFD43B] ring-2 ring-[#19E58B]/60",
    badge: "💎"
  }
];

export type CarromStylePref = CarromColorThemeId;

export type TankTerrainPref =
  | "classic_hills"
  | "desert_dunes"
  | "lunar_craters"
  | "ice_world"
  | "lava_land";

export const SKIN_COLOR_OPTIONS: { hex: string; label: string }[] = [
  { hex: "#6366f1", label: "Indigo" },
  { hex: "#ec4899", label: "Neon Pink" },
  { hex: "#10b981", label: "Emerald" },
  { hex: "#f59e0b", label: "Solar Gold" },
  { hex: "#38bdf8", label: "Plasma Cyan" },
  { hex: "#ef4444", label: "Crimson" },
  { hex: "#a855f7", label: "Royal Violet" },
  { hex: "#14b8a6", label: "Teal Wave" }
];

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
  equippedFrame?: AvatarFrameId;
  unlockedCosmetics?: string[];
  preferredCarromStyle?: CarromStylePref;
  preferredTankTerrain?: TankTerrainPref;
  authSessionToken?: string;
  linkedProviders?: LinkedAuthInfo;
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

export const COLOR_CHOICES = SKIN_COLOR_OPTIONS.map((c) => c.hex);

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
          hapticsEnabled: parsed.hapticsEnabled ?? true,
          equippedFrame: parsed.equippedFrame ?? "default",
          unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics)
            ? parsed.unlockedCosmetics
            : ["frame:default"],
          preferredCarromStyle:
            parsed.preferredCarromStyle ??
            ((typeof localStorage !== "undefined"
              ? (localStorage.getItem("gamito.carromBoardColor") as CarromStylePref | null)
              : null) ?? "royal-neon"),
          preferredTankTerrain: parsed.preferredTankTerrain ?? "classic_hills",
          ...(parsed.authSessionToken ? { authSessionToken: parsed.authSessionToken } : {}),
          ...(parsed.linkedProviders ? { linkedProviders: parsed.linkedProviders } : {})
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
    hapticsEnabled: true,
    equippedFrame: "default",
    unlockedCosmetics: ["frame:default"],
    preferredCarromStyle: "royal-neon",
    preferredTankTerrain: "classic_hills"
  };
  saveProfile(fresh);
  applyTheme(fresh.theme);
  return fresh;
}

export function saveProfile(profile: GuestProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    if (profile.preferredCarromStyle) {
      localStorage.setItem("gamito.carromBoardColor", profile.preferredCarromStyle);
    }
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

export function profileToSyncSnapshot(profile: GuestProfile): SyncableProfileSnapshot {
  return {
    playerId: profile.playerId,
    name: profile.name,
    avatar: profile.avatar,
    avatarUrl: profile.avatarUrl.slice(0, 35_000),
    color: profile.color,
    theme: profile.theme,
    equippedFrame: profile.equippedFrame ?? "default",
    unlockedCosmetics: profile.unlockedCosmetics ?? ["frame:default"],
    preferredCarromStyle: profile.preferredCarromStyle ?? "royal-neon",
    preferredTankTerrain: profile.preferredTankTerrain ?? "classic_hills",
    boardThemes: profile.boardThemes
  };
}

/**
 * Converts a local `data:image/` avatar into a compact, edge-cached `/api/avatar/db/...` URL
 * so multiplayer rooms and presence heartbeats never transmit 35 KB base64 strings.
 */
export async function uploadAvatarUrlIfNeeded(avatarUrl: string): Promise<string> {
  if (!avatarUrl || !avatarUrl.startsWith("data:image/")) return avatarUrl;
  try {
    const res = await fetch("/api/avatar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataUrl: avatarUrl })
    });
    if (!res.ok) return avatarUrl;
    const data = (await res.json()) as { ok?: boolean; url?: string };
    if (data.ok && typeof data.url === "string" && data.url.startsWith("/api/avatar/")) {
      return data.url;
    }
  } catch {
    // Offline fallback retains local data URL cleanly
  }
  return avatarUrl;
}
