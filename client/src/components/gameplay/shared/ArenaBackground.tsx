import type { BoardThemeSpec } from "../../../utils/boardThemes";

interface ArenaBackgroundProps {
  theme: BoardThemeSpec;
}

/**
 * Shared dynamic glassy arena background rendered behind every game board,
 * adapting clouds, ambient neon orbs, and backdrop tint to the selected BoardTheme.
 */
export function ArenaBackground({ theme }: ArenaBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      style={{ background: theme.arenaBg }}
      className="pointer-events-none absolute inset-0 overflow-hidden transition-[background] duration-500"
    >
      {!theme.hasClouds && (
        <img
          src="/assets/backgrounds/uno-lounge-bg.jpg"
          alt=""
          className="h-full w-full object-cover opacity-18 mix-blend-luminosity"
        />
      )}

      {/* Top & Bottom Atmospheric Ambient Orbs */}
      <div
        style={{ background: theme.orbTop }}
        className="absolute -left-20 -top-20 h-72 w-72 rounded-full blur-3xl"
      />
      <div
        style={{ background: theme.orbBottom }}
        className="absolute -bottom-24 -right-20 h-80 w-80 rounded-full blur-3xl"
      />

      {/* Dreamy Frosted Cloud Layer for Sky Dream theme */}
      {theme.hasClouds && (
        <>
          <div className="animate-gm-ambient absolute -left-10 top-14 h-24 w-48 rounded-full bg-white/35 blur-md" />
          <div className="animate-gm-ambient absolute -right-8 top-24 h-28 w-52 rounded-full bg-white/30 blur-md" />
          <div className="absolute -bottom-6 -left-10 h-32 w-60 rounded-full bg-white/40 blur-md" />
          <div className="absolute -bottom-8 -right-8 h-36 w-64 rounded-full bg-white/35 blur-md" />
          <span className="absolute left-7 bottom-24 text-lg text-[#FFD43B] drop-shadow-[0_0_8px_rgba(255,212,59,0.9)]">
            ★
          </span>
          <span className="absolute right-8 top-32 text-base text-[#FFD43B] drop-shadow-[0_0_8px_rgba(255,212,59,0.9)]">
            ★
          </span>
        </>
      )}
    </div>
  );
}
