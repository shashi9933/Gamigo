import { useState } from "react";
import { Check, Coins, Gift, Lock, Sparkles, Trophy } from "lucide-react";
import { SPIN_PRIZES, type DailyMission } from "../../hooks/useDashboard";
import { COSMETIC_FRAMES, type AvatarFrameId, type GuestProfile } from "../../utils/profile";
import { playSound, triggerHaptic } from "../../utils/sound";
import { Modal } from "../common/Modal";

interface RewardsModalProps {
  open: boolean;
  onClose: () => void;
  coins: number;
  canSpinToday: boolean;
  onSpinWheel: () => { index: number; prize: number } | null;
  missions: DailyMission[];
  onClaimMission: (id: string) => void;
  profile: GuestProfile;
  onUpdateProfile: (next: GuestProfile) => void;
  onSpendCoins: (amount: number) => void;
}

const SLICE_COLORS = [
  "#942EFF",
  "#FF9E24",
  "#12C879",
  "#2563EB",
  "#FF304D",
  "#EAB308"
];

export function RewardsModal({
  open,
  onClose,
  coins,
  canSpinToday,
  onSpinWheel,
  missions,
  onClaimMission,
  profile,
  onUpdateProfile,
  onSpendCoins
}: RewardsModalProps) {
  const [tab, setTab] = useState<"spin" | "missions" | "shop">("spin");
  const [wheelDeg, setWheelDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [lastWon, setLastWon] = useState<number | null>(null);

  const unlockedSet = new Set(profile.unlockedCosmetics ?? ["frame:default"]);
  const equippedFrame = profile.equippedFrame ?? "default";

  const handleSpin = () => {
    if (!canSpinToday || spinning) return;
    const outcome = onSpinWheel();
    if (!outcome) return;
    setSpinning(true);
    setLastWon(null);
    triggerHaptic(15);

    const sliceDeg = 360 / SPIN_PRIZES.length;
    const targetOffset = 360 - outcome.index * sliceDeg - sliceDeg / 2;
    setWheelDeg((prev) => prev + 1440 + targetOffset);

    window.setTimeout(() => {
      setSpinning(false);
      setLastWon(outcome.prize);
      playSound("win");
    }, 2200);
  };

  const handleSelectOrBuyFrame = (frameId: AvatarFrameId, cost: number) => {
    const key = `frame:${frameId}`;
    if (unlockedSet.has(key) || cost === 0) {
      onUpdateProfile({
        ...profile,
        equippedFrame: frameId,
        unlockedCosmetics: Array.from(new Set([...unlockedSet, key]))
      });
      triggerHaptic(10);
      return;
    }
    if (coins < cost) return;
    onSpendCoins(cost);
    onUpdateProfile({
      ...profile,
      equippedFrame: frameId,
      unlockedCosmetics: Array.from(new Set([...unlockedSet, key]))
    });
    playSound("win");
  };

  const gradientStops = SPIN_PRIZES.map((_, i) => {
    const start = (i * 100) / SPIN_PRIZES.length;
    const end = ((i + 1) * 100) / SPIN_PRIZES.length;
    return `${SLICE_COLORS[i % SLICE_COLORS.length]} ${start}% ${end}%`;
  }).join(", ");

  return (
    <Modal open={open} onClose={onClose} title="Rewards, Missions & Cosmetics">
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-2xl border border-[#FFD43B]/35 bg-[#230D40] px-3 py-2">
          <span className="text-xs font-bold text-[#D8C9EA]">Balance</span>
          <span className="inline-flex items-center gap-1.5 font-display text-base font-bold text-[#FFD43B]">
            <Coins className="h-4 w-4" />
            {coins.toLocaleString()}
          </span>
        </div>

        {/* Tab Strip */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#170B2B] p-1">
          {[
            { id: "spin", label: "Daily Spin", icon: Gift },
            { id: "missions", label: "Missions", icon: Trophy },
            { id: "shop", label: "Frames", icon: Sparkles }
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as "spin" | "missions" | "shop")}
              className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-extrabold transition ${
                tab === id
                  ? "bg-[#942EFF] text-white"
                  : "text-[#D8C9EA] hover:bg-white/5"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {tab === "spin" && (
          <div className="flex flex-col items-center gap-3 py-1 text-center">
            <div className="relative">
              <div className="absolute left-1/2 -top-2 z-10 h-0 w-0 -translate-x-1/2 border-x-8 border-t-[14px] border-x-transparent border-t-[#FFD43B] drop-shadow" />
              <div
                style={{
                  background: `conic-gradient(${gradientStops})`,
                  transform: `rotate(${wheelDeg}deg)`,
                  transition: "transform 2.2s cubic-bezier(0.15, 0.85, 0.2, 1)"
                }}
                className="relative flex h-44 w-44 items-center justify-center rounded-full border-4 border-[#FFD43B] shadow-[0_0_28px_rgba(148,46,255,0.45)]"
              >
                {SPIN_PRIZES.map((p, idx) => {
                  const angle = idx * (360 / SPIN_PRIZES.length) + 30;
                  return (
                    <span
                      key={p}
                      style={{
                        transform: `rotate(${angle}deg) translateY(-54px)`
                      }}
                      className="absolute font-mono text-[11px] font-black text-white drop-shadow"
                    >
                      +{p}
                    </span>
                  );
                })}
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#FFD43B] bg-[#170B2B] text-lg shadow">
                  🎁
                </span>
              </div>
            </div>

            {lastWon !== null && (
              <p className="rounded-full bg-[#12C879]/20 px-3 py-1 text-xs font-black text-[#19E58B]">
                Won +{lastWon} Gamigo Coins!
              </p>
            )}

            <button
              type="button"
              disabled={!canSpinToday || spinning}
              onClick={handleSpin}
              className="gm-create-btn w-full rounded-2xl py-2.5 text-sm font-extrabold disabled:opacity-45"
            >
              {spinning
                ? "Spinning..."
                : canSpinToday
                  ? "Spin Daily Wheel"
                  : "Come Back Tomorrow"}
            </button>
          </div>
        )}

        {tab === "missions" && (
          <div className="space-y-2">
            {missions.map((m) => {
              const ready = m.progress >= m.target && !m.claimed;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#170B2B]/80 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold text-white">
                      {m.title}
                    </p>
                    <p className="text-[10px] font-bold text-[#FFD43B]">
                      {m.progress}/{m.target} · Reward +{m.reward} Coins
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => {
                      onClaimMission(m.id);
                      playSound("win");
                    }}
                    className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-black ${
                      m.claimed
                        ? "bg-white/10 text-emerald-300"
                        : ready
                          ? "bg-[#12C879] text-[#052918]"
                          : "bg-white/10 text-[#D8C9EA] opacity-50"
                    }`}
                  >
                    {m.claimed ? "Claimed" : ready ? "Claim" : "In Progress"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === "shop" && (
          <div className="grid grid-cols-2 gap-2">
            {COSMETIC_FRAMES.map((frame) => {
              const owned = unlockedSet.has(`frame:${frame.id}`) || frame.cost === 0;
              const equipped = equippedFrame === frame.id;
              return (
                <button
                  key={frame.id}
                  type="button"
                  disabled={!owned && coins < frame.cost}
                  onClick={() => handleSelectOrBuyFrame(frame.id, frame.cost)}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition active:scale-95 disabled:opacity-45 ${
                    equipped
                      ? "border-[#19E58B] bg-[#19E58B]/15"
                      : "border-white/15 bg-[#170B2B]/85"
                  }`}
                >
                  <div className={`rounded-full p-0.5 ${frame.ringClass}`}>
                    <img
                      src={profile.avatarUrl}
                      alt={frame.label}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  </div>
                  <span className="text-xs font-extrabold text-white">
                    {frame.badge} {frame.label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-black text-[#FFD43B]">
                    {equipped ? (
                      <>
                        <Check className="h-3 w-3 text-[#19E58B]" /> Equipped
                      </>
                    ) : owned ? (
                      "Equip"
                    ) : (
                      <>
                        <Lock className="h-3 w-3" /> {frame.cost} Coins
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
