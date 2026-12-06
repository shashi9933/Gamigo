export type PageTutorialId = "home" | "lobby";

export interface TutorialFeatureItem {
  badge: string;
  title: string;
  description: string;
  accentHex: string;
}

export interface PageTutorialSpec {
  id: PageTutorialId;
  title: string;
  subtitle: string;
  items: TutorialFeatureItem[];
}

const SEEN_PAGE_TUTORIALS_KEY = "gamito_seen_page_tutorials_v1";

export function hasSeenPageTutorial(id: PageTutorialId): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SEEN_PAGE_TUTORIALS_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return Boolean(parsed?.[id]);
  } catch {
    return false;
  }
}

export function markPageTutorialSeen(id: PageTutorialId): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(SEEN_PAGE_TUTORIALS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    parsed[id] = true;
    window.localStorage.setItem(SEEN_PAGE_TUTORIALS_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage errors
  }
}

export const PAGE_TUTORIALS: Record<PageTutorialId, PageTutorialSpec> = {
  home: {
    id: "home",
    title: "Welcome to Gamigo!",
    subtitle: "Quick newcomer tour of important buttons on the Home screen",
    items: [
      {
        badge: "⚡ PLAY NOW",
        title: "Instant Solo or Party Play",
        description:
          "Tap Play Now on any game card to launch a table immediately—or add AI bots if friends aren't online yet.",
        accentHex: "#38BDF8"
      },
      {
        badge: "➕ ROOMS",
        title: "Create or Join Room",
        description:
          "Create a private/public table to host 35+ games, or enter a 6-letter Room Code / QR to join friends.",
        accentHex: "#19E58B"
      },
      {
        badge: "🎛️ 60s DEFAULT",
        title: "60-Second Fair Turn Timer",
        description:
          "Every game defaults to a relaxed 60s turn clock—and pauses automatically on your first visit while reading its Rule guide.",
        accentHex: "#FFD43B"
      },
      {
        badge: "👤 PROFILE",
        title: "Avatar, Coins & Friends",
        description:
          "Tap your wallet for daily spins & rewards, edit your avatar, and invite friends with 1 tap.",
        accentHex: "#F472B6"
      }
    ]
  },
  lobby: {
    id: "lobby",
    title: "Room Lobby Guide",
    subtitle: "Everything you need before starting your match",
    items: [
      {
        badge: "🎛️ GAME SETTINGS",
        title: "Game Settings Button",
        description:
          "Tap the Game Settings button beside your chosen game to customize rounds, variants, weapons, and the 60s turn timer.",
        accentHex: "#FFD43B"
      },
      {
        badge: "🧩 MORE",
        title: "Switch Games Anytime",
        description:
          "Tap More to browse all 35+ arcade, card, word, and strategy games without leaving your current room.",
        accentHex: "#38BDF8"
      },
      {
        badge: "🤖 ADD BOT / INVITE",
        title: "Fill Seats with Bots or Friends",
        description:
          "Share the Invite link/QR or tap Add Bot so every table meets its minimum seat count right away.",
        accentHex: "#19E58B"
      },
      {
        badge: "🚀 START MATCH",
        title: "Ready Up & Launch",
        description:
          "Players tap Ready and the room host taps Start Game to deal cards or launch the arena.",
        accentHex: "#C084FC"
      }
    ]
  }
};
