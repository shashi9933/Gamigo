import type { Player } from "@shared/engine";

const AVATAR_POOL = [
  "/assets/avatars/avatar-boy-01.jpg",
  "/assets/avatars/avatar-girl-01.jpg",
  "/assets/avatars/avatar-boy-02.jpg",
  "/assets/avatars/avatar-default.jpg"
];

const playerAvatarCache = new Map<string, string>();

export function setPlayerAvatarInCache(playerId: string, avatarUrl?: string): void {
  if (!playerId || !avatarUrl) return;
  if (
    avatarUrl.startsWith("/assets/") ||
    avatarUrl.startsWith("/api/avatar/") ||
    avatarUrl.startsWith("data:image/")
  ) {
    playerAvatarCache.set(playerId, avatarUrl);
  }
}

export function syncPlayerAvatarCache(
  players?: ReadonlyArray<Pick<Player, "id" | "avatarUrl">>
): void {
  if (!players) return;
  for (const p of players) {
    if (p.avatarUrl) setPlayerAvatarInCache(p.id, p.avatarUrl);
  }
}

export function resolvePlayerAvatarUrl(
  playerId: string,
  viewerId: string,
  viewerAvatarUrl: string,
  players?: ReadonlyArray<Pick<Player, "id" | "avatarUrl">>
): string {
  if (playerId === viewerId && viewerAvatarUrl) {
    return viewerAvatarUrl;
  }
  const explicit = players?.find((p) => p.id === playerId)?.avatarUrl;
  if (explicit) return explicit;

  const cached = playerAvatarCache.get(playerId);
  if (cached) return cached;

  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) >>> 0;
  }
  return AVATAR_POOL[hash % AVATAR_POOL.length]!;
}
