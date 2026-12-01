interface HeroCharacterProps {
  celebrating?: boolean;
}

/**
 * Interactive ambient glow + subtle floating frame over the hero illustration's
 * right-hand gamer boy & sleeping cat zone.
 */
export function HeroCharacter({ celebrating = false }: HeroCharacterProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute right-2 top-3 h-40 w-40 rounded-full transition-transform duration-300 ${
        celebrating ? "scale-110" : "animate-gm-hero-float"
      }`}
    >
      <div className="animate-gm-ambient h-full w-full rounded-full bg-radial from-[#FF9E24]/20 via-[#942EFF]/15 to-transparent blur-2xl" />
    </div>
  );
}
