import type { GuestProfile } from "../utils/profile";

/**
 * Syncs guest profile & coin progress to Cloudflare D1 via /api/profile when online.
 * Silently no-ops offline or when D1 isn't bound so local-first guest play never blocks.
 */
export async function syncProfileToCloud(
  profile: GuestProfile,
  coins: number
): Promise<void> {
  if (typeof fetch === "undefined") return;
  try {
    await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        playerId: profile.playerId,
        name: profile.name,
        avatar: profile.avatar,
        avatarUrl: profile.avatarUrl.startsWith("data:")
          ? "/assets/avatars/avatar-default.jpg"
          : profile.avatarUrl,
        color: profile.color,
        theme: profile.theme,
        coins,
        equippedFrame: profile.equippedFrame ?? "default",
        unlockedCosmetics: profile.unlockedCosmetics ?? ["frame:default"]
      })
    });
  } catch {
    // Offline / non-worker environment fallback
  }
}

export async function registerWebPushEndpoint(
  playerId: string,
  subscription: PushSubscriptionJSON
): Promise<boolean> {
  if (!subscription.endpoint || !subscription.keys) return false;
  try {
    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        playerId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh ?? "",
        auth: subscription.keys.auth ?? ""
      })
    });
    return res.ok;
  } catch {
    return false;
  }
}
