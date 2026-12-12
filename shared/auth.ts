import type { GameId } from "./engine";
import type { CareerStatsState } from "./stats";

export type AuthProviderKind = "phone" | "google";

export interface LinkedAuthInfo {
  phone?: string;
  googleEmail?: string;
  googleSub?: string;
}

export interface AuthConfigResponse {
  ok: boolean;
  googleEnabled: boolean;
  googleClientId: string | null;
  phoneEnabled: boolean;
  smsConfigured: boolean;
  devOtpFallback: boolean;
}

export interface SyncableProfileSnapshot {
  playerId: string;
  name: string;
  avatar: string;
  avatarUrl: string;
  color: string;
  theme: string;
  equippedFrame?: string;
  unlockedCosmetics?: string[];
  preferredCarromStyle?: string;
  preferredTankTerrain?: string;
  preferredSkinColor?: string;
  boardThemes?: Partial<Record<GameId, string>>;
}

export interface AuthSessionResponse {
  ok: boolean;
  error?: string;
  playerId: string;
  sessionToken: string;
  linkedProviders: LinkedAuthInfo;
  mergedProfile: SyncableProfileSnapshot;
  mergedStats: CareerStatsState;
  mergedCoins: number;
  migratedFromPlayerId?: string | null;
}
