import { ArrowRight } from "lucide-react";

export interface GameCardConfig {
  id: "uno" | "poker" | "wordle" | "ludo" | "snakes" | "scribble";
  title: string;
  subtitle: string;
  image: string;
  theme:
    | "gm-uno-card"
    | "gm-poker-card"
    | "gm-wordle-card"
    | "gm-ludo-card"
    | "gm-snakes-card"
    | "gm-scribble-card";
  buttonStyle: string;
}

interface GameCardProps extends GameCardConfig {
  onPlay: (id: GameCardConfig["id"]) => void;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
}

export function GameCard({
  id,
  title,
  subtitle,
  image,
  theme,
  buttonStyle,
  onPlay,
  disabled = false,
  loading = false,
  fullWidth = false
}: GameCardProps) {
  return (
    <article
      onClick={() => !disabled && !loading && onPlay(id)}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled && !loading) {
          e.preventDefault();
          onPlay(id);
        }
      }}
      className={`group relative flex shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-[24px] p-2.5 transition-transform duration-150 hover:-translate-y-1 active:scale-[0.97] ${theme} ${
        fullWidth ? "w-full" : "gm-game-card-width"
      } ${disabled ? "pointer-events-none opacity-50" : ""}`}
    >
      {/* Top 3D Illustration */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[18px] bg-black/15">
        <img
          src={image}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      {/* Bottom Title, Subtitle & CTA */}
      <div className="mt-2.5 flex flex-col items-center text-center">
        <h3 className="font-display text-lg font-bold leading-tight text-white">
          {title}
        </h3>
        <p className="mt-0.5 text-[11px] font-semibold text-white/85">
          {subtitle}
        </p>

        <button
          type="button"
          disabled={disabled || loading}
          onClick={(e) => {
            e.stopPropagation();
            onPlay(id);
          }}
          className={`mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-[18px] py-2 text-xs font-extrabold shadow-md transition active:scale-95 ${buttonStyle}`}
        >
          <span>{loading ? "Opening..." : "Play Now"}</span>
          <ArrowRight className="h-3.5 w-3.5 stroke-[2.5]" />
        </button>
      </div>
    </article>
  );
}
