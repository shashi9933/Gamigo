import { ArrowRight } from "lucide-react";

export interface GameCardConfig {
  id:
    | "uno"
    | "poker"
    | "wordle"
    | "ludo"
    | "snakes"
    | "scribble"
    | "crossword"
    | "crossplay"
    | "imposter"
    | "spyfall"
    | "werewolf"
    | "mafia";
  title: string;
  subtitle: string;
  image: string;
  theme:
    | "gm-uno-card"
    | "gm-poker-card"
    | "gm-wordle-card"
    | "gm-ludo-card"
    | "gm-snakes-card"
    | "gm-scribble-card"
    | "gm-crossword-card"
    | "gm-crossplay-card"
    | "gm-imposter-card"
    | "gm-spyfall-card"
    | "gm-werewolf-card"
    | "gm-mafia-card";
  buttonStyle: string;
}

interface GameCardProps extends GameCardConfig {
  onPlay: (id: GameCardConfig["id"]) => void;
  onPreview?: (id: GameCardConfig["id"]) => void;
  wins?: number;
  badge?: string;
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
  onPreview,
  wins = 0,
  badge,
  disabled = false,
  loading = false,
  fullWidth = false
}: GameCardProps) {
  const handleCardActivate = () => {
    if (disabled || loading) return;
    if (onPreview) onPreview(id);
    else onPlay(id);
  };

  return (
    <article
      onClick={handleCardActivate}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled && !loading) {
          e.preventDefault();
          handleCardActivate();
        }
      }}
      className={`group relative flex shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-[20px] p-2 transition-transform duration-150 hover:-translate-y-1 active:scale-[0.97] ${theme} ${
        fullWidth ? "w-full" : "gm-game-card-width"
      } ${disabled ? "pointer-events-none opacity-50" : ""}`}
    >
      {/* Top 3D Illustration */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-black/15">
        <img
          src={image}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {badge && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-[#FFD43B] px-2 py-0.5 text-[9px] font-black tracking-wide text-[#170B2B] shadow">
            {badge}
          </span>
        )}
        {wins > 0 && (
          <span className="absolute right-1.5 top-1.5 rounded-full bg-[#170B2B]/85 px-1.5 py-0.5 text-[10px] font-black text-[#FFD43B] ring-1 ring-[#FFD43B]/45">
            {wins}W
          </span>
        )}
      </div>

      {/* Bottom Title, Subtitle & CTA */}
      <div className="mt-2 flex flex-col items-center text-center">
        <h3 className="w-full truncate font-display text-[15px] font-bold leading-tight text-white">
          {title}
        </h3>
        <p className="mt-0.5 w-full truncate text-[10.5px] font-semibold text-white/85">
          {subtitle}
        </p>

        <button
          type="button"
          disabled={disabled || loading}
          onClick={(e) => {
            e.stopPropagation();
            onPlay(id);
          }}
          className={`mt-2 inline-flex w-full items-center justify-center gap-1 rounded-[14px] py-1.5 text-[11px] font-extrabold shadow-md transition active:scale-95 ${buttonStyle}`}
        >
          <span>{loading ? "Opening..." : "Play Now"}</span>
          <ArrowRight className="h-3 w-3 stroke-[2.5]" />
        </button>
      </div>
    </article>
  );
}
