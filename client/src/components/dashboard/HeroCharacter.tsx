import { Dices, Gamepad2, Sparkles } from "lucide-react";

interface HeroCharacterProps {
  celebrating?: boolean;
  boosted?: boolean;
}

/**
 * Interactive ambient glow + floating arcade charms over the hero illustration's
 * right-hand gamer boy & sleeping cat zone. Uses pure GPU CSS transforms for 60fps smoothness.
 */
export function HeroCharacter({
  celebrating = false,
  boosted = false
}: HeroCharacterProps) {
  const activeScale = celebrating || boosted ? "scale-110" : "scale-100";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 w-[46%] overflow-hidden"
    >
      {/* Warm ambient lamp spotlight over the gamer boy & cat */}
      <div
        className={`absolute right-2 top-2 h-36 w-36 rounded-full transition-transform duration-500 ease-out sm:right-6 sm:h-44 sm:w-44 ${activeScale} ${
          celebrating ? "" : "animate-gm-hero-float"
        }`}
      >
        <div className="animate-gm-ambient h-full w-full rounded-full bg-radial from-[#FF9E24]/30 via-[#942EFF]/18 to-transparent" />
      </div>

      {/* Floating Arcade Charm 1: Controller Badge */}
      <div
        className={`animate-gm-hero-float absolute right-4 top-3.5 flex h-8 w-8 items-center justify-center rounded-xl border border-[#FFD43B]/45 bg-[#230D40]/85 text-[#FFD43B] shadow-[0_6px_16px_rgba(0,0,0,0.4)] transition-transform duration-300 sm:right-8 sm:top-4 sm:h-9 sm:w-9 ${
          boosted ? "-translate-y-1 rotate-6 scale-110" : ""
        }`}
      >
        <Gamepad2 className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
      </div>

      {/* Floating Arcade Charm 2: Sparkle Accent */}
      <div
        className={`animate-gm-hero-float-slow absolute right-[36%] top-6 flex h-6 w-6 items-center justify-center rounded-full border border-[#BD83FF]/45 bg-[#34145B]/85 text-[#FF9E24] shadow transition-transform duration-300 sm:top-8 ${
          boosted ? "scale-115 -rotate-12" : ""
        }`}
      >
        <Sparkles className="h-3.5 w-3.5" />
      </div>

      {/* Floating Arcade Charm 3: Dice Badge near lower right */}
      <div
        className={`animate-gm-hero-float-slow absolute bottom-3 right-3 hidden h-7 w-7 items-center justify-center rounded-lg border border-[#19E58B]/40 bg-[#170B2B]/85 text-[#19E58B] shadow transition-transform duration-300 sm:flex ${
          boosted ? "translate-y-[-3px] rotate-[-8deg] scale-110" : ""
        }`}
      >
        <Dices className="h-3.5 w-3.5" />
      </div>
    </div>
  );
}
