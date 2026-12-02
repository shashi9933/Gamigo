import type { BoardThemeSpec } from "../../../utils/boardThemes";

interface ArenaBackgroundProps {
  theme: BoardThemeSpec;
}

/**
 * Shared dynamic glassy arena background rendered behind every game board.
 * Uses pure radial gradients instead of expensive CSS blur/mix-blend filters
 * so mobile GPUs sustain smooth 60fps animations.
 */
export function ArenaBackground({ theme }: ArenaBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      style={{ background: theme.arenaBg, contain: "strict" }}
      className="pointer-events-none absolute inset-0 overflow-hidden transition-[background] duration-500"
    >
      {!theme.hasClouds && (
        <img
          src="/assets/backgrounds/uno-lounge-bg.jpg"
          alt=""
          className="h-full w-full object-cover opacity-15"
        />
      )}

      {/* Zero-blur radial glow orbs (compositor-friendly on mobile) */}
      <div
        style={{
          background: `radial-gradient(circle, ${theme.orbTop} 0%, transparent 70%)`
        }}
        className="absolute -left-24 -top-24 h-80 w-80 rounded-full"
      />
      <div
        style={{
          background: `radial-gradient(circle, ${theme.orbBottom} 0%, transparent 70%)`
        }}
        className="absolute -bottom-28 -right-24 h-88 w-88 rounded-full"
      />

      {/* Dreamy Sky Dream gradient clouds (no blur filters) */}
      {theme.hasClouds && (
        <>
          <div
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 72%)"
            }}
            className="animate-gm-ambient absolute -left-10 top-12 h-28 w-56 rounded-full"
          />
          <div
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 72%)"
            }}
            className="animate-gm-ambient absolute -right-10 top-22 h-32 w-60 rounded-full"
          />
          <div
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(255,255,255,0.36) 0%, rgba(255,255,255,0) 72%)"
            }}
            className="absolute -bottom-8 -left-12 h-36 w-64 rounded-full"
          />
          <div
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0) 72%)"
            }}
            className="absolute -bottom-10 -right-10 h-40 w-68 rounded-full"
          />
          <span className="absolute bottom-24 left-7 text-lg text-[#FFD43B]">
            ★
          </span>
          <span className="absolute right-8 top-32 text-base text-[#FFD43B]">
            ★
          </span>
        </>
      )}
    </div>
  );
}
