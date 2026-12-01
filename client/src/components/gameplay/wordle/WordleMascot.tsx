export type MascotMood =
  | "idle"
  | "happy"
  | "thinking"
  | "excited"
  | "celebrating"
  | "encouraging";

interface WordleMascotProps {
  mood: MascotMood;
  tileLetter?: string;
}

export function WordleMascot({ mood, tileLetter = "W" }: WordleMascotProps) {
  const mouthPath =
    mood === "celebrating" || mood === "happy" || mood === "excited"
      ? "M44 58 Q50 65 56 58"
      : mood === "thinking"
        ? "M46 60 Q50 58 54 60"
        : "M45 59 Q50 62 55 59";

  return (
    <div className="animate-wordle-mascot relative flex flex-col items-center select-none">
      <svg
        viewBox="0 0 110 115"
        className="h-24 w-24 drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)] sm:h-28 sm:w-28"
      >
        <defs>
          <radialGradient id="foxFur" cx="45%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FF9E44" />
            <stop offset="70%" stopColor="#E65C1C" />
            <stop offset="100%" stopColor="#A63409" />
          </radialGradient>
          <linearGradient id="foxCape" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#942EFF" />
            <stop offset="100%" stopColor="#421B70" />
          </linearGradient>
          <linearGradient id="foxCrown" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFE873" />
            <stop offset="100%" stopColor="#FF9E24" />
          </linearGradient>
        </defs>

        {/* Purple Cushion Base */}
        <ellipse cx="50" cy="103" rx="32" ry="8" fill="#4B1894" />
        <ellipse cx="50" cy="101" rx="28" ry="6" fill="#7D2AE8" />

        {/* Purple Tunic & Cape */}
        <path d="M26 98 Q22 76 36 68 L64 68 Q78 76 74 98 Z" fill="url(#foxCape)" />
        <path d="M38 69 L62 69 L65 96 L35 96 Z" fill="#5D22B0" />
        <circle cx="50" cy="78" r="2.2" fill="#FFD43B" />
        <circle cx="50" cy="86" r="2.2" fill="#FFD43B" />

        {/* Fox Ears */}
        <path d="M24 40 L20 14 L42 26 Z" fill="#E65C1C" />
        <path d="M26 36 L24 20 L38 28 Z" fill="#FFD6BA" />
        <path d="M76 40 L80 14 L58 26 Z" fill="#E65C1C" />
        <path d="M74 36 L76 20 L62 28 Z" fill="#FFD6BA" />

        {/* Fox Head */}
        <ellipse cx="50" cy="48" rx="25" ry="22" fill="url(#foxFur)" />
        {/* White Cheeks */}
        <path d="M27 52 Q36 46 50 56 Q64 46 73 52 Q68 68 50 69 Q32 68 27 52 Z" fill="#FFF4EC" />

        {/* Golden Crown */}
        <path
          d="M36 27 L33 13 L43 20 L50 9 L57 20 L67 13 L64 27 Z"
          fill="url(#foxCrown)"
          stroke="#6E3500"
          strokeWidth="1.5"
        />
        <rect x="36" y="25" width="28" height="4" rx="2" fill="#FF9E24" />

        {/* Expressive Eyes */}
        <circle cx="40" cy="46" r="4.5" fill="#230D40" />
        <circle cx="60" cy="46" r="4.5" fill="#230D40" />
        <circle cx="41.5" cy="44.5" r="1.6" fill="#FFFFFF" />
        <circle cx="61.5" cy="44.5" r="1.6" fill="#FFFFFF" />

        {/* Nose & Smile */}
        <ellipse cx="50" cy="54" rx="3.2" ry="2.2" fill="#230D40" />
        <path d={mouthPath} stroke="#230D40" strokeWidth="2.2" fill="none" strokeLinecap="round" />

        {/* Glowing Green Letter Tile Held in Paw */}
        <g transform="translate(72, 52)">
          <rect
            x="0"
            y="0"
            width="24"
            height="24"
            rx="6"
            fill="#12C879"
            stroke="#A7F3D0"
            strokeWidth="2"
          />
          <text
            x="12"
            y="17"
            textAnchor="middle"
            fontFamily="Fredoka, sans-serif"
            fontWeight="800"
            fontSize="14"
            fill="#FFFFFF"
          >
            {tileLetter}
          </text>
        </g>
      </svg>
    </div>
  );
}
