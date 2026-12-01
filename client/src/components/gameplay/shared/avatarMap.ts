const AVATAR_POOL = [
  "/assets/avatars/avatar-boy-01.jpg",
  "/assets/avatars/avatar-girl-01.jpg",
  "/assets/avatars/avatar-boy-02.jpg",
  "/assets/avatars/avatar-default.jpg"
];

export function resolvePlayerAvatarUrl(
  playerId: string,
  viewerId: string,
  viewerAvatarUrl: string
): string {
  if (playerId === viewerId && viewerAvatarUrl) {
    return viewerAvatarUrl;
  }
  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash * 31 + playerId.charCodeAt(i)) >>> 0;
  }
  return AVATAR_POOL[hash % AVATAR_POOL.length]!;
}
