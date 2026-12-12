import type {
  AuthConfigResponse,
  AuthProviderKind,
  AuthSessionResponse,
  LinkedAuthInfo
} from "@shared/auth";
import type { GameId } from "@shared/engine";
import type { CareerStatsState } from "@shared/stats";
import { applySyncedCoins } from "../hooks/useDashboard";
import { applyMergedCareerStats, loadCareerStats } from "../utils/careerStats";
import type { BoardThemeId } from "../utils/boardThemes";
import {
  profileToSyncSnapshot,
  type AvatarFrameId,
  type CarromStylePref,
  type GuestProfile,
  type TankTerrainPref,
  type ThemeId
} from "../utils/profile";

export async function fetchAuthConfig(): Promise<AuthConfigResponse> {
  try {
    const res = await fetch("/api/auth/config");
    if (!res.ok) throw new Error("config failed");
    return (await res.json()) as AuthConfigResponse;
  } catch {
    return {
      ok: false,
      googleEnabled: false,
      googleClientId: null,
      phoneEnabled: true,
      smsConfigured: false,
      devOtpFallback: false
    };
  }
}

export async function sendPhoneOtp(phone: string): Promise<{
  ok: boolean;
  error?: string;
  mode?: string;
  devPreviewCode?: string;
}> {
  try {
    const res = await fetch("/api/auth/phone/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone })
    });
    return (await res.json()) as {
      ok: boolean;
      error?: string;
      mode?: string;
      devPreviewCode?: string;
    };
  } catch {
    return { ok: false, error: "Network error sending OTP." };
  }
}

export async function verifyPhoneOtp(
  phone: string,
  code: string,
  profile: GuestProfile,
  coins: number
): Promise<AuthSessionResponse> {
  const res = await fetch("/api/auth/phone/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      phone,
      code,
      sessionToken: profile.authSessionToken,
      localProfile: profileToSyncSnapshot(profile),
      localStats: loadCareerStats(),
      localCoins: coins
    })
  });
  return (await res.json()) as AuthSessionResponse;
}

export async function completeGoogleLogin(
  credentials: { idToken?: string; googleHandoffToken?: string },
  profile: GuestProfile,
  coins: number
): Promise<AuthSessionResponse> {
  const res = await fetch("/api/auth/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...credentials,
      sessionToken: profile.authSessionToken,
      localProfile: profileToSyncSnapshot(profile),
      localStats: loadCareerStats(),
      localCoins: coins
    })
  });
  return (await res.json()) as AuthSessionResponse;
}

export async function syncAuthenticatedSnapshot(
  profile: GuestProfile,
  stats: CareerStatsState,
  coins: number
): Promise<{
  ok: boolean;
  mergedStats?: CareerStatsState;
  mergedCoins?: number;
}> {
  if (!profile.authSessionToken || typeof fetch === "undefined") {
    return { ok: false };
  }
  try {
    const res = await fetch("/api/auth/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${profile.authSessionToken}`
      },
      body: JSON.stringify({
        profile: profileToSyncSnapshot(profile),
        stats,
        coins
      })
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as {
      ok: boolean;
      mergedStats?: CareerStatsState;
      mergedCoins?: number;
    };
  } catch {
    return { ok: false };
  }
}

export async function restoreAuthenticatedSession(
  profile: GuestProfile
): Promise<{
  ok: boolean;
  playerId?: string;
  linkedProviders?: LinkedAuthInfo;
  stats?: CareerStatsState;
  coins?: number | null;
} | null> {
  if (!profile.authSessionToken || typeof fetch === "undefined") return null;
  try {
    const res = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${profile.authSessionToken}` }
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as {
      ok: boolean;
      playerId?: string;
      linkedProviders?: LinkedAuthInfo;
      stats?: CareerStatsState;
      coins?: number | null;
    };
  } catch {
    return null;
  }
}

export async function unlinkAccountProvider(
  profile: GuestProfile,
  provider: AuthProviderKind
): Promise<{ ok: boolean; linkedProviders?: LinkedAuthInfo; error?: string }> {
  if (!profile.authSessionToken) {
    return { ok: false, error: "Not signed in." };
  }
  const res = await fetch("/api/auth/unlink", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${profile.authSessionToken}`
    },
    body: JSON.stringify({ provider })
  });
  return (await res.json()) as {
    ok: boolean;
    linkedProviders?: LinkedAuthInfo;
    error?: string;
  };
}

/**
 * Applies verified account payload locally without losing any existing stats, coins, cosmetics,
 * or preferences from either the guest device or cloud account.
 */
export function applyAuthSessionToClient(
  auth: AuthSessionResponse,
  currentProfile: GuestProfile,
  onUpdateProfile: (next: GuestProfile) => void
): GuestProfile {
  const mergedStats = applyMergedCareerStats(auth.mergedStats);
  void mergedStats;
  applySyncedCoins(auth.mergedCoins);

  const mp = auth.mergedProfile;
  const updated: GuestProfile = {
    ...currentProfile,
    playerId: auth.playerId,
    name: mp.name || currentProfile.name,
    avatar: mp.avatar || currentProfile.avatar,
    avatarUrl: mp.avatarUrl || currentProfile.avatarUrl,
    color: mp.color || currentProfile.color,
    theme: (mp.theme as ThemeId) || currentProfile.theme,
    equippedFrame: (mp.equippedFrame as AvatarFrameId) || currentProfile.equippedFrame,
    unlockedCosmetics:
      mp.unlockedCosmetics ?? currentProfile.unlockedCosmetics ?? ["frame:default"],
    preferredCarromStyle:
      (mp.preferredCarromStyle as CarromStylePref) ?? currentProfile.preferredCarromStyle,
    preferredTankTerrain:
      (mp.preferredTankTerrain as TankTerrainPref) ?? currentProfile.preferredTankTerrain,
    boardThemes: {
      ...currentProfile.boardThemes,
      ...(mp.boardThemes ?? {})
    } as Record<GameId, BoardThemeId>,
    authSessionToken: auth.sessionToken,
    linkedProviders: auth.linkedProviders
  };
  onUpdateProfile(updated);
  return updated;
}
