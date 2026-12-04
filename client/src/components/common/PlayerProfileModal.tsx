import { useEffect, useState } from "react";
import { Flame, Gamepad2, Star, Trophy } from "lucide-react";
import type { GameId } from "@shared/engine";
import { getCareerRankTier } from "@shared/stats";
import { Modal } from "./Modal";

export interface ProfilePreviewTarget {
  playerId: string;
  name: string;
  avatar?: string;
  avatarUrl: string;
  friendCode?: string;
  isBot?: boolean;
  sessionScore?: number;
  sessionWins?: number;
  sessionStreak?: number;
}

interface RemoteProfileData {
  playerId: string;
  friendCode: string;
  name: string;
  avatar: string;
  avatarUrl: string;
  status: string;
  currentGame?: GameId;
  totalWins: number;
  totalGames: number;
  totalPoints: number;
  bestStreak: number;
  coins: number;
  topGame?: GameId;
}

interface PlayerProfileModalProps {
  target: ProfilePreviewTarget | null;
  onClose: () => void;
  actionButton?: React.ReactNode;
}

export function PlayerProfileModal({
  target,
  onClose,
  actionButton
}: PlayerProfileModalProps) {
  const [remote, setRemote] = useState<RemoteProfileData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!target || target.isBot) {
      setRemote(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setRemote(null);
    fetch(`/api/social/player-profile?playerId=${encodeURIComponent(target.playerId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        const data = raw as { profile?: RemoteProfileData | null } | null;
        if (!cancelled) {
          setRemote(data?.profile ?? null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!target) return null;

  const defaultAvatar = "/assets/avatars/avatar-default.jpg";
  const displayName = remote?.name || target.name;
  const displayAvatarUrl =
    remote?.avatarUrl && remote.avatarUrl !== defaultAvatar
      ? remote.avatarUrl
      : target.avatarUrl && target.avatarUrl !== defaultAvatar
        ? target.avatarUrl
        : remote?.avatarUrl || target.avatarUrl || defaultAvatar;
  const friendCode =
    remote?.friendCode ||
    target.friendCode ||
    `GAMIGO-${target.playerId.replace(/^p_/, "").slice(0, 5).toUpperCase()}`;

  const totalWins = Math.max(remote?.totalWins ?? 0, target.sessionWins ?? 0);
  const totalPoints = Math.max(remote?.totalPoints ?? 0, target.sessionScore ?? 0);
  const bestStreak = Math.max(remote?.bestStreak ?? 0, target.sessionStreak ?? 0);
  const totalGames = remote?.totalGames ?? 0;
  const rank = getCareerRankTier(totalWins * 60 + Math.max(0, totalGames - totalWins) * 20);

  return (
    <Modal open={Boolean(target)} onClose={onClose} title="Player Profile">
      <div className="space-y-3.5 text-center">
        <div className="flex flex-col items-center">
          <div className="relative">
            <img
              src={displayAvatarUrl}
              alt={displayName}
              className="h-24 w-24 rounded-full object-cover ring-4 ring-[#FFD43B] shadow-[0_0_24px_rgba(255,212,59,0.4)]"
            />
            {target.avatar && (
              <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#170B2B] bg-[#34145B] text-base shadow">
                {target.avatar}
              </span>
            )}
          </div>

          <h3 className="mt-3 font-display text-xl font-bold text-white">
            {displayName}
          </h3>

          {!target.isBot ? (
            <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
              <span className="rounded-full bg-[#34145B] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#FFD43B]">
                {friendCode}
              </span>
              <span className="rounded-full bg-[#942EFF]/35 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                {rank.badge} Lv.{rank.level} · {rank.title}
              </span>
            </div>
          ) : (
            <span className="mt-1 rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300">
              AI Bot Opponent
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#170B2B] p-3">
          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#D8C9EA]">
              <Trophy className="h-3 w-3 text-[#FFD43B]" />
              <span>Wins</span>
            </div>
            <p className="mt-0.5 font-mono text-base font-black text-[#19E58B]">
              {loading ? "…" : totalWins}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#D8C9EA]">
              <Star className="h-3 w-3 fill-[#FFD43B] text-[#FFD43B]" />
              <span>Points</span>
            </div>
            <p className="mt-0.5 font-mono text-base font-black text-[#FFD43B]">
              {loading ? "…" : totalPoints.toLocaleString()}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#D8C9EA]">
              <Flame className="h-3 w-3 fill-[#FF9E24] text-[#FF9E24]" />
              <span>Best Streak</span>
            </div>
            <p className="mt-0.5 font-mono text-base font-black text-[#FF9E24]">
              {loading ? "…" : bestStreak}
            </p>
          </div>
        </div>

        {remote?.topGame && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#D8C9EA]">
            <Gamepad2 className="h-3.5 w-3.5 text-[#BD83FF]" />
            <span>Favorite: {remote.topGame.toUpperCase()}</span>
            {totalGames > 0 && <span>· {totalGames} Matches</span>}
          </div>
        )}

        {actionButton && <div className="pt-1">{actionButton}</div>}
      </div>
    </Modal>
  );
}
