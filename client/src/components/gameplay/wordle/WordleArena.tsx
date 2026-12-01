import type { ReactNode } from "react";

interface WordleArenaProps {
  children: ReactNode;
}

const PARTICLES = [
  { left: "10%", top: "18%", size: 6, delay: "0s" },
  { left: "84%", top: "15%", size: 8, delay: "0.8s" },
  { left: "22%", top: "55%", size: 5, delay: "1.4s" },
  { left: "78%", top: "48%", size: 7, delay: "0.4s" },
  { left: "50%", top: "10%", size: 6, delay: "1.9s" }
];

export function WordleArena({ children }: WordleArenaProps) {
  return (
    <div className="relative flex flex-1 flex-col justify-between overflow-hidden bg-[#170B2B]">
      {/* Cozy Lounge Atmospheric Layer */}
      <img
        src="/assets/backgrounds/uno-lounge-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 -hue-rotate-15 saturate-150"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#170B2B]/85 via-[#250D4A]/60 to-[#140726]/96"
      />

      {/* Floating Magical Light Particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              animationDelay: p.delay
            }}
            className="animate-gm-hero-float absolute rounded-full bg-[#FFD43B] opacity-65 shadow-[0_0_12px_#FFD43B]"
          />
        ))}
      </div>

      {children}
    </div>
  );
}
