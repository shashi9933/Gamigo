import { useState } from "react";
import { ArrowRight, Gamepad2, Palette, Plus, Sparkles } from "lucide-react";
import { cryptoRandomId } from "@shared/random";
import {
  AVATAR_CHOICES,
  COLOR_CHOICES,
  THEME_OPTIONS,
  type GuestProfile,
  type ThemeId
} from "../utils/profile";

interface HomeProps {
  profile: GuestProfile;
  onUpdateProfile: (next: GuestProfile) => void;
  onJoinRoom: (roomCode: string) => void;
}

export function Home({ profile, onUpdateProfile, onJoinRoom }: HomeProps) {
  const [joinCode, setJoinCode] = useState("");
  const [showTheme, setShowTheme] = useState(false);

  const handleCreate = () => {
    const code = cryptoRandomId(6);
    onJoinRoom(code);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length < 3) return;
    onJoinRoom(clean.slice(0, 8));
  };

  return (
    <div className="app-shell felt-surface flex flex-col justify-between overflow-y-auto px-4 py-5">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)] shadow-lg">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">GAMITO</h1>
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              UNO · Poker · Wordle
            </p>
          </div>
        </div>

        <div className="relative">
          <button
            onClick={() => setShowTheme((s) => !s)}
            className="glass-panel flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Theme</span>
          </button>
          {showTheme && (
            <div className="glass-panel absolute right-0 top-11 z-40 w-44 rounded-2xl p-1.5 shadow-2xl">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onUpdateProfile({ ...profile, theme: t.id as ThemeId });
                    setShowTheme(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold ${
                    profile.theme === t.id
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "hover:bg-white/10"
                  }`}
                >
                  <span>{t.badge}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <main className="mx-auto my-4 w-full max-w-md space-y-4">
        {/* Guest Profile Card */}
        <section className="glass-panel rounded-3xl p-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl shadow-inner"
              style={{ backgroundColor: `${profile.color}33`, border: `2px solid ${profile.color}` }}
            >
              {profile.avatar}
            </div>
            <div className="flex-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Your Nickname
              </label>
              <input
                value={profile.name}
                maxLength={20}
                onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                placeholder="Enter nickname"
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-sm font-semibold outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
            {AVATAR_CHOICES.map((av) => (
              <button
                key={av}
                onClick={() => onUpdateProfile({ ...profile, avatar: av })}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg transition ${
                  profile.avatar === av
                    ? "bg-[var(--accent)]/30 ring-2 ring-[var(--accent)]"
                    : "bg-white/5 hover:bg-white/10"
                }`}
              >
                {av}
              </button>
            ))}
          </div>

          <div className="mt-2 flex items-center gap-2">
            {COLOR_CHOICES.map((c) => (
              <button
                key={c}
                onClick={() => onUpdateProfile({ ...profile, color: c })}
                className={`h-6 w-6 rounded-full transition ${
                  profile.color === c ? "scale-110 ring-2 ring-white" : "opacity-70"
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>
        </section>

        {/* Create / Join Actions */}
        <section className="glass-panel space-y-3 rounded-3xl p-4 shadow-xl">
          <button
            onClick={handleCreate}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--accent-fg)] shadow-lg transition active:scale-[0.98]"
          >
            <Plus className="h-5 w-5" />
            Create Party Room
          </button>

          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
            <span>OR JOIN WITH CODE</span>
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
          </div>

          <form onSubmit={handleJoin} className="flex gap-2">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={8}
              placeholder="6-CHAR CODE"
              className="flex-1 rounded-2xl border border-[var(--border-subtle)] bg-black/25 px-4 py-3 text-center font-mono text-base font-black tracking-[0.2em] uppercase outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={joinCode.trim().length < 3}
              className="flex items-center justify-center rounded-2xl bg-[var(--bg-elevated)] px-5 font-bold disabled:opacity-40 active:scale-95"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-md items-center justify-center gap-1.5 text-center text-[11px] text-[var(--text-muted)]">
        <Sparkles className="h-3.5 w-3.5 text-[var(--accent-strong)]" />
        <span>Instant rooms · Zero sign-ups · Switch games anytime</span>
      </footer>
    </div>
  );
}
