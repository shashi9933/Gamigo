import type { GameId } from "@shared/engine";

export type ScreenOrientationPref = "auto" | "landscape" | "portrait";

const ORIENTATION_STORAGE_KEY = "gamito_screen_orientation_v1";

/**
 * Table games & wide-viewport arenas that should default to Landscape / Max-Space
 * mode when orientation preference is set to "auto".
 */
export const LANDSCAPE_FIRST_GAMES: ReadonlySet<GameId> = new Set<GameId>([
  "pocket-tanks",
  "tank-ultra",
  "divyastra",
  "poker",
  "uno",
  "callbreak",
  "rummy",
  "teenpatti",
  "blackjack",
  "bluff",
  "coup",
  "carrom",
  "battleship",
  "chess",
  "checkers",
  "othello",
  "ludo",
  "snakes",
  "mancala",
  "connect4",
  "dots",
  "scribble",
  "gartic",
  "dominoes",
  "codenames",
  "crossword",
  "crossplay"
]);

export function prefersLandscapeForGame(
  game: GameId | null | undefined,
  pref: ScreenOrientationPref
): boolean {
  if (pref === "landscape") return true;
  if (pref === "portrait") return false;
  return Boolean(game && LANDSCAPE_FIRST_GAMES.has(game));
}

export function loadOrientationPref(): ScreenOrientationPref {
  try {
    const raw = localStorage.getItem(ORIENTATION_STORAGE_KEY);
    if (raw === "landscape" || raw === "portrait" || raw === "auto") {
      return raw;
    }
    return "auto";
  } catch {
    return "auto";
  }
}

export function saveOrientationPref(pref: ScreenOrientationPref): void {
  try {
    localStorage.setItem(ORIENTATION_STORAGE_KEY, pref);
  } catch {
    // Ignore storage errors
  }
}

export async function applyScreenOrientation(
  mode: ScreenOrientationPref,
  requestFullscreenFirst = false
): Promise<boolean> {
  if (typeof document === "undefined" || typeof screen === "undefined") {
    return false;
  }
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (target: string) => Promise<void>;
    unlock?: () => void;
  };

  try {
    if (mode === "auto") {
      orientation?.unlock?.();
      if (document.fullscreenElement) {
        await document.exitFullscreen?.().catch(() => {});
      }
      return true;
    }

    if (requestFullscreenFirst && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.().catch(() => {});
    }

    if (orientation?.lock) {
      await orientation.lock(mode);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
