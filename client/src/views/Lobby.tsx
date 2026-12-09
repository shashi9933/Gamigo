import { useEffect, useState } from "react";
import {
  Bot,
  Check,
  Crown,
  DoorOpen,
  Eye,
  Flame,
  Globe,
  HelpCircle,
  LayoutGrid,
  Lock,
  Megaphone,
  Palette,
  Play,
  Radio,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Vibrate,
  Volume2,
  X,
  Zap
} from "lucide-react";
import { useFriends } from "../hooks/useFriends";
import { OnboardingTutorialModal } from "../components/common/OnboardingTutorialModal";
import { hasSeenPageTutorial, markPageTutorialSeen } from "../utils/onboarding";
import { sendRoomInviteToFriend } from "../services/friendService";
import {
  channelForGame,
  fetchLfgDirectory,
  postChannelMessage,
  type LfgPlayer
} from "../services/communityService";
import {
  AVATAR_CHOICES,
  PORTRAIT_AVATARS,
  SKIN_COLOR_OPTIONS,
  loadProfile,
  saveProfile,
  type CarromStylePref,
  type GuestProfile,
  type TankTerrainPref
} from "../utils/profile";
import {
  BOARD_THEMES,
  DEFAULT_GAME_BOARD_THEMES,
  type BoardThemeId
} from "../utils/boardThemes";
import { CARROM_PALETTES } from "../utils/carromPalettes";
import { preloadGameAssets } from "../utils/assetPreloader";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import {
  PlayerProfileModal,
  type ProfilePreviewTarget
} from "../components/common/PlayerProfileModal";
import {
  DASHBOARD_GAMES,
  GAME_COLLECTIONS,
  getGamesByIds,
  type GameCollectionId
} from "../components/dashboard/gameCollections";
import type { GameId, TurnTimerOption } from "@shared/engine";
import type { ClientMessage, RoomSnapshot } from "@shared/protocol";
import type { WordleConfig } from "@shared/games/wordle/types";
import type { UnoConfig } from "@shared/games/uno/types";
import type { PokerConfig } from "@shared/games/poker/types";
import type { LudoConfig } from "@shared/games/ludo/types";
import type { SnakesConfig } from "@shared/games/snakes/types";
import type { ScribbleConfig } from "@shared/games/scribble/types";
import type { CrosswordConfig } from "@shared/games/crossword/types";
import type { CrossplayConfig } from "@shared/games/crossplay/types";
import type { ImposterConfig } from "@shared/games/imposter/types";
import type { SpyfallConfig } from "@shared/games/spyfall/types";
import type { WerewolfConfig } from "@shared/games/werewolf/types";
import type { MafiaConfig } from "@shared/games/mafia/types";
import { GOTI_PALETTE } from "@shared/games/gotiPalette";

interface LobbyProps {
  snapshot: RoomSnapshot;
  profile?: GuestProfile;
  onUpdateProfile?: (next: GuestProfile) => void;
  onSelectBoardTheme?: (game: GameId, id: BoardThemeId) => void;
  quickMatchSearching?: boolean;
  send: (msg: ClientMessage) => void;
  onOpenInvite: () => void;
}

const GAME_CARDS: { id: GameId; title: string; icon: string; subtitle: string }[] = [
  { id: "uno", title: "UNO", icon: "🃏", subtitle: "House rules, +4 bluffs, 7-0 & Jump-In" },
  { id: "poker", title: "Poker", icon: "♠️", subtitle: "Hold'em, PLO, Short Deck & Side Pots" },
  { id: "ludo", title: "Ludo", icon: "🎲", subtitle: "2–5 Players, safe zones & capture streaks" },
  { id: "snakes", title: "Snakes & Ladders", icon: "🐍", subtitle: "Power tiles, bonus ladders & shield" },
  { id: "wordle", title: "Wordle Party", icon: "🟩", subtitle: "Race, Co-op, Custom Word & Royale" },
  { id: "scribble", title: "Scribble", icon: "🎨", subtitle: "Live drawing & fast guess sprints" },
  { id: "crossword", title: "Crossword", icon: "🧩", subtitle: "Claim-the-Word, Race, Co-op & Duel" },
  { id: "crossplay", title: "NYT Crossplay", icon: "🔡", subtitle: "15×15 tile board, +40 Sweep & multipliers" },
  { id: "imposter", title: "Imposter", icon: "🎭", subtitle: "3–12 Players · Secret word, clues & voting" },
  { id: "spyfall", title: "Spyfall", icon: "🕵️", subtitle: "3–8 Players · Q&A interrogation & locations" },
  { id: "werewolf", title: "Werewolf", icon: "🐺", subtitle: "One Night (3–10) & Classic Village (4–20)" },
  { id: "mafia", title: "Mafia", icon: "🕶️", subtitle: "Syndicate night chat, Detective & voting (4–20)" },
  { id: "connect4", title: "Connect 4", icon: "🔵", subtitle: "1v1 7×6 drop rack & Best-of-3 duels" },
  { id: "tictactoe", title: "Tic-Tac-Toe", icon: "❌", subtitle: "Classic 3×3 or Ultimate 9-Board tactical" },
  { id: "dots", title: "Dots & Boxes", icon: "🟦", subtitle: "2–4 Players · Complete boxes for bonus turns" },
  { id: "rps", title: "RPS Showdown", icon: "✊", subtitle: "2–8 Players · Classic or Lizard-Spock" },
  { id: "bluff", title: "Bluff (Cheat)", icon: "🎭", subtitle: "2–8 Players · Face-down claims & Call Bluff" },
  { id: "teenpatti", title: "Teen Patti", icon: "🪙", subtitle: "2–8 Players · Blind/Chaal 3-card flush" },
  { id: "blackjack", title: "Blackjack 21", icon: "🃏", subtitle: "1–6 Players · Hit, Stand, Double vs Dealer" },
  { id: "chess", title: "Chess Blitz", icon: "♟️", subtitle: "2 Players · Blitz, Bullet & Casual 1v1" },
  { id: "checkers", title: "Checkers", icon: "🔴", subtitle: "2 Players · Diagonal jumps & crowned Kings" },
  { id: "othello", title: "Othello", icon: "⚫", subtitle: "2 Players · 8×8 flanking disc flips" },
  { id: "battleship", title: "Battleship", icon: "🚢", subtitle: "2 Players · Hidden 8×8 naval fleet duel" },
  { id: "mancala", title: "Mancala", icon: "🪨", subtitle: "2 Players · Sow Kalah stones & capture" },
  { id: "carrom", title: "Carrom Striker", icon: "🎯", subtitle: "2 Players · Pocket physics & Red Queen" },
  { id: "dominoes", title: "Dominoes", icon: "🁣", subtitle: "2–4 Players · Draw & Block pip chain" },
  { id: "codenames", title: "Codewords", icon: "🕵️", subtitle: "2–10 Players · 5×5 Spymaster Grid" },
  { id: "gartic", title: "Draw Chain", icon: "🎨", subtitle: "2–10 Players · Telephone Sketching" },
  { id: "mindsync", title: "Mind Sync", icon: "🧠", subtitle: "2–12 Players · Spectrum Dial" },
  { id: "coup", title: "Court Bluff", icon: "👑", subtitle: "2–6 Players · Claim, Block & Coup" },
  { id: "callbreak", title: "Callbreak", icon: "♠️", subtitle: "2–4 Players · Spades Trump Tricks" },
  { id: "rummy", title: "Gin Rummy", icon: "🃏", subtitle: "2–4 Players · Melds & Knock/Gin" },
  { id: "categories", title: "Categories", icon: "🔤", subtitle: "1–10 Players · Name Place Animal Thing" },
  { id: "group4", title: "Group 4", icon: "🟦", subtitle: "1–10 Players · 4×4 Word Links" },
  { id: "pocket-tanks", title: "Tank Blitz", icon: "🚀", subtitle: "2 Players · Ballistic artillery & destructible hills" },
  { id: "tank-ultra", title: "Tank Ultra", icon: "⚡", subtitle: "2 Players · HD Aurora 3D tanks, zoom cam & craters" },
  { id: "divyastra", title: "DIVYASTRA", icon: "🏹", subtitle: "2 Players · Mythic bow & elemental Astra clash" }
];

const GAME_PRESETS: Record<
  GameId,
  { id: string; label: string; timer: TurnTimerOption; patch: Record<string, unknown> }[]
> = {
  uno: [
    {
      id: "classic",
      label: "Classic UNO",
      timer: 30,
      patch: { stacking: "standard", sevenZeroRule: false, jumpInRule: false, chaosCards: false }
    },
    {
      id: "chaos",
      label: "Chaos Stack + 7-0",
      timer: 15,
      patch: { stacking: "chaos", sevenZeroRule: true, jumpInRule: true, chaosCards: true }
    }
  ],
  poker: [
    {
      id: "nlhe",
      label: "Classic Hold'em",
      timer: 30,
      patch: { variant: "nlhe", format: "cash", smallBlind: 10, bigBlind: 20, straddle: false }
    },
    {
      id: "high",
      label: "High-Roller Turbo",
      timer: 15,
      patch: { variant: "nlhe", format: "tournament", smallBlind: 25, bigBlind: 50, straddle: true }
    },
    {
      id: "plo",
      label: "PLO 4-Card",
      timer: 30,
      patch: { variant: "plo", format: "cash", smallBlind: 10, bigBlind: 20 }
    }
  ],
  ludo: [
    {
      id: "classic",
      label: "Classic Ludo",
      timer: 30,
      patch: { tokensPerPlayer: 4, spawnRolls: "six_only", matchFormat: "single" }
    },
    {
      id: "turbo",
      label: "Turbo Ludo (15s)",
      timer: 15,
      patch: { tokensPerPlayer: 2, spawnRolls: "one_or_six", matchFormat: "single" }
    }
  ],
  snakes: [
    {
      id: "classic",
      label: "Classic 100",
      timer: 30,
      patch: { boardSize: 100, powerTiles: false, randomizeBoard: false }
    },
    {
      id: "party",
      label: "Power Tiles Chaos",
      timer: 15,
      patch: { boardSize: 100, powerTiles: true, randomizeBoard: true, ladderBonusRoll: true }
    }
  ],
  wordle: [
    {
      id: "race5",
      label: "Speed 5-Letter",
      timer: 15,
      patch: { mode: "race", wordLength: 5, hardMode: false, bestOf: 3 }
    },
    {
      id: "hard6",
      label: "Hard 6-Letter",
      timer: 30,
      patch: { mode: "race", wordLength: 6, hardMode: true, bestOf: 1 }
    }
  ],
  scribble: [
    {
      id: "classic",
      label: "Classic Pictionary",
      timer: 60,
      patch: { rounds: 2, hintsEnabled: true, wordDifficulty: "easy" }
    },
    {
      id: "sprint",
      label: "30s Fast Sprint",
      timer: 30,
      patch: { rounds: 3, hintsEnabled: true, wordDifficulty: "medium" }
    }
  ],
  crossword: [
    {
      id: "claim5",
      label: "Claim Party (5×5)",
      timer: 0,
      patch: { mode: "claim", gridSize: 5, theme: "all", autoCheck: true, hintsAllowed: 3 }
    },
    {
      id: "race5",
      label: "Speed Race (5×5)",
      timer: 0,
      patch: { mode: "race", gridSize: 5, theme: "all", autoCheck: true, hintsAllowed: 3 }
    },
    {
      id: "coop7",
      label: "Team Co-op (7×7)",
      timer: 0,
      patch: { mode: "coop", gridSize: 7, theme: "all", autoCheck: true, hintsAllowed: 5 }
    },
    {
      id: "duel7",
      label: "Turn Duel (30s)",
      timer: 30,
      patch: { mode: "duel", gridSize: 7, theme: "all", autoCheck: true, hintsAllowed: 3 }
    }
  ],
  crossplay: [
    {
      id: "nyt15",
      label: "Authentic NYT (15×15)",
      timer: 60,
      patch: { boardSize: 15, dictionaryMode: "standard", sweepBonus: 40, showScorePreview: true }
    },
    {
      id: "blitz11",
      label: "Quick Blitz (11×11)",
      timer: 30,
      patch: { boardSize: 11, dictionaryMode: "standard", sweepBonus: 40, showScorePreview: true }
    }
  ],
  imposter: [
    {
      id: "classic_hint",
      label: "Classic Party (Hint)",
      timer: 30,
      patch: { variant: "hint", imposterCount: 1, clueRounds: 1, discussionSeconds: 60, finalGuessEnabled: true }
    },
    {
      id: "blind_hard",
      label: "Blind Chaos (2 Rounds)",
      timer: 30,
      patch: { variant: "blind", imposterCount: 1, clueRounds: 2, discussionSeconds: 90, votingMode: "anonymous" }
    },
    {
      id: "question_mode",
      label: "Question Swap",
      timer: 30,
      patch: { variant: "question", imposterCount: 1, clueRounds: 1, discussionSeconds: 60 }
    },
    {
      id: "image_mode",
      label: "Image Reveal",
      timer: 30,
      patch: { variant: "image", imposterCount: 1, clueRounds: 1, discussionSeconds: 60 }
    }
  ],
  spyfall: [
    {
      id: "quick_spy",
      label: "Quick 3m",
      timer: 30,
      patch: { spyCount: 1, durationMinutes: 3, locationHints: true, finalSpyGuess: true, pack: "all" }
    },
    {
      id: "standard_spy",
      label: "Classic 5m",
      timer: 30,
      patch: { spyCount: 1, durationMinutes: 5, locationHints: true, finalSpyGuess: true, pack: "all" }
    },
    {
      id: "double_spy",
      label: "Double Agents (8m)",
      timer: 30,
      patch: { spyCount: 2, durationMinutes: 8, locationHints: true, finalSpyGuess: true, pack: "all" }
    }
  ],
  werewolf: [
    {
      id: "classic_village",
      label: "Classic Village",
      timer: 30,
      patch: { variant: "classic", nightSeconds: 35, dayDiscussionSeconds: 90, votingMode: "public", revealRoleOnElimination: true }
    },
    {
      id: "one_night",
      label: "One Night Blitz",
      timer: 30,
      patch: { variant: "one_night", nightSeconds: 25, dayDiscussionSeconds: 120, votingMode: "anonymous", revealRoleOnElimination: true }
    }
  ],
  mafia: [
    {
      id: "classic_mafia",
      label: "Classic Syndicate",
      timer: 30,
      patch: { mafiaRatio: "auto", enableDon: true, enableBodyguard: false, enableJester: false, nightSeconds: 35, discussionSeconds: 90 }
    },
    {
      id: "chaos_jester",
      label: "City Chaos + Jester",
      timer: 30,
      patch: { mafiaRatio: "heavy", enableDon: true, enableBodyguard: true, enableJester: true, nightSeconds: 35, discussionSeconds: 90 }
    }
  ],
  connect4: [
    { id: "bo3", label: "Best of 3", timer: 30, patch: { bestOf: 3 } },
    { id: "blitz", label: "1-Game Blitz", timer: 15, patch: { bestOf: 1 } }
  ],
  tictactoe: [
    { id: "classic", label: "Classic 3×3", timer: 15, patch: { mode: "classic", bestOf: 3 } },
    { id: "ultimate", label: "Ultimate 9×9", timer: 30, patch: { mode: "ultimate", bestOf: 1 } }
  ],
  dots: [
    { id: "classic4", label: "Classic 4×4", timer: 30, patch: { gridSize: 4 } },
    { id: "quick3", label: "Quick 3×3", timer: 15, patch: { gridSize: 3 } },
    { id: "big5", label: "Mega 5×5", timer: 30, patch: { gridSize: 5 } }
  ],
  rps: [
    { id: "classic", label: "Classic BO5 (First to 3)", timer: 15, patch: { variant: "classic", targetWins: 3 } },
    { id: "spock", label: "Lizard-Spock", timer: 15, patch: { variant: "spock", targetWins: 5 } }
  ],
  bluff: [
    { id: "classic", label: "Classic Bluff", timer: 30, patch: { allowPassToClear: true } }
  ],
  teenpatti: [
    { id: "casual", label: "Casual ($20 Boot)", timer: 30, patch: { bootAmount: 20, startingStack: 1000, maxHands: 8 } },
    { id: "high", label: "High Stakes ($50 Boot)", timer: 15, patch: { bootAmount: 50, startingStack: 2500, maxHands: 10 } }
  ],
  blackjack: [
    { id: "fast5", label: "5 Rounds ($1000)", timer: 30, patch: { rounds: 5, startingBankroll: 1000 } },
    { id: "vip10", label: "VIP 10 Rounds ($2500)", timer: 30, patch: { rounds: 10, startingBankroll: 2500 } }
  ],
  chess: [
    { id: "blitz5", label: "Blitz 5m", timer: 30, patch: { timeControl: "blitz5" } },
    { id: "bullet2", label: "Bullet 2m", timer: 15, patch: { timeControl: "bullet2" } },
    { id: "casual", label: "Casual", timer: 60, patch: { timeControl: "casual" } }
  ],
  checkers: [
    { id: "forced", label: "Forced Jumps", timer: 30, patch: { mandatoryCapture: true } },
    { id: "free", label: "Free Jumps", timer: 30, patch: { mandatoryCapture: false } }
  ],
  othello: [
    { id: "hints", label: "Show Hints", timer: 30, patch: { showHints: true } },
    { id: "pro", label: "Pro (No Hints)", timer: 30, patch: { showHints: false } }
  ],
  battleship: [
    { id: "classic8", label: "8×8 Fleet Duel", timer: 30, patch: { gridSize: 8 } }
  ],
  mancala: [
    { id: "kalah4", label: "Classic (4 Stones)", timer: 30, patch: { stonesPerPit: 4 } },
    { id: "kalah5", label: "Deep (5 Stones)", timer: 30, patch: { stonesPerPit: 5 } }
  ],
  carrom: [
    { id: "quick5", label: "Quick (5 Pts)", timer: 30, patch: { targetPoints: 5 } },
    { id: "pro9", label: "Full Board (9 Pts)", timer: 30, patch: { targetPoints: 9 } }
  ],
  dominoes: [
    { id: "draw", label: "Draw Dominoes", timer: 30, patch: { allowDraw: true } },
    { id: "block", label: "Block Dominoes", timer: 30, patch: { allowDraw: false } }
  ],
  codenames: [
    { id: "classic", label: "Classic 5×5", timer: 60, patch: { mode: "classic" } }
  ],
  gartic: [
    { id: "fast3", label: "Quick 3-Step Chain", timer: 60, patch: { totalSteps: 3 } },
    { id: "full4", label: "4-Step Chain", timer: 60, patch: { totalSteps: 4 } }
  ],
  mindsync: [
    { id: "4rounds", label: "4 Rounds", timer: 30, patch: { rounds: 4 } },
    { id: "6rounds", label: "6 Rounds", timer: 30, patch: { rounds: 6 } }
  ],
  coup: [
    { id: "std", label: "Classic (2 Coins)", timer: 30, patch: { startingCoins: 2 } },
    { id: "rich", label: "Fast Start (3 Coins)", timer: 30, patch: { startingCoins: 3 } }
  ],
  callbreak: [
    { id: "short3", label: "3 Rounds", timer: 30, patch: { rounds: 3 } },
    { id: "full5", label: "5 Rounds", timer: 30, patch: { rounds: 5 } }
  ],
  rummy: [
    { id: "fast50", label: "Sprint (50 Pts)", timer: 30, patch: { targetPoints: 50 } },
    { id: "classic100", label: "Classic (100 Pts)", timer: 30, patch: { targetPoints: 100 } }
  ],
  categories: [
    { id: "quick3", label: "3 Letters", timer: 60, patch: { rounds: 3 } },
    { id: "long5", label: "5 Letters", timer: 60, patch: { rounds: 5 } }
  ],
  group4: [
    { id: "standard", label: "4×4 Connections", timer: 60, patch: { mode: "standard" } }
  ],
  "pocket-tanks": [
    { id: "blitz5", label: "Classic Hills", timer: 30, patch: { mode: "classic", terrainPreset: "hills", terrainTheme: "classic_hills", rounds: 5, draftEnabled: true } },
    { id: "dunes", label: "Desert Dunes", timer: 30, patch: { mode: "classic", terrainPreset: "desert_dunes", terrainTheme: "desert_dunes", rounds: 5, draftEnabled: true } },
    { id: "moon", label: "Lunar Craters", timer: 30, patch: { mode: "moon_low_g", terrainPreset: "crater_moon", terrainTheme: "lunar_craters", rounds: 5, draftEnabled: true } },
    { id: "ice", label: "Ice World", timer: 30, patch: { mode: "classic", terrainPreset: "ice_world", terrainTheme: "ice_world", rounds: 5, draftEnabled: true } },
    { id: "lava", label: "Lava Land", timer: 30, patch: { mode: "heavy_metal", terrainPreset: "lava_land", terrainTheme: "lava_land", rounds: 5, draftEnabled: true } }
  ],
  "tank-ultra": [
    { id: "ultra5", label: "Classic Hills", timer: 60, patch: { mode: "classic", terrainPreset: "hills", terrainTheme: "classic_hills", rounds: 5, draftEnabled: true } },
    { id: "dunes", label: "Desert Dunes", timer: 60, patch: { mode: "classic", terrainPreset: "desert_dunes", terrainTheme: "desert_dunes", rounds: 5, draftEnabled: true } },
    { id: "moon", label: "Lunar Craters", timer: 60, patch: { mode: "moon_low_g", terrainPreset: "crater_moon", terrainTheme: "lunar_craters", rounds: 5, draftEnabled: true } },
    { id: "ice", label: "Ice World", timer: 60, patch: { mode: "classic", terrainPreset: "ice_world", terrainTheme: "ice_world", rounds: 5, draftEnabled: true } },
    { id: "lava", label: "Lava Land", timer: 60, patch: { mode: "heavy_metal", terrainPreset: "lava_land", terrainTheme: "lava_land", rounds: 5, draftEnabled: true } },
    { id: "allin", label: "50 Weapons Ultra", timer: 60, patch: { mode: "classic", rounds: 5, draftEnabled: false, draftMode: "all_weapons" } }
  ],
  divyastra: [
    { id: "devaloka", label: "Devaloka Sky", timer: 60, patch: { realm: "devaloka_sky", rounds: 5, startingTapasya: 30 } },
    { id: "kurukshetra", label: "Kurukshetra", timer: 60, patch: { realm: "kurukshetra_twilight", rounds: 5, startingTapasya: 30 } },
    { id: "patala", label: "Patala Magma", timer: 60, patch: { realm: "patala_magma", rounds: 5, startingTapasya: 40 } },
    { id: "kshira", label: "Kshira Cosmos", timer: 60, patch: { realm: "kshira_cosmos", rounds: 5, startingTapasya: 50 } }
  ]
};

const TIMER_OPTIONS: TurnTimerOption[] = [10, 15, 30, 60, 0];

export function Lobby({
  snapshot,
  profile: propProfile,
  onUpdateProfile,
  onSelectBoardTheme,
  quickMatchSearching = false,
  send,
  onOpenInvite
}: LobbyProps) {
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [showMyPrefs, setShowMyPrefs] = useState(false);
  const [showGamePicker, setShowGamePicker] = useState(false);
  const [pickerFolder, setPickerFolder] = useState<GameCollectionId | "all">("all");
  const [pickerQuery, setPickerQuery] = useState("");
  const [assetsReady, setAssetsReady] = useState(false);
  const [invitedFriendIds, setInvitedFriendIds] = useState<Set<string>>(() => new Set());
  const [lfgDirectoryPlayers, setLfgDirectoryPlayers] = useState<LfgPlayer[]>([]);
  const [channelPostNotice, setChannelPostNotice] = useState<string | null>(null);
  const [inspectedPlayer, setInspectedPlayer] = useState<ProfilePreviewTarget | null>(null);
  const [showLobbyTutorial, setShowLobbyTutorial] = useState<boolean>(
    () => !hasSeenPageTutorial("lobby")
  );
  const [localProfile, setLocalProfile] = useState<GuestProfile>(() => propProfile ?? loadProfile());
  const activeProfile = propProfile ?? localProfile;
  const viewerAvatarUrl = activeProfile.avatarUrl;

  const [prefName, setPrefName] = useState(activeProfile.name);
  const [prefAvatar, setPrefAvatar] = useState(activeProfile.avatar);
  const [prefAvatarUrl, setPrefAvatarUrl] = useState(activeProfile.avatarUrl);
  const [prefColor, setPrefColor] = useState(activeProfile.color);
  const [prefSound, setPrefSound] = useState(activeProfile.soundEnabled);
  const [prefHaptics, setPrefHaptics] = useState(activeProfile.hapticsEnabled);
  const [prefCarromStyle, setPrefCarromStyle] = useState<CarromStylePref>(
    activeProfile.preferredCarromStyle ?? "royal-neon"
  );
  const [prefTankTerrain, setPrefTankTerrain] = useState<TankTerrainPref>(
    activeProfile.preferredTankTerrain ?? "classic_hills"
  );
  const [prefBoardTheme, setPrefBoardTheme] = useState<BoardThemeId>(
    (snapshot.roomBoardThemes?.[snapshot.selectedGame] as BoardThemeId | undefined) ??
      activeProfile.boardThemes?.[snapshot.selectedGame] ??
      DEFAULT_GAME_BOARD_THEMES[snapshot.selectedGame]
  );

  useEffect(() => {
    if (!showMyPrefs) return;
    setPrefName(activeProfile.name);
    setPrefAvatar(activeProfile.avatar);
    setPrefAvatarUrl(activeProfile.avatarUrl);
    setPrefColor(activeProfile.color);
    setPrefSound(activeProfile.soundEnabled);
    setPrefHaptics(activeProfile.hapticsEnabled);
    setPrefCarromStyle(activeProfile.preferredCarromStyle ?? "royal-neon");
    setPrefTankTerrain(activeProfile.preferredTankTerrain ?? "classic_hills");
    setPrefBoardTheme(
      (snapshot.roomBoardThemes?.[snapshot.selectedGame] as BoardThemeId | undefined) ??
        activeProfile.boardThemes?.[snapshot.selectedGame] ??
        DEFAULT_GAME_BOARD_THEMES[snapshot.selectedGame]
    );
  }, [showMyPrefs, activeProfile, snapshot.selectedGame, snapshot.roomBoardThemes]);

  const handleSaveMyPrefs = () => {
    const cleanName = prefName.trim().slice(0, 20) || activeProfile.name;
    const nextProfile: GuestProfile = {
      ...activeProfile,
      name: cleanName,
      avatar: prefAvatar,
      avatarUrl: prefAvatarUrl,
      color: prefColor,
      soundEnabled: prefSound,
      hapticsEnabled: prefHaptics,
      preferredCarromStyle: prefCarromStyle,
      preferredTankTerrain: prefTankTerrain,
      boardThemes: {
        ...activeProfile.boardThemes,
        [snapshot.selectedGame]: prefBoardTheme
      }
    };
    if (onUpdateProfile) {
      onUpdateProfile(nextProfile);
    } else {
      saveProfile(nextProfile);
      setLocalProfile(nextProfile);
    }
    send({
      type: "update_profile",
      name: nextProfile.name,
      avatar: nextProfile.avatar,
      avatarUrl: nextProfile.avatarUrl,
      color: nextProfile.color
    });
    if (isHost) {
      onSelectBoardTheme?.(snapshot.selectedGame, prefBoardTheme);
      if (
        snapshot.selectedGame === "pocket-tanks" ||
        snapshot.selectedGame === "tank-ultra"
      ) {
        send({
          type: "update_game_config",
          game: snapshot.selectedGame,
          config: { terrainTheme: prefTankTerrain }
        });
      }
    }
    setShowMyPrefs(false);
  };

  useEffect(() => {
    let active = true;
    const loadLfg = () => {
      void fetchLfgDirectory(snapshot.viewerId).then((res) => {
        if (active) setLfgDirectoryPlayers(res.players);
      });
    };
    loadLfg();
    const id = window.setInterval(loadLfg, 12_000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [snapshot.viewerId]);

  const avatarSignature = snapshot.players
    .map((p) => p.avatarUrl ?? "")
    .join("|");

  useEffect(() => {
    let active = true;
    setAssetsReady(false);
    const urls = snapshot.players.map((p) =>
      resolvePlayerAvatarUrl(p.id, snapshot.viewerId, viewerAvatarUrl, snapshot.players)
    );
    void preloadGameAssets(snapshot.selectedGame, urls).then(() => {
      if (active) setAssetsReady(true);
    });
    return () => {
      active = false;
    };
  }, [snapshot.selectedGame, snapshot.viewerId, viewerAvatarUrl, avatarSignature]);
  const { friends, requests, outgoingIds, sendRequest, cancelRequest, acceptRequest } =
    useFriends();
  const friendIds = new Set(friends.map((f) => f.id));
  const incomingByUserId = new Map(requests.map((r) => [r.fromUserId, r]));
  const inRoomIds = new Set(snapshot.players.map((p) => p.id));
  const invitableFriends = friends.filter((f) => !inRoomIds.has(f.id));
  const pendingJoinReqs = snapshot.joinRequests ?? [];

  const me = snapshot.players.find((p) => p.id === snapshot.viewerId);
  const isHost = Boolean(me?.isHost);
  const seated = snapshot.players.filter((p) => !p.isSpectator);
  const spectators = snapshot.players.filter((p) => p.isSpectator);
  const leaderboard = [...seated].sort((a, b) => b.score - a.score);

  const wordleCfg = snapshot.gameConfigs.wordle;
  const unoCfg = snapshot.gameConfigs.uno;
  const pokerCfg = snapshot.gameConfigs.poker;
  const ludoCfg = snapshot.gameConfigs.ludo;
  const snakesCfg = snapshot.gameConfigs.snakes;
  const scribbleCfg = snapshot.gameConfigs.scribble;
  const crosswordCfg = snapshot.gameConfigs.crossword;
  const crossplayCfg = snapshot.gameConfigs.crossplay;
  const imposterCfg = snapshot.gameConfigs.imposter;
  const spyfallCfg = snapshot.gameConfigs.spyfall;
  const werewolfCfg = snapshot.gameConfigs.werewolf;
  const mafiaCfg = snapshot.gameConfigs.mafia;

  const updateWordle = (patch: Partial<WordleConfig>) =>
    send({ type: "update_game_config", game: "wordle", config: patch });
  const updateUno = (patch: Partial<UnoConfig>) =>
    send({ type: "update_game_config", game: "uno", config: patch });
  const updatePoker = (patch: Partial<PokerConfig>) =>
    send({ type: "update_game_config", game: "poker", config: patch });
  const updateLudo = (patch: Partial<LudoConfig>) =>
    send({ type: "update_game_config", game: "ludo", config: patch });
  const updateSnakes = (patch: Partial<SnakesConfig>) =>
    send({ type: "update_game_config", game: "snakes", config: patch });
  const updateScribble = (patch: Partial<ScribbleConfig>) =>
    send({ type: "update_game_config", game: "scribble", config: patch });
  const updateCrossword = (patch: Partial<CrosswordConfig>) =>
    send({ type: "update_game_config", game: "crossword", config: patch });
  const updateCrossplay = (patch: Partial<CrossplayConfig>) =>
    send({ type: "update_game_config", game: "crossplay", config: patch });
  const updateImposter = (patch: Partial<ImposterConfig>) =>
    send({ type: "update_game_config", game: "imposter", config: patch });
  const updateSpyfall = (patch: Partial<SpyfallConfig>) =>
    send({ type: "update_game_config", game: "spyfall", config: patch });
  const updateWerewolf = (patch: Partial<WerewolfConfig>) =>
    send({ type: "update_game_config", game: "werewolf", config: patch });
  const updateMafia = (patch: Partial<MafiaConfig>) =>
    send({ type: "update_game_config", game: "mafia", config: patch });

  const activeGameCard =
    GAME_CARDS.find((g) => g.id === snapshot.selectedGame) ?? GAME_CARDS[0]!;
  const activeDashCard =
    DASHBOARD_GAMES.find((g) => g.id === snapshot.selectedGame) ?? DASHBOARD_GAMES[0]!;
  const readyCount = seated.filter((p) => p.isHost || p.isBot || p.isReady).length;

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#150828]">
      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3 pb-28">
        {quickMatchSearching && (
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#19E58B]/50 bg-gradient-to-r from-[#0A2F27] via-[#13264D] to-[#230D40] px-3.5 py-2.5 shadow-lg">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-block h-3 w-3 shrink-0 animate-ping rounded-full bg-[#19E58B]" />
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-black text-[#19E58B]">
                  Quick Match Online · Waiting for Random Opponent
                </p>
                <p className="truncate text-[10.5px] font-semibold text-[#D8C9EA]">
                  Loaded default rules, your avatar &amp; preferences — auto-starts when a player joins!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowMyPrefs(true)}
              className="shrink-0 rounded-xl border border-[#FFD43B]/50 bg-[#2A114B] px-2.5 py-1 text-[10.5px] font-black text-[#FFD43B] active:scale-95"
            >
              Edit Prefs
            </button>
          </div>
        )}

        {/* Selected Game Spotlight Card (Selected Game + "More" Switcher) */}
        <section
          className={`relative overflow-hidden rounded-[26px] border-2 border-white/25 p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.45)] ${activeDashCard.theme}`}
        >
          {/* Subtle decorative highlight sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/15"
          />

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <img
                src={activeDashCard.image}
                alt={activeGameCard.title}
                className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white/60 object-cover shadow-lg sm:h-[72px] sm:w-[72px]"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#FFD43B]">
                    {activeGameCard.icon} Selected
                  </span>
                  {assetsReady && (
                    <span className="rounded-full bg-[#12C879]/90 px-2 py-0.5 text-[10px] font-black text-[#052918]">
                      ⚡ Ready
                    </span>
                  )}
                </div>
                <h2 className="mt-1 truncate font-display text-xl font-black text-white drop-shadow sm:text-2xl">
                  {activeGameCard.title}
                </h2>
                <p className="line-clamp-1 text-xs font-semibold text-white/90">
                  {activeGameCard.subtitle}
                </p>
              </div>
            </div>

            {/* "More" Games Button + Enlarged Game Settings & Guide beside selected game */}
            <div className="flex shrink-0 flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setShowGamePicker(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/40 bg-[#170B2B]/90 px-4 py-2 text-xs font-black text-[#FFD43B] shadow-lg transition hover:bg-[#170B2B] active:scale-95"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>More</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCustomizer(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#FFD43B]/45 bg-[#170B2B]/80 px-4 py-2 text-xs font-black text-white shadow-md transition hover:border-[#FFD43B] hover:bg-[#170B2B] active:scale-95 sm:px-4.5 sm:py-2.5 sm:text-sm"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#FFD43B]" />
                <span>Game Settings</span>
              </button>
            </div>
          </div>

          {isHost && GAME_PRESETS[snapshot.selectedGame] && (
            <div className="relative z-10 mt-3 flex flex-wrap items-center gap-1.5 rounded-2xl bg-black/30 px-2.5 py-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#FFD43B]">
                <Zap className="h-3 w-3" />
                Presets:
              </span>
              {GAME_PRESETS[snapshot.selectedGame].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    send({
                      type: "update_game_config",
                      game: snapshot.selectedGame,
                      config: preset.patch
                    });
                    send({
                      type: "update_room_settings",
                      settings: { turnTimerSeconds: preset.timer }
                    });
                  }}
                  className="rounded-xl border border-white/25 bg-[#170B2B]/75 px-2.5 py-1 text-[11px] font-extrabold text-white transition hover:border-[#FFD43B] active:scale-95"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Colorful Interactive Room Controls & Joined Players */}
        <section className="min-w-0 overflow-hidden rounded-[26px] border border-[#BD83FF]/30 bg-gradient-to-br from-[#2B1050] via-[#200B3D] to-[#15072A] p-3.5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-extrabold sm:gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#942EFF]/35 px-2.5 py-1 text-white">
                <Users className="h-3.5 w-3.5 text-[#FFD43B]" />
                <span>
                  {seated.length}/{snapshot.settings.maxPlayers} Seats
                </span>
              </span>
              <span className="rounded-full bg-[#19E58B]/15 px-2.5 py-1 text-[11px] font-black text-[#19E58B]">
                {readyCount}/{seated.length} Ready
              </span>
              <button
                type="button"
                onClick={() => setShowLobbyTutorial(true)}
                className="inline-flex items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-950/50 px-2.5 py-1 text-[11px] font-black text-cyan-300 transition hover:bg-cyan-900/60 active:scale-95"
                title="View Lobby Tour"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Guide</span>
              </button>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-[#E9D5FF]">
                {snapshot.settings.turnTimerSeconds === 0
                  ? "∞ Timer"
                  : `${snapshot.settings.turnTimerSeconds}s`}
              </span>
              {isHost ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      send({
                        type: "update_room_settings",
                        settings: { isPublic: snapshot.settings.isPublic === false }
                      })
                    }
                    title={
                      snapshot.settings.isPublic === false
                        ? "Private room — tap to make Public Open"
                        : "Public Open room — tap to make Private"
                    }
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition active:scale-95 ${
                      snapshot.settings.isPublic === false
                        ? "border-white/20 bg-[#34145B] text-[#D8C9EA]"
                        : "border-[#19E58B]/50 bg-[#12C879]/20 text-[#19E58B]"
                    }`}
                  >
                    {snapshot.settings.isPublic === false ? (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>Private</span>
                      </>
                    ) : (
                      <>
                        <Globe className="h-3 w-3" />
                        <span>Public</span>
                      </>
                    )}
                  </button>
                  {snapshot.settings.isPublic !== false && (
                    <button
                      type="button"
                      onClick={() =>
                        send({
                          type: "update_room_settings",
                          settings: {
                            requireJoinApproval: !snapshot.settings.requireJoinApproval
                          }
                        })
                      }
                      title="Toggle Open Instant Join vs Request & Approve"
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition active:scale-95 ${
                        snapshot.settings.requireJoinApproval
                          ? "border-[#FFD43B]/55 bg-[#FFD43B]/20 text-[#FFD43B]"
                          : "border-sky-400/45 bg-sky-500/15 text-sky-200"
                      }`}
                    >
                      <Shield className="h-3 w-3" />
                      <span>
                        {snapshot.settings.requireJoinApproval
                          ? "Approval Needed"
                          : "Instant Join"}
                      </span>
                    </button>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[10.5px] font-bold text-[#D8C9EA]">
                  {snapshot.settings.isPublic === false ? (
                    <>
                      <Lock className="h-3 w-3" />
                      <span>Private</span>
                    </>
                  ) : (
                    <>
                      <Globe className="h-3 w-3 text-[#19E58B]" />
                      <span>Public</span>
                    </>
                  )}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {me && (
                <button
                  type="button"
                  onClick={() =>
                    send({ type: "toggle_spectator", spectator: !me.isSpectator })
                  }
                  className="flex items-center gap-1 rounded-xl border border-[#BD83FF]/35 bg-[#34145B] px-2.5 py-1.5 text-xs font-bold text-[#E9D5FF] transition active:scale-95"
                >
                  <Eye className="h-3.5 w-3.5 text-[#BD83FF]" />
                  {me.isSpectator ? "Take Seat" : "Spectate"}
                </button>
              )}
              {isHost && (
                <button
                  type="button"
                  onClick={() => send({ type: "add_bot" })}
                  disabled={seated.length >= snapshot.settings.maxPlayers}
                  className="flex items-center gap-1 rounded-xl border border-[#38BDF8]/40 bg-[#0D3C66] px-2.5 py-1.5 text-xs font-extrabold text-[#7DD3FC] transition active:scale-95 disabled:opacity-40"
                >
                  <Bot className="h-3.5 w-3.5" />
                  + Bot
                </button>
              )}
              <button
                type="button"
                onClick={onOpenInvite}
                className="flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#FF9E24] to-[#FFD43B] px-3 py-1.5 text-xs font-black text-[#1F0E38] shadow active:scale-95"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Invite
              </button>
              <button
                type="button"
                onClick={() => setShowMyPrefs(true)}
                className="flex items-center gap-1 rounded-xl border border-[#FFD43B]/45 bg-[#2A114B] px-2.5 py-1.5 text-xs font-extrabold text-[#FFD43B] shadow active:scale-95"
              >
                <Palette className="h-3.5 w-3.5" />
                Edit My Preferences
              </button>
            </div>
          </div>

          {isHost && (
            <div className="mt-3 space-y-2 border-t border-white/10 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const prof = loadProfile();
                    const ch = channelForGame(snapshot.selectedGame);
                    void postChannelMessage({
                      channelId: ch,
                      kind: "lfg_room",
                      profile: prof,
                      text: `Open ${activeGameCard.title} lobby (${seated.length}/${snapshot.settings.maxPlayers}) — come play!`,
                      roomCode: snapshot.roomCode,
                      game: snapshot.selectedGame,
                      maxPlayers: snapshot.settings.maxPlayers,
                      requireApproval: Boolean(snapshot.settings.requireJoinApproval)
                    }).then((res) => {
                      setChannelPostNotice(
                        res.ok
                          ? `Posted to #${ch} Lounge!`
                          : res.error ?? "Wait a second before reposting."
                      );
                      window.setTimeout(() => setChannelPostNotice(null), 3200);
                    });
                  }}
                  className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#942EFF] to-[#EC4899] px-3 py-2 text-xs font-black text-white shadow active:scale-95"
                >
                  <Megaphone className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Post Table to #{channelForGame(snapshot.selectedGame)} Lounge
                  </span>
                </button>
              </div>
              {channelPostNotice && (
                <p className="text-center text-[11px] font-extrabold text-[#19E58B]">
                  {channelPostNotice}
                </p>
              )}

              {lfgDirectoryPlayers.length > 0 && (
                <div className="space-y-1.5 rounded-2xl bg-black/25 p-2.5">
                  <p className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#19E58B]">
                    <Radio className="h-3 w-3 animate-pulse" />
                    <span>Online &amp; Looking to Play ({lfgDirectoryPlayers.length})</span>
                  </p>
                  <div className="space-y-1">
                    {lfgDirectoryPlayers.slice(0, 4).map((lp) => {
                      const alreadyInvited = invitedFriendIds.has(lp.playerId);
                      return (
                        <div
                          key={lp.playerId}
                          className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <img
                              src={lp.avatar}
                              alt={lp.name}
                              className="h-6 w-6 shrink-0 rounded-full object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-extrabold text-white">
                                {lp.name}
                              </p>
                              <p className="truncate text-[9.5px] font-semibold text-[#19E58B]">
                                {lp.lfgTag}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={alreadyInvited}
                            onClick={() => {
                              setInvitedFriendIds((prev) => new Set([...prev, lp.playerId]));
                              void sendRoomInviteToFriend(
                                loadProfile(),
                                lp.playerId,
                                snapshot.roomCode,
                                snapshot.selectedGame
                              );
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#12C879] px-2.5 py-1 text-[10px] font-black text-[#052918] disabled:opacity-50"
                          >
                            <Send className="h-2.5 w-2.5" />
                            <span>{alreadyInvited ? "Invited" : "Invite"}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {isHost && pendingJoinReqs.length > 0 && (
            <div className="mt-3 space-y-1.5 rounded-2xl border border-[#FFD43B]/45 bg-[#FFD43B]/10 p-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#FFD43B]">
                <DoorOpen className="h-3.5 w-3.5" />
                <span>Requests to Join Room ({pendingJoinReqs.length})</span>
              </p>
              {pendingJoinReqs.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-black/30 px-2.5 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <img
                      src={req.avatarUrl || "/assets/avatars/avatar-default.jpg"}
                      alt={req.name}
                      className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-[#FFD43B]/60"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-white">
                        {req.name}
                        {req.statsSummary && (
                          <span className="ml-1.5 text-[10px] font-bold text-[#FFD43B]">
                            {req.statsSummary.wins}W · {req.statsSummary.gamesPlayed}G ·{" "}
                            {req.statsSummary.bestStreak}🔥
                          </span>
                        )}
                      </p>
                      {req.note && (
                        <p className="truncate text-[10.5px] font-semibold text-[#E9D5FF]">
                          &ldquo;{req.note}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        send({
                          type: "respond_join_request",
                          requestId: req.id,
                          accept: true
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#12C879] px-2.5 py-1 text-[11px] font-black text-[#052918] active:scale-95"
                    >
                      <Check className="h-3 w-3" />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        send({
                          type: "respond_join_request",
                          requestId: req.id,
                          accept: false
                        })
                      }
                      className="inline-flex items-center justify-center rounded-lg bg-rose-500/25 p-1 text-rose-200 active:scale-95"
                      title="Decline"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-1.5">
            {seated.map((p) => {
              const pAvatarUrl = resolvePlayerAvatarUrl(
                p.id,
                snapshot.viewerId,
                viewerAvatarUrl,
                snapshot.players
              );
              return (
                <div
                  key={p.id}
                  style={{ borderLeftColor: p.color }}
                  className="flex items-center justify-between rounded-2xl border border-[#BD83FF]/20 border-l-4 bg-[#17092E]/95 px-3 py-2.5 shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setInspectedPlayer({
                        playerId: p.id,
                        name: p.name,
                        avatar: p.avatar,
                        avatarUrl: pAvatarUrl,
                        isBot: p.isBot,
                        sessionScore: p.score,
                        sessionWins: p.wins,
                        sessionStreak: p.bestStreak ?? p.winStreak
                      })
                    }
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition active:scale-[0.99]"
                  >
                    <div className="relative h-9 w-9 shrink-0">
                      <img
                        src={pAvatarUrl}
                        alt={p.name}
                        className="h-9 w-9 rounded-full object-cover ring-2"
                        style={{ borderColor: p.color }}
                      />
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#170B2B] text-[10px]">
                        {p.avatar}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-bold">
                        <span>{p.name}</span>
                        {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                        {p.isBot && (
                          <span className="rounded bg-indigo-500/25 px-1.5 py-0.5 text-[10px] text-indigo-300">
                            AI
                          </span>
                        )}
                        {p.id === snapshot.viewerId && (
                          <>
                            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px]">
                              You
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowMyPrefs(true);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-[#FFD43B]/40 bg-[#FFD43B]/15 px-2 py-0.5 text-[10px] font-black text-[#FFD43B] hover:bg-[#FFD43B]/25 active:scale-95"
                            >
                              <Palette className="h-2.5 w-2.5" />
                              Edit Prefs
                            </button>
                          </>
                        )}
                        {!p.isHost && !p.isBot && p.isReady && (
                          <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                            Ready ✓
                          </span>
                        )}
                        {(p.winStreak ?? 0) >= 2 && (
                          <span
                            title={`Best streak: ${p.bestStreak ?? p.winStreak}`}
                            className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300"
                          >
                            <Flame className="h-2.5 w-2.5" />
                            {p.winStreak}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {p.connected ? "Ready" : "Reconnecting..."} · {p.score} pts
                        {p.wins > 0 ? ` · ${p.wins}W` : ""}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1">
                    {!p.isBot && p.id !== snapshot.viewerId && (() => {
                      const isFriend = friendIds.has(p.id);
                      const incoming = incomingByUserId.get(p.id);
                      const isOutgoing = outgoingIds.includes(p.id);
                      if (isFriend) {
                        return (
                          <span
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-300"
                            title="Friends"
                          >
                            <UserCheck className="h-3 w-3" />
                            <span className="hidden sm:inline">Friends</span>
                          </span>
                        );
                      }
                      if (incoming) {
                        return (
                          <button
                            onClick={async () => {
                              await acceptRequest(incoming.id);
                              send({ type: "friend_accept", targetId: p.id });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2 py-1 text-[11px] font-bold text-slate-950 active:scale-95"
                            title="Accept friend request"
                          >
                            <Check className="h-3 w-3" />
                            Accept
                          </button>
                        );
                      }
                      if (isOutgoing) {
                        return (
                          <button
                            onClick={() => void cancelRequest(p.id)}
                            className="rounded-lg bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                            title="Tap to cancel friend request"
                          >
                            Pending
                          </button>
                        );
                      }
                      return (
                        <button
                          onClick={async () => {
                            await sendRequest(p.id);
                            send({ type: "friend_invite", targetId: p.id });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 active:scale-95"
                          title={`Add ${p.name} as friend`}
                        >
                          <UserPlus className="h-3 w-3" />
                          Add
                        </button>
                      );
                    })()}

                    {isHost && p.id !== snapshot.viewerId && (
                      <>
                        {!p.isBot && (
                          <button
                            onClick={() => send({ type: "transfer_host", targetId: p.id })}
                            className="rounded-lg p-1.5 text-xs text-amber-300 hover:bg-white/10"
                            title="Make Host"
                          >
                            <Crown className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() =>
                            p.isBot
                              ? send({ type: "remove_bot", botId: p.id })
                              : send({ type: "kick_player", targetId: p.id })
                          }
                          className="rounded-lg p-1.5 text-xs text-rose-400 hover:bg-white/10"
                          title={p.isBot ? "Remove Bot" : "Kick Player"}
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {spectators.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2 text-xs text-[var(--text-muted)]">
              <Eye className="h-3.5 w-3.5 text-[#BD83FF]" />
              <span className="font-bold">Spectators ({spectators.length}):</span>
              {spectators.map((s) => (
                <span
                  key={s.id}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    s.queuedForNextRound
                      ? "border border-[#19E58B]/50 bg-[#12C879]/15 text-[#19E58B]"
                      : "bg-white/10 text-[#E9D5FF]"
                  }`}
                >
                  <span>{s.avatar}</span>
                  <span>{s.name}</span>
                  {s.queuedForNextRound && (
                    <span className="rounded-full bg-[#19E58B]/20 px-1.5 text-[9px] font-black uppercase text-[#19E58B]">
                      Queued
                    </span>
                  )}
                  {s.id === snapshot.viewerId && seated.length < snapshot.settings.maxPlayers && (
                    <button
                      type="button"
                      onClick={() => send({ type: "toggle_spectator", spectator: false })}
                      className="ml-0.5 rounded-full bg-[#12C879] px-1.5 py-0.5 text-[9px] font-black text-[#052918] active:scale-95"
                    >
                      Take Seat
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}

          {isHost && invitableFriends.length > 0 && (
            <div className="mt-3 border-t border-white/10 pt-2.5">
              <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Add / Invite Friends to Room
              </p>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {invitableFriends.map((f) => {
                  const invited = invitedFriendIds.has(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      disabled={invited}
                      onClick={async () => {
                        const ok = await sendRoomInviteToFriend(
                          loadProfile(),
                          f.id,
                          snapshot.roomCode,
                          snapshot.selectedGame
                        );
                        if (ok || f.id.startsWith("fr_")) {
                          setInvitedFriendIds((prev) => new Set(prev).add(f.id));
                        }
                      }}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${invited
                          ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                          : "border-white/15 bg-black/30 text-white hover:bg-white/10"
                        }`}
                    >
                      <img
                        src={f.avatar}
                        alt={f.username}
                        className="h-4 w-4 rounded-full object-cover"
                      />
                      <span>{f.username}</span>
                      {invited ? (
                        <Check className="h-3 w-3 text-emerald-300" />
                      ) : (
                        <Send className="h-3 w-3 text-[#BD83FF]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <PlayerProfileModal
          target={inspectedPlayer}
          onClose={() => setInspectedPlayer(null)}
        />

        {/* Session Party Leaderboard */}
        {leaderboard.some((p) => p.gamesPlayed > 0) && (
          <section className="glass-panel rounded-3xl p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span>Session Party Leaderboard</span>
            </div>
            <div className="space-y-1">
              {leaderboard.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold">
                    #{idx + 1} {p.avatar} {p.name}
                  </span>
                  <span className="font-mono font-bold text-amber-300">
                    {p.score} pts ({p.wins}W)
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Bottom Start Action (Thumb Zone) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#BD83FF]/25 bg-[#190930]/96 px-4 py-3 shadow-[0_-10px_28px_rgba(0,0,0,0.5)]">
        <div className="mx-auto max-w-md">
          {isHost ? (
            <button
              type="button"
              onClick={() => send({ type: "start_game" })}
              className="gm-create-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-extrabold shadow-xl active:scale-[0.98]"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                Start {activeGameCard.title} ({readyCount}/{seated.length} Ready)
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {me && !me.isSpectator && (
                <button
                  type="button"
                  onClick={() => send({ type: "toggle_ready" })}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-3.5 text-sm font-extrabold shadow-lg transition active:scale-[0.98] ${
                    me.isReady
                      ? "border border-[#19E58B]/60 bg-[#12C879] text-[#052918]"
                      : "gm-create-btn"
                  }`}
                >
                  <Check className="h-4 w-4" />
                  {me.isReady ? "Ready ✓ (Tap to Unready)" : "Tap when Ready"}
                </button>
              )}
              {(!me || me.isSpectator) && (
                <div className="w-full rounded-2xl border border-[#BD83FF]/25 bg-[#230D40] py-3 text-center text-sm font-semibold text-[#D8C9EA]">
                  Waiting for host to start {activeGameCard.title}...
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* My Preferences & Avatar Customizer Modal */}
      {showMyPrefs && (
        <div
          onClick={() => setShowMyPrefs(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/82 sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-[#FFD43B]/35 bg-[#1B0A33] shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[#FFD43B]" />
                <h3 className="font-display text-base font-black text-white">
                  Edit My Preferences ({activeGameCard.title})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMyPrefs(false)}
                className="rounded-full bg-white/10 p-1 text-[#D8C9EA] hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              {/* Identity Preview + Name */}
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3">
                <div className="relative shrink-0">
                  <img
                    src={prefAvatarUrl}
                    alt={prefName}
                    className="h-14 w-14 rounded-full object-cover ring-4"
                    style={{ borderColor: prefColor, boxShadow: `0 0 18px ${prefColor}66` }}
                  />
                  <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#15072A] text-sm">
                    {prefAvatar}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-[#BD83FF]">
                    Display Name
                  </label>
                  <input
                    value={prefName}
                    onChange={(e) => setPrefName(e.target.value)}
                    maxLength={20}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-[#120624] px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-[#FFD43B]"
                  />
                </div>
              </div>

              {/* Player Skin / Accent Colour */}
              <div className="space-y-2 rounded-2xl bg-black/25 p-3">
                <p className="flex items-center gap-1.5 font-black uppercase tracking-wider text-[#FFD43B]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Skin / Accent Colour</span>
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {SKIN_COLOR_OPTIONS.map((c) => {
                    const selected = prefColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setPrefColor(c.hex)}
                        className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[10.5px] font-bold transition ${
                          selected
                            ? "border-[#FFD43B] bg-white/15 text-white shadow"
                            : "border-white/10 bg-[#120624] text-[#D8C9EA]"
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/40"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="truncate">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Avatar Portrait & Emoji */}
              <div className="space-y-2 rounded-2xl bg-black/25 p-3">
                <p className="font-black uppercase tracking-wider text-[#BD83FF]">
                  Portrait &amp; Badge Avatar
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {PORTRAIT_AVATARS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setPrefAvatarUrl(a.url)}
                      className={`shrink-0 rounded-xl border p-1 transition ${
                        prefAvatarUrl === a.url
                          ? "border-[#FFD43B] bg-[#FFD43B]/20"
                          : "border-white/10 bg-[#120624]"
                      }`}
                    >
                      <img
                        src={a.url}
                        alt={a.label}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setPrefAvatar(em)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base ${
                        prefAvatar === em
                          ? "border-[#FFD43B] bg-[#FFD43B]/25"
                          : "border-white/10 bg-[#120624]"
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              {/* Board / Arena Theme for Current Game */}
              <div className="space-y-2 rounded-2xl bg-black/25 p-3">
                <div className="flex items-center justify-between">
                  <p className="font-black uppercase tracking-wider text-[#38BDF8]">
                    {activeGameCard.title} Arena Theme
                  </p>
                  {!isHost && (
                    <span className="text-[10px] text-[#D8C9EA]/70">Saved to Profile</span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {BOARD_THEMES.map((t) => {
                    const active = prefBoardTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPrefBoardTheme(t.id)}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                          active
                            ? "border-[#38BDF8] bg-[#0B2D48] text-white"
                            : "border-white/10 bg-[#120624] text-[#D8C9EA]"
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full ring-1 ring-white/40"
                          style={{
                            background: `linear-gradient(135deg, ${t.previewSwatch[0]}, ${t.previewSwatch[2]})`
                          }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-extrabold">{t.name}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Game-Specific Finish / Terrain Preferences */}
              {(snapshot.selectedGame === "carrom" ||
                snapshot.selectedGame === "pocket-tanks" ||
                snapshot.selectedGame === "tank-ultra") && (
                <div className="space-y-2 rounded-2xl bg-black/25 p-3">
                  {snapshot.selectedGame === "carrom" && (
                    <>
                      <p className="font-black uppercase tracking-wider text-[#FFD43B]">
                        Carrom Board Surface Finish
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {CARROM_PALETTES.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setPrefCarromStyle(s.id as CarromStylePref)}
                            className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-[10.5px] font-bold ${
                              prefCarromStyle === s.id
                                ? "border-[#FFD43B] bg-white/15 text-white"
                                : "border-white/10 bg-[#120624] text-[#D8C9EA]"
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/40"
                              style={{ background: s.swatch }}
                            />
                            <span className="truncate">{s.label}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {(snapshot.selectedGame === "pocket-tanks" ||
                    snapshot.selectedGame === "tank-ultra") && (
                    <>
                      <p className="font-black uppercase tracking-wider text-[#FFD43B]">
                        Preferred Tank Terrain World
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { id: "classic_hills", label: "1. Classic Hills" },
                          { id: "desert_dunes", label: "2. Desert Dunes" },
                          { id: "lunar_craters", label: "3. Lunar Craters" },
                          { id: "ice_world", label: "4. Ice World" },
                          { id: "lava_land", label: "5. Lava Land" }
                        ].map((tr) => (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() => setPrefTankTerrain(tr.id as TankTerrainPref)}
                            className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold ${
                              prefTankTerrain === tr.id
                                ? "border-[#FFD43B] bg-white/15 text-white"
                                : "border-white/10 bg-[#120624] text-[#D8C9EA]"
                            }`}
                          >
                            {tr.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Sound & Haptics */}
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/25 p-3">
                <button
                  type="button"
                  onClick={() => setPrefSound((v) => !v)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold ${
                    prefSound
                      ? "border-[#19E58B]/50 bg-[#19E58B]/15 text-[#19E58B]"
                      : "border-white/10 bg-[#120624] text-[#D8C9EA]"
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{prefSound ? "Sound ON" : "Sound OFF"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrefHaptics((v) => !v)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold ${
                    prefHaptics
                      ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]"
                      : "border-white/10 bg-[#120624] text-[#D8C9EA]"
                  }`}
                >
                  <Vibrate className="h-3.5 w-3.5" />
                  <span>{prefHaptics ? "Haptics ON" : "Haptics OFF"}</span>
                </button>
              </div>
            </div>

            <div className="border-t border-white/10 bg-[#15072A] p-3">
              <button
                type="button"
                onClick={handleSaveMyPrefs}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF9E24] via-[#FFD43B] to-[#F59E0B] py-3 text-sm font-black text-[#170B2B] shadow-lg active:scale-[0.98]"
              >
                <Check className="h-4 w-4" />
                <span>Save &amp; Apply My Preferences</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* All Games Picker Modal ("More" button beside selected game) */}
      {showGamePicker && (
        <div
          onClick={() => setShowGamePicker(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/82 sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[84dvh] w-full max-w-lg flex-col rounded-t-[28px] border border-[#BD83FF]/35 bg-[#1F0B3A] p-4 shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-center justify-between pb-3">
              <div>
                <h3 className="font-display text-lg font-black text-white">
                  {isHost ? "Switch Lobby Game" : "Tap Any Game to Suggest"}
                </h3>
                <p className="text-xs text-[#D8C9EA]">
                  Pick from all {DASHBOARD_GAMES.length} multiplayer games
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGamePicker(false)}
                className="rounded-full bg-white/10 p-1.5 text-[#D8C9EA] hover:bg-white/20"
                aria-label="Close game picker"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative mb-2.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#BD83FF]" />
              <input
                type="text"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Search games..."
                className="w-full rounded-xl border border-[#BD83FF]/30 bg-[#170B2B] py-1.5 pl-8 pr-3 text-xs font-semibold text-white outline-none focus:border-[#FFD43B]"
              />
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPickerFolder("all")}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-extrabold transition ${
                  pickerFolder === "all"
                    ? "border-[#FFD43B] bg-[#942EFF] text-white"
                    : "border-white/15 bg-[#2B114D] text-[#D8C9EA]"
                }`}
              >
                All ({DASHBOARD_GAMES.length})
              </button>
              {GAME_COLLECTIONS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setPickerFolder(col.id)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-extrabold transition ${
                    pickerFolder === col.id
                      ? "border-[#FFD43B] bg-[#942EFF] text-white"
                      : "border-white/15 bg-[#2B114D] text-[#D8C9EA]"
                  }`}
                >
                  {col.emoji} {col.title}
                </button>
              ))}
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
              {(pickerFolder === "all"
                ? DASHBOARD_GAMES
                : getGamesByIds(
                    GAME_COLLECTIONS.find((c) => c.id === pickerFolder)?.gameIds ?? []
                  )
              )
                .filter((g) => {
                  const q = pickerQuery.trim().toLowerCase();
                  return (
                    !q ||
                    g.title.toLowerCase().includes(q) ||
                    g.subtitle.toLowerCase().includes(q) ||
                    g.id.includes(q)
                  );
                })
                .map((g) => {
                const active = snapshot.selectedGame === g.id;
                const info = GAME_CARDS.find((c) => c.id === g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      if (isHost) {
                        send({ type: "select_game", game: g.id });
                      } else if (!active) {
                        send({ type: "suggest_game", game: g.id });
                      }
                      setShowGamePicker(false);
                    }}
                    className={`relative flex flex-col items-start rounded-2xl border p-2.5 text-left transition active:scale-95 ${
                      g.theme
                    } ${
                      active
                        ? "border-[#FFD43B] ring-2 ring-[#FFD43B]/75 shadow-xl"
                        : "border-white/25 opacity-92 hover:opacity-100"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <img
                        src={g.image}
                        alt={g.title}
                        className="h-10 w-10 rounded-xl border border-white/50 object-cover shadow"
                      />
                      {active ? (
                        <span className="rounded-full bg-[#FFD43B] px-2 py-0.5 text-[10px] font-black text-[#170B2B]">
                          Active ✓
                        </span>
                      ) : (
                        <span className="text-base">{info?.icon}</span>
                      )}
                    </div>
                    <span className="mt-2 font-display text-sm font-black text-white">
                      {g.title}
                    </span>
                    <span className="line-clamp-1 text-[10px] font-semibold text-white/85">
                      {g.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Game Rules & Room Settings Drawer */}
      {showCustomizer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-4">
          <div className="glass-panel max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-t-3xl p-4 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-base font-bold">
                Room & {snapshot.selectedGame.toUpperCase()} Game Settings
              </h3>
              <button
                onClick={() => setShowCustomizer(false)}
                className="rounded-full p-1 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!isHost && (
              <p className="mb-3 rounded-xl bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                View-only: Only the room host can modify rules.
              </p>
            )}

            <div className="space-y-4 text-xs">
              {/* Shared Room Settings */}
              <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Shared Room Settings
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span>Max Seats ({snapshot.settings.maxPlayers})</span>
                    <input
                      type="range"
                      min={2}
                      max={20}
                      disabled={!isHost}
                      value={snapshot.settings.maxPlayers}
                      onChange={(e) =>
                        send({
                          type: "update_room_settings",
                          settings: { maxPlayers: Number(e.target.value) }
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[3, 6, 8, 12, 20].map((count) => (
                      <button
                        key={count}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_room_settings",
                            settings: { maxPlayers: count }
                          })
                        }
                        className={`rounded-lg py-1 font-bold ${snapshot.settings.maxPlayers === count
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block pb-1">Turn Timer</span>
                  <div className="flex gap-1">
                    {TIMER_OPTIONS.map((t) => (
                      <button
                        key={t}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_room_settings",
                            settings: { turnTimerSeconds: t }
                          })
                        }
                        className={`flex-1 rounded-lg py-1.5 font-bold ${snapshot.settings.turnTimerSeconds === t
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        {t === 0 ? "∞" : `${t}s`}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between">
                  <span>Allow Spectators</span>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={snapshot.settings.allowSpectators}
                    onChange={(e) =>
                      send({
                        type: "update_room_settings",
                        settings: { allowSpectators: e.target.checked }
                      })
                    }
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span>Auto-Bot Takeover on Disconnect</span>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={snapshot.settings.autoBotOnDisconnect}
                    onChange={(e) =>
                      send({
                        type: "update_room_settings",
                        settings: { autoBotOnDisconnect: e.target.checked }
                      })
                    }
                  />
                </label>
              </div>

              {/* UNO Customizations */}
              {snapshot.selectedGame === "uno" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    UNO House Rules
                  </p>
                  <div className="flex items-center justify-between">
                    <span>Starting Hand ({unoCfg.startingHandSize})</span>
                    <input
                      type="range"
                      min={5}
                      max={10}
                      disabled={!isHost}
                      value={unoCfg.startingHandSize}
                      onChange={(e) =>
                        updateUno({ startingHandSize: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <span className="block pb-1">Draw Stacking</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(["off", "standard", "chaos"] as const).map((m) => (
                        <button
                          key={m}
                          disabled={!isHost}
                          onClick={() => updateUno({ stacking: m })}
                          className={`rounded-lg py-1.5 font-bold capitalize ${unoCfg.stacking === m
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Draw Rule</span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        disabled={!isHost}
                        onClick={() => updateUno({ drawRule: "draw_one" })}
                        className={`rounded-lg py-1.5 font-bold ${unoCfg.drawRule === "draw_one"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Draw 1
                      </button>
                      <button
                        disabled={!isHost}
                        onClick={() => updateUno({ drawRule: "draw_until_playable" })}
                        className={`rounded-lg py-1.5 font-bold ${unoCfg.drawRule === "draw_until_playable"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Draw Until Playable
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Match Format</span>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: "single_round", label: "Single" },
                        { id: "points_200", label: "200 Pts" },
                        { id: "points_500", label: "500 Pts" }
                      ].map((f) => (
                        <button
                          key={f.id}
                          disabled={!isHost}
                          onClick={() =>
                            updateUno({ matchFormat: f.id as UnoConfig["matchFormat"] })
                          }
                          className={`rounded-lg py-1.5 font-bold ${unoCfg.matchFormat === f.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>7-0 Rule (7 Swaps, 0 Rotates)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={unoCfg.sevenZeroRule}
                      onChange={(e) => updateUno({ sevenZeroRule: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Jump-In (Play Exact Duplicate)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={unoCfg.jumpInRule}
                      onChange={(e) => updateUno({ jumpInRule: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Chaos Cards (Discard All, Targeted +2)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={unoCfg.chaosCards}
                      onChange={(e) => updateUno({ chaosCards: e.target.checked })}
                    />
                  </label>
                </div>
              )}

              {/* Wordle Customizations */}
              {snapshot.selectedGame === "wordle" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Wordle Settings
                  </p>
                  <div>
                    <span className="block pb-1">Game Mode</span>
                    <div className="grid grid-cols-2 gap-1">
                      {[
                        { id: "race", label: "Group Race" },
                        { id: "royale", label: "Battle Royale" },
                        { id: "coop", label: "Turn Co-op" },
                        { id: "custom_setter", label: "Custom Setter" }
                      ].map((m) => (
                        <button
                          key={m.id}
                          disabled={!isHost}
                          onClick={() =>
                            updateWordle({ mode: m.id as WordleConfig["mode"] })
                          }
                          className={`rounded-lg py-1.5 font-bold ${wordleCfg.mode === m.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Word Length</span>
                    <div className="grid grid-cols-4 gap-1">
                      {([4, 5, 6, 7] as const).map((len) => (
                        <button
                          key={len}
                          disabled={!isHost}
                          onClick={() => updateWordle({ wordLength: len })}
                          className={`rounded-lg py-1.5 font-bold ${wordleCfg.wordLength === len
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Max Rows ({wordleCfg.maxGuesses})</span>
                    <input
                      type="range"
                      min={4}
                      max={8}
                      disabled={!isHost}
                      value={wordleCfg.maxGuesses}
                      onChange={(e) =>
                        updateWordle({ maxGuesses: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <span className="block pb-1">Series</span>
                    <div className="grid grid-cols-3 gap-1">
                      {[1, 3, 5].map((n) => (
                        <button
                          key={n}
                          disabled={!isHost}
                          onClick={() => updateWordle({ bestOf: n })}
                          className={`rounded-lg py-1.5 font-bold ${wordleCfg.bestOf === n
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          Best of {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Hard Mode (Must Reuse Hints)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={wordleCfg.hardMode}
                      onChange={(e) => updateWordle({ hardMode: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Blind Mode (Hide Keyboard Colors)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={wordleCfg.blindMode}
                      onChange={(e) => updateWordle({ blindMode: e.target.checked })}
                    />
                  </label>
                </div>
              )}

              {/* Poker Customizations */}
              {snapshot.selectedGame === "poker" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Poker Table Rules
                  </p>
                  <div>
                    <span className="block pb-1">Variant</span>
                    <div className="grid grid-cols-2 gap-1">
                      {[
                        { id: "nlhe", label: "NL Hold'em" },
                        { id: "plhe", label: "PL Hold'em" },
                        { id: "flhe", label: "Fixed Hold'em" },
                        { id: "plo", label: "Omaha (PLO)" },
                        { id: "short_deck", label: "Short Deck 6+" }
                      ].map((vOpt) => (
                        <button
                          key={vOpt.id}
                          disabled={!isHost}
                          onClick={() =>
                            updatePoker({ variant: vOpt.id as PokerConfig["variant"] })
                          }
                          className={`rounded-lg py-1.5 font-bold ${pokerCfg.variant === vOpt.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {vOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Format</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(["cash", "tournament"] as const).map((fmt) => (
                        <button
                          key={fmt}
                          disabled={!isHost}
                          onClick={() => updatePoker({ format: fmt })}
                          className={`rounded-lg py-1.5 font-bold capitalize ${pokerCfg.format === fmt
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <label>
                      <span className="block text-[10px] text-[var(--text-muted)]">Stack</span>
                      <input
                        type="number"
                        min={100}
                        step={100}
                        disabled={!isHost}
                        value={pokerCfg.startingStack}
                        onChange={(e) =>
                          updatePoker({ startingStack: Math.max(100, Number(e.target.value)) })
                        }
                        className="mt-0.5 w-full rounded-lg bg-black/30 px-2 py-1"
                      />
                    </label>
                    <label>
                      <span className="block text-[10px] text-[var(--text-muted)]">SB / BB</span>
                      <select
                        disabled={!isHost}
                        value={pokerCfg.bigBlind}
                        onChange={(e) => {
                          const bb = Number(e.target.value);
                          updatePoker({ smallBlind: Math.floor(bb / 2), bigBlind: bb });
                        }}
                        className="mt-0.5 w-full rounded-lg bg-black/30 px-2 py-1"
                      >
                        {[10, 20, 50, 100].map((bb) => (
                          <option key={bb} value={bb}>
                            {bb / 2}/{bb}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span className="block text-[10px] text-[var(--text-muted)]">Ante</span>
                      <input
                        type="number"
                        min={0}
                        step={5}
                        disabled={!isHost}
                        value={pokerCfg.ante}
                        onChange={(e) =>
                          updatePoker({ ante: Math.max(0, Number(e.target.value)) })
                        }
                        className="mt-0.5 w-full rounded-lg bg-black/30 px-2 py-1"
                      />
                    </label>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>UTG Straddle</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={pokerCfg.straddle}
                      onChange={(e) => updatePoker({ straddle: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Run It Twice (All-In)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={pokerCfg.runItTwice}
                      onChange={(e) => updatePoker({ runItTwice: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Rabbit Hunting</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={pokerCfg.rabbitHunting}
                      onChange={(e) => updatePoker({ rabbitHunting: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Beginner Hand Strength Aid</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={pokerCfg.showHandStrengthAid}
                      onChange={(e) =>
                        updatePoker({ showHandStrengthAid: e.target.checked })
                      }
                    />
                  </label>
                </div>
              )}

              {/* Ludo Customizations */}
              {snapshot.selectedGame === "ludo" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Ludo Rules (2–5 Players)
                  </p>
                  <div>
                    <span className="block pb-1">Gotis Per Player</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([2, 3, 4] as const).map((n) => (
                        <button
                          key={n}
                          disabled={!isHost}
                          onClick={() => updateLudo({ tokensPerPlayer: n })}
                          className={`rounded-lg py-1.5 font-bold ${ludoCfg.tokensPerPlayer === n
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {n} Gotis
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Spawn From Yard</span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        disabled={!isHost}
                        onClick={() => updateLudo({ spawnRolls: "six_only" })}
                        className={`rounded-lg py-1.5 font-bold ${ludoCfg.spawnRolls === "six_only"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Roll 6 Only
                      </button>
                      <button
                        disabled={!isHost}
                        onClick={() => updateLudo({ spawnRolls: "one_or_six" })}
                        className={`rounded-lg py-1.5 font-bold ${ludoCfg.spawnRolls === "one_or_six"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Roll 1 or 6
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Win Condition</span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        disabled={!isHost}
                        onClick={() => updateLudo({ winCondition: "all_home" })}
                        className={`rounded-lg py-1.5 font-bold ${ludoCfg.winCondition === "all_home"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        All Gotis Home
                      </button>
                      <button
                        disabled={!isHost}
                        onClick={() => updateLudo({ winCondition: "first_one_home" })}
                        className={`rounded-lg py-1.5 font-bold ${ludoCfg.winCondition === "first_one_home"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Quick (1st Home)
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Match Format</span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        disabled={!isHost}
                        onClick={() => updateLudo({ matchFormat: "single" })}
                        className={`rounded-lg py-1.5 font-bold ${ludoCfg.matchFormat === "single"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Single Match
                      </button>
                      <button
                        disabled={!isHost}
                        onClick={() => updateLudo({ matchFormat: "best_of_3" })}
                        className={`rounded-lg py-1.5 font-bold ${ludoCfg.matchFormat === "best_of_3"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Best of 3
                      </button>
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Star Safe Zones</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={ludoCfg.safeZones}
                      onChange={(e) => updateLudo({ safeZones: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Bonus Roll on Capture</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={ludoCfg.captureBonusRoll}
                      onChange={(e) => updateLudo({ captureBonusRoll: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Bonus Roll on Home Finish</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={ludoCfg.homeBonusRoll}
                      onChange={(e) => updateLudo({ homeBonusRoll: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Three 6s Penalty (Forfeit Turn)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={ludoCfg.threeSixesPenalty}
                      onChange={(e) => updateLudo({ threeSixesPenalty: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Exact Roll Required to Finish</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={ludoCfg.exactRollFinish}
                      onChange={(e) => updateLudo({ exactRollFinish: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Paired Gotis Safe (2+ Together)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={ludoCfg.blockPairs}
                      onChange={(e) => updateLudo({ blockPairs: e.target.checked })}
                    />
                  </label>
                  <div className="pt-1">
                    <span className="block pb-1 text-[10px] text-[var(--text-muted)]">
                      Colorblind-Safe Goti Colors & Symbols (2–5P):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {GOTI_PALETTE.map((g) => (
                        <span
                          key={g.index}
                          style={{ backgroundColor: g.fill, color: g.textOnFill }}
                          className="rounded-full px-2 py-0.5 text-[10px] font-black"
                        >
                          {g.symbol} P{g.index + 1} {g.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Snakes & Ladders Customizations */}
              {snapshot.selectedGame === "snakes" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Snakes & Ladders Rules (2–5 Players)
                  </p>
                  <div>
                    <span className="block pb-1">Board Size</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([64, 100, 121] as const).map((sz) => (
                        <button
                          key={sz}
                          disabled={!isHost}
                          onClick={() => updateSnakes({ boardSize: sz })}
                          className={`rounded-lg py-1.5 font-bold ${snakesCfg.boardSize === sz
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {sz} ({Math.round(Math.sqrt(sz))}×{Math.round(Math.sqrt(sz))})
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Finish Rule</span>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: "bounce_back", label: "Bounce" },
                        { id: "exact", label: "Exact" },
                        { id: "overshoot_wins", label: "Any ≥ End" }
                      ].map((f) => (
                        <button
                          key={f.id}
                          disabled={!isHost}
                          onClick={() =>
                            updateSnakes({
                              exactFinish: f.id as SnakesConfig["exactFinish"]
                            })
                          }
                          className={`rounded-lg py-1.5 font-bold ${snakesCfg.exactFinish === f.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Start Rule</span>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: "any", label: "Any Roll" },
                        { id: "six_to_start", label: "6 to Start" },
                        { id: "one_or_six", label: "1 or 6" }
                      ].map((s) => (
                        <button
                          key={s.id}
                          disabled={!isHost}
                          onClick={() =>
                            updateSnakes({
                              startRule: s.id as SnakesConfig["startRule"]
                            })
                          }
                          className={`rounded-lg py-1.5 font-bold ${snakesCfg.startRule === s.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Player Collision</span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        disabled={!isHost}
                        onClick={() => updateSnakes({ collisionRule: "none" })}
                        className={`rounded-lg py-1.5 font-bold ${snakesCfg.collisionRule === "none"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Share Square
                      </button>
                      <button
                        disabled={!isHost}
                        onClick={() => updateSnakes({ collisionRule: "bump_back" })}
                        className={`rounded-lg py-1.5 font-bold ${snakesCfg.collisionRule === "bump_back"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Bump Opponent (-5)
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Match Format</span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        disabled={!isHost}
                        onClick={() => updateSnakes({ matchFormat: "single" })}
                        className={`rounded-lg py-1.5 font-bold ${snakesCfg.matchFormat === "single"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Single Match
                      </button>
                      <button
                        disabled={!isHost}
                        onClick={() => updateSnakes({ matchFormat: "best_of_3" })}
                        className={`rounded-lg py-1.5 font-bold ${snakesCfg.matchFormat === "best_of_3"
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                          }`}
                      >
                        Best of 3
                      </button>
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Bonus Roll on 6</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={snakesCfg.sixBonusRoll}
                      onChange={(e) => updateSnakes({ sixBonusRoll: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Bonus Roll on Ladder</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={snakesCfg.ladderBonusRoll}
                      onChange={(e) => updateSnakes({ ladderBonusRoll: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Three 6s Penalty</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={snakesCfg.threeSixesPenalty}
                      onChange={(e) => updateSnakes({ threeSixesPenalty: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Power Tiles (⚡ +3 & 🛡 Shield)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={snakesCfg.powerTiles}
                      onChange={(e) => updateSnakes({ powerTiles: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Randomize Snakes & Ladders</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={snakesCfg.randomizeBoard}
                      onChange={(e) => updateSnakes({ randomizeBoard: e.target.checked })}
                    />
                  </label>
                  <div className="pt-1">
                    <span className="block pb-1 text-[10px] text-[var(--text-muted)]">
                      Colorblind-Safe Goti Colors & Symbols (2–5P):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {GOTI_PALETTE.map((g) => (
                        <span
                          key={g.index}
                          style={{ backgroundColor: g.fill, color: g.textOnFill }}
                          className="rounded-full px-2 py-0.5 text-[10px] font-black"
                        >
                          {g.symbol} P{g.index + 1} {g.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Scribble Customizations */}
              {snapshot.selectedGame === "scribble" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Scribble Party Rules
                  </p>
                  <div>
                    <span className="block pb-1">Rounds</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([1, 2, 3] as const).map((r) => (
                        <button
                          key={r}
                          disabled={!isHost}
                          onClick={() => updateScribble({ rounds: r })}
                          className={`rounded-lg py-1.5 font-bold ${scribbleCfg.rounds === r
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {r} Round{r > 1 ? "s" : ""}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Word Category</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(["all", "animals", "food", "objects", "nature", "fun"] as const).map(
                        (cat) => (
                          <button
                            key={cat}
                            disabled={!isHost}
                            onClick={() => updateScribble({ wordCategory: cat })}
                            className={`rounded-lg py-1.5 font-bold capitalize ${scribbleCfg.wordCategory === cat
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                              }`}
                          >
                            {cat}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Difficulty</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(["easy", "medium", "hard"] as const).map((diff) => (
                        <button
                          key={diff}
                          disabled={!isHost}
                          onClick={() => updateScribble({ wordDifficulty: diff })}
                          className={`rounded-lg py-1.5 font-bold capitalize ${scribbleCfg.wordDifficulty === diff
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {diff}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Progressive Letter Hints</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={scribbleCfg.hintsEnabled}
                      onChange={(e) =>
                        updateScribble({ hintsEnabled: e.target.checked })
                      }
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Allow Custom Words</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={scribbleCfg.customWordAllowed}
                      onChange={(e) =>
                        updateScribble({ customWordAllowed: e.target.checked })
                      }
                    />
                  </label>
                </div>
              )}

              {/* Crossword Customizations */}
              {snapshot.selectedGame === "crossword" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Crossword Rules
                  </p>
                  <div>
                    <span className="block pb-1">Multiplayer Mode</span>
                    <div className="grid grid-cols-2 gap-1">
                      {[
                        { id: "claim", label: "Claim Words" },
                        { id: "race", label: "Speed Race" },
                        { id: "coop", label: "Team Co-op" },
                        { id: "duel", label: "Turn Duel" }
                      ].map((m) => (
                        <button
                          key={m.id}
                          disabled={!isHost}
                          onClick={() =>
                            updateCrossword({ mode: m.id as CrosswordConfig["mode"] })
                          }
                          className={`rounded-lg py-1.5 font-bold ${crosswordCfg.mode === m.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Grid Size</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([5, 7, 9] as const).map((sz) => (
                        <button
                          key={sz}
                          disabled={!isHost}
                          onClick={() => updateCrossword({ gridSize: sz })}
                          className={`rounded-lg py-1.5 font-bold ${crosswordCfg.gridSize === sz
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {sz}×{sz} {sz === 5 ? "Mini" : sz === 7 ? "Std" : "Big"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Theme Pack</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(["all", "general", "tech", "pop", "food", "science"] as const).map(
                        (th) => (
                          <button
                            key={th}
                            disabled={!isHost}
                            onClick={() => updateCrossword({ theme: th })}
                            className={`rounded-lg py-1.5 font-bold capitalize ${crosswordCfg.theme === th
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                              }`}
                          >
                            {th}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block pb-1">Series</span>
                      <div className="grid grid-cols-2 gap-1">
                        {([1, 3] as const).map((n) => (
                          <button
                            key={n}
                            disabled={!isHost}
                            onClick={() => updateCrossword({ bestOf: n })}
                            className={`rounded-lg py-1.5 font-bold ${crosswordCfg.bestOf === n
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                              }`}
                          >
                            Bo{n}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block pb-1">Hints</span>
                      <div className="grid grid-cols-3 gap-1">
                        {([0, 3, 5] as const).map((h) => (
                          <button
                            key={h}
                            disabled={!isHost}
                            onClick={() => updateCrossword({ hintsAllowed: h })}
                            className={`rounded-lg py-1.5 font-bold ${crosswordCfg.hintsAllowed === h
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                              }`}
                          >
                            {h}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Auto-Lock Completed Words</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={crosswordCfg.autoCheck}
                      onChange={(e) =>
                        updateCrossword({ autoCheck: e.target.checked })
                      }
                    />
                  </label>
                </div>
              )}

              {/* NYT Crossplay Customizations */}
              {snapshot.selectedGame === "crossplay" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    NYT Crossplay Rules
                  </p>
                  <div>
                    <span className="block pb-1">Board Size</span>
                    <div className="grid grid-cols-2 gap-1">
                      {[
                        { sz: 15 as const, label: "15×15 Authentic" },
                        { sz: 11 as const, label: "11×11 Quick Blitz" }
                      ].map((opt) => (
                        <button
                          key={opt.sz}
                          disabled={!isHost}
                          onClick={() => updateCrossplay({ boardSize: opt.sz })}
                          className={`rounded-lg py-1.5 font-bold ${crossplayCfg.boardSize === opt.sz
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Dictionary</span>
                    <div className="grid grid-cols-2 gap-1">
                      {[
                        { id: "standard" as const, label: "Standard Words" },
                        { id: "casual" as const, label: "Casual (Any 2+)" }
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          disabled={!isHost}
                          onClick={() => updateCrossplay({ dictionaryMode: opt.id })}
                          className={`rounded-lg py-1.5 font-bold ${crossplayCfg.dictionaryMode === opt.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">7-Tile Sweep Bonus</span>
                    <div className="grid grid-cols-2 gap-1">
                      {[40, 50].map((pts) => (
                        <button
                          key={pts}
                          disabled={!isHost}
                          onClick={() => updateCrossplay({ sweepBonus: pts })}
                          className={`rounded-lg py-1.5 font-bold ${crossplayCfg.sweepBonus === pts
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                            }`}
                        >
                          +{pts} pts {pts === 40 ? "(NYT)" : ""}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Show Live Word & Score Preview</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={crossplayCfg.showScorePreview}
                      onChange={(e) =>
                        updateCrossplay({ showScorePreview: e.target.checked })
                      }
                    />
                  </label>
                </div>
              )}

              {/* Imposter Customizations */}
              {snapshot.selectedGame === "imposter" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Imposter Rules
                  </p>
                  <div>
                    <span className="block pb-1">Game Mode Variant</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: "hint", label: "Hint (Category)" },
                          { id: "blind", label: "Blind (No Hint)" },
                          { id: "question", label: "Question Mode" },
                          { id: "image", label: "Image Mode" }
                        ] as const
                      ).map((v) => (
                        <button
                          key={v.id}
                          disabled={!isHost}
                          onClick={() => updateImposter({ variant: v.id })}
                          className={`rounded-lg py-1.5 font-bold ${
                            imposterCfg.variant === v.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Category</span>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          "all",
                          "food",
                          "movies",
                          "sports",
                          "places",
                          "celebrities",
                          "animals"
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat}
                          disabled={!isHost}
                          onClick={() => updateImposter({ category: cat })}
                          className={`rounded-lg py-1 font-bold capitalize ${
                            imposterCfg.category === cat
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block pb-1">Imposters</span>
                      <div className="grid grid-cols-3 gap-1">
                        {([1, 2, 3] as const).map((cnt) => (
                          <button
                            key={cnt}
                            disabled={!isHost}
                            onClick={() => updateImposter({ imposterCount: cnt })}
                            className={`rounded-lg py-1 font-bold ${
                              imposterCfg.imposterCount === cnt
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block pb-1">Clue Rounds</span>
                      <div className="grid grid-cols-3 gap-1">
                        {([1, 2, 3] as const).map((rnd) => (
                          <button
                            key={rnd}
                            disabled={!isHost}
                            onClick={() => updateImposter({ clueRounds: rnd })}
                            className={`rounded-lg py-1 font-bold ${
                              imposterCfg.clueRounds === rnd
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {rnd}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block pb-1">Discussion Timer</span>
                      <div className="grid grid-cols-4 gap-1">
                        {([30, 60, 90, 120] as const).map((sec) => (
                          <button
                            key={sec}
                            disabled={!isHost}
                            onClick={() => updateImposter({ discussionSeconds: sec })}
                            className={`rounded-lg py-1 font-bold ${
                              imposterCfg.discussionSeconds === sec
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block pb-1">Difficulty</span>
                      <div className="grid grid-cols-3 gap-1">
                        {(["easy", "medium", "hard"] as const).map((diff) => (
                          <button
                            key={diff}
                            disabled={!isHost}
                            onClick={() => updateImposter({ difficulty: diff })}
                            className={`rounded-lg py-1 font-bold capitalize ${
                              imposterCfg.difficulty === diff
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {diff}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Voting Privacy</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(["public", "anonymous"] as const).map((vm) => (
                        <button
                          key={vm}
                          disabled={!isHost}
                          onClick={() => updateImposter({ votingMode: vm })}
                          className={`rounded-lg py-1 font-bold capitalize ${
                            imposterCfg.votingMode === vm
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                          }`}
                        >
                          {vm}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Final Word-Guess Chance</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={imposterCfg.finalGuessEnabled}
                      onChange={(e) =>
                        updateImposter({ finalGuessEnabled: e.target.checked })
                      }
                    />
                  </label>
                  <div>
                    <span className="block pb-1">
                      Custom Words Pack ({imposterCfg.customWords?.length ?? 0} words)
                    </span>
                    <input
                      type="text"
                      disabled={!isHost}
                      defaultValue={(imposterCfg.customWords ?? []).join(", ")}
                      key={`imp_cw_${(imposterCfg.customWords ?? []).join(",")}`}
                      placeholder="Optional comma-separated (e.g. Biryani, Goa, Cricket)"
                      onBlur={(e) => {
                        const list = e.target.value
                          .split(/[,\n]+/)
                          .map((s) => s.trim().slice(0, 32))
                          .filter((s) => s.length >= 2)
                          .slice(0, 24);
                        updateImposter({ customWords: list });
                      }}
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
              )}

              {/* Spyfall Customizations */}
              {snapshot.selectedGame === "spyfall" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Spyfall Rules
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block pb-1">Spies</span>
                      <div className="grid grid-cols-2 gap-1">
                        {([1, 2] as const).map((cnt) => (
                          <button
                            key={cnt}
                            disabled={!isHost}
                            onClick={() => updateSpyfall({ spyCount: cnt })}
                            className={`rounded-lg py-1 font-bold ${
                              spyfallCfg.spyCount === cnt
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {cnt} Spy{cnt > 1 ? "s" : ""}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block pb-1">Round Timer</span>
                      <div className="grid grid-cols-3 gap-1">
                        {([3, 5, 8] as const).map((mins) => (
                          <button
                            key={mins}
                            disabled={!isHost}
                            onClick={() => updateSpyfall({ durationMinutes: mins })}
                            className={`rounded-lg py-1 font-bold ${
                              spyfallCfg.durationMinutes === mins
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {mins}m
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Location Pack</span>
                    <div className="grid grid-cols-4 gap-1">
                      {(["all", "travel", "city", "adventure"] as const).map((pack) => (
                        <button
                          key={pack}
                          disabled={!isHost}
                          onClick={() => updateSpyfall({ pack })}
                          className={`rounded-lg py-1 font-bold capitalize ${
                            spyfallCfg.pack === pack
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                          }`}
                        >
                          {pack}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Location Role Hints</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={spyfallCfg.locationHints}
                      onChange={(e) =>
                        updateSpyfall({ locationHints: e.target.checked })
                      }
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Caught Spy Final Guess</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={spyfallCfg.finalSpyGuess}
                      onChange={(e) =>
                        updateSpyfall({ finalSpyGuess: e.target.checked })
                      }
                    />
                  </label>
                  <div>
                    <span className="block pb-1">
                      Custom Locations ({spyfallCfg.customLocations?.length ?? 0} added)
                    </span>
                    <input
                      type="text"
                      disabled={!isHost}
                      defaultValue={(spyfallCfg.customLocations ?? []).join(", ")}
                      key={`spy_cl_${(spyfallCfg.customLocations ?? []).join(",")}`}
                      placeholder="Optional comma-separated (e.g. Rooftop Cafe, Hostel)"
                      onBlur={(e) => {
                        const list = e.target.value
                          .split(/[,\n]+/)
                          .map((s) => s.trim().slice(0, 32))
                          .filter((s) => s.length >= 2)
                          .slice(0, 16);
                        updateSpyfall({ customLocations: list });
                      }}
                      className="w-full rounded-xl border border-white/15 bg-black/35 px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
              )}

              {/* Werewolf Customizations */}
              {snapshot.selectedGame === "werewolf" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Werewolf Rules
                  </p>
                  <div>
                    <span className="block pb-1">Experience Mode</span>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: "classic", label: "Classic Village (4–20)" },
                          { id: "one_night", label: "One Night (3–10)" }
                        ] as const
                      ).map((v) => (
                        <button
                          key={v.id}
                          disabled={!isHost}
                          onClick={() => updateWerewolf({ variant: v.id })}
                          className={`rounded-lg py-1.5 font-bold ${
                            werewolfCfg.variant === v.id
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block pb-1">Night Timer</span>
                      <div className="grid grid-cols-3 gap-1">
                        {([25, 35, 45] as const).map((sec) => (
                          <button
                            key={sec}
                            disabled={!isHost}
                            onClick={() => updateWerewolf({ nightSeconds: sec })}
                            className={`rounded-lg py-1 font-bold ${
                              werewolfCfg.nightSeconds === sec
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block pb-1">Day Discussion</span>
                      <div className="grid grid-cols-4 gap-1">
                        {([45, 60, 90, 120] as const).map((sec) => (
                          <button
                            key={sec}
                            disabled={!isHost}
                            onClick={() => updateWerewolf({ dayDiscussionSeconds: sec })}
                            className={`rounded-lg py-1 font-bold ${
                              werewolfCfg.dayDiscussionSeconds === sec
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <span className="block pb-1">Enabled Special Roles</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ["seer", "Seer 🔮"],
                          ["doctor", "Doctor 🩺"],
                          ["witch", "Witch 🧪"],
                          ["hunter", "Hunter 🏹"],
                          ["bodyguard", "Bodyguard 🛡️"],
                          ["cupid", "Cupid 💘"],
                          ["alphaWolf", "Alpha Wolf 🌑"]
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="flex items-center justify-between rounded-lg bg-white/5 px-2 py-1">
                          <span>{label}</span>
                          <input
                            type="checkbox"
                            disabled={!isHost}
                            checked={werewolfCfg.enabledRoles[key]}
                            onChange={(e) =>
                              updateWerewolf({
                                enabledRoles: {
                                  ...werewolfCfg.enabledRoles,
                                  [key]: e.target.checked
                                }
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(["public", "anonymous"] as const).map((vm) => (
                      <button
                        key={vm}
                        disabled={!isHost}
                        onClick={() => updateWerewolf({ votingMode: vm })}
                        className={`rounded-lg py-1 font-bold capitalize ${
                          werewolfCfg.votingMode === vm
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        Vote: {vm}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Reveal Role on Elimination</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={werewolfCfg.revealRoleOnElimination}
                      onChange={(e) =>
                        updateWerewolf({ revealRoleOnElimination: e.target.checked })
                      }
                    />
                  </label>
                </div>
              )}

              {/* Mafia Customizations */}
              {snapshot.selectedGame === "mafia" && (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Mafia Rules
                  </p>
                  <div>
                    <span className="block pb-1">Syndicate Ratio</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(["light", "auto", "heavy"] as const).map((r) => (
                        <button
                          key={r}
                          disabled={!isHost}
                          onClick={() => updateMafia({ mafiaRatio: r })}
                          className={`rounded-lg py-1 font-bold capitalize ${
                            mafiaCfg.mafiaRatio === r
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "bg-white/10"
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block pb-1">Night Timer</span>
                      <div className="grid grid-cols-3 gap-1">
                        {([25, 35, 45] as const).map((sec) => (
                          <button
                            key={sec}
                            disabled={!isHost}
                            onClick={() => updateMafia({ nightSeconds: sec })}
                            className={`rounded-lg py-1 font-bold ${
                              mafiaCfg.nightSeconds === sec
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block pb-1">Discussion</span>
                      <div className="grid grid-cols-4 gap-1">
                        {([45, 60, 90, 120] as const).map((sec) => (
                          <button
                            key={sec}
                            disabled={!isHost}
                            onClick={() => updateMafia({ discussionSeconds: sec })}
                            className={`rounded-lg py-1 font-bold ${
                              mafiaCfg.discussionSeconds === sec
                                ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                : "bg-white/10"
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <label className="flex items-center justify-between">
                    <span>The Don (Detective Scan)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={mafiaCfg.enableDon}
                      onChange={(e) => updateMafia({ enableDon: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Bodyguard Role 🛡️</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={mafiaCfg.enableBodyguard}
                      onChange={(e) => updateMafia({ enableBodyguard: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Jester Wildcard 🃏</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={mafiaCfg.enableJester}
                      onChange={(e) => updateMafia({ enableJester: e.target.checked })}
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {(["public", "anonymous"] as const).map((vm) => (
                      <button
                        key={vm}
                        disabled={!isHost}
                        onClick={() => updateMafia({ votingMode: vm })}
                        className={`rounded-lg py-1 font-bold capitalize ${
                          mafiaCfg.votingMode === vm
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        Vote: {vm}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Reveal Role on Elimination</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={mafiaCfg.revealRoleOnElimination}
                      onChange={(e) =>
                        updateMafia({ revealRoleOnElimination: e.target.checked })
                      }
                    />
                  </label>
                </div>
              )}

              {snapshot.selectedGame === "connect4" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Connect 4 Series
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {([1, 3, 5] as const).map((b) => (
                      <button
                        key={b}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "connect4",
                            config: { bestOf: b }
                          })
                        }
                        className={`rounded-lg py-1 font-bold ${
                          snapshot.gameConfigs.connect4.bestOf === b
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        Best of {b}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "tictactoe" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Tic-Tac-Toe Mode
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {(["classic", "ultimate"] as const).map((m) => (
                      <button
                        key={m}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "tictactoe",
                            config: { mode: m }
                          })
                        }
                        className={`rounded-lg py-1 font-bold capitalize ${
                          snapshot.gameConfigs.tictactoe.mode === m
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        {m === "ultimate" ? "Ultimate 9×9" : "Classic 3×3"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "dots" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Dots &amp; Boxes Grid
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {([3, 4, 5] as const).map((sz) => (
                      <button
                        key={sz}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "dots",
                            config: { gridSize: sz }
                          })
                        }
                        className={`rounded-lg py-1 font-bold ${
                          snapshot.gameConfigs.dots.gridSize === sz
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        {sz}×{sz} Boxes
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "rps" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    RPS Rules
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {(["classic", "spock"] as const).map((v) => (
                      <button
                        key={v}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "rps",
                            config: { variant: v }
                          })
                        }
                        className={`rounded-lg py-1 font-bold ${
                          snapshot.gameConfigs.rps.variant === v
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        {v === "spock" ? "Lizard-Spock (5)" : "Classic (3)"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "teenpatti" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Teen Patti Table Stakes
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {([10, 20, 50] as const).map((boot) => (
                      <button
                        key={boot}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "teenpatti",
                            config: { bootAmount: boot }
                          })
                        }
                        className={`rounded-lg py-1 font-bold ${
                          snapshot.gameConfigs.teenpatti.bootAmount === boot
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        Boot ${boot}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "blackjack" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Blackjack Rounds
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {([5, 8, 10] as const).map((r) => (
                      <button
                        key={r}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "blackjack",
                            config: { rounds: r }
                          })
                        }
                        className={`rounded-lg py-1 font-bold ${
                          snapshot.gameConfigs.blackjack.rounds === r
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        {r} Rounds
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "chess" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Chess Time Control
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {(["blitz5", "bullet2", "casual"] as const).map((tc) => (
                      <button
                        key={tc}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "chess",
                            config: { timeControl: tc }
                          })
                        }
                        className={`rounded-lg py-1 font-bold capitalize ${
                          snapshot.gameConfigs.chess.timeControl === tc
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        {tc === "blitz5" ? "Blitz 5m" : tc === "bullet2" ? "Bullet 2m" : "Casual"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "checkers" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <label className="flex items-center justify-between">
                    <span className="font-bold">Mandatory Captures (Forced Jump)</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={snapshot.gameConfigs.checkers.mandatoryCapture}
                      onChange={(e) =>
                        send({
                          type: "update_game_config",
                          game: "checkers",
                          config: { mandatoryCapture: e.target.checked }
                        })
                      }
                    />
                  </label>
                </div>
              )}

              {snapshot.selectedGame === "othello" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <label className="flex items-center justify-between">
                    <span className="font-bold">Show Move Flip Hints</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={snapshot.gameConfigs.othello.showHints}
                      onChange={(e) =>
                        send({
                          type: "update_game_config",
                          game: "othello",
                          config: { showHints: e.target.checked }
                        })
                      }
                    />
                  </label>
                </div>
              )}

              {snapshot.selectedGame === "mancala" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Stones Per Pit
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {([4, 5] as const).map((n) => (
                      <button
                        key={n}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "mancala",
                            config: { stonesPerPit: n }
                          })
                        }
                        className={`rounded-lg py-1 font-bold ${
                          snapshot.gameConfigs.mancala.stonesPerPit === n
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        {n} Stones
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "carrom" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Carrom Target Points
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {([5, 9] as const).map((pts) => (
                      <button
                        key={pts}
                        disabled={!isHost}
                        onClick={() =>
                          send({
                            type: "update_game_config",
                            game: "carrom",
                            config: { targetPoints: pts }
                          })
                        }
                        className={`rounded-lg py-1 font-bold ${
                          snapshot.gameConfigs.carrom.targetPoints === pts
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "bg-white/10"
                        }`}
                      >
                        First to {pts}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.selectedGame === "dominoes" && (
                <div className="space-y-2 rounded-2xl bg-black/20 p-3">
                  <label className="flex items-center justify-between">
                    <span className="font-bold">Allow Drawing from Boneyard</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={snapshot.gameConfigs.dominoes.allowDraw}
                      onChange={(e) =>
                        send({
                          type: "update_game_config",
                          game: "dominoes",
                          config: { allowDraw: e.target.checked }
                        })
                      }
                    />
                  </label>
                </div>
              )}

              {(snapshot.selectedGame === "pocket-tanks" || snapshot.selectedGame === "tank-ultra") && (() => {
                const tankGameId = snapshot.selectedGame;
                const tankCfg = snapshot.gameConfigs[tankGameId];
                return (
                <div className="space-y-2.5 rounded-2xl bg-black/20 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">Game Mode</span>
                    <select
                      disabled={!isHost}
                      value={tankCfg.mode ?? "classic"}
                      onChange={(e) =>
                        send({
                          type: "update_game_config",
                          game: tankGameId,
                          config: { mode: e.target.value as "classic" | "moon_low_g" | "heavy_metal" | "sniper_duel" | "chaos_all_in" }
                        })
                      }
                      className="rounded-lg border border-white/20 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                    >
                      <option value="classic">Classic Blitz</option>
                      <option value="moon_low_g">Moon Low-Gravity</option>
                      <option value="heavy_metal">Heavy Metal (Explosives)</option>
                      <option value="sniper_duel">Long-Range Sniper</option>
                      <option value="chaos_all_in">All-In Express (No Draft)</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">Terrain Concept</span>
                    <select
                      disabled={!isHost}
                      value={tankCfg.terrainPreset ?? "hills"}
                      onChange={(e) => {
                        const preset = e.target.value as
                          | "hills"
                          | "desert_dunes"
                          | "crater_moon"
                          | "ice_world"
                          | "lava_land"
                          | "twin_peaks"
                          | "canyon"
                          | "flatlands"
                          | "fortress"
                          | "staircase";
                        const themeMap: Record<
                          string,
                          "classic_hills" | "desert_dunes" | "lunar_craters" | "ice_world" | "lava_land"
                        > = {
                          hills: "classic_hills",
                          desert_dunes: "desert_dunes",
                          crater_moon: "lunar_craters",
                          ice_world: "ice_world",
                          lava_land: "lava_land"
                        };
                        send({
                          type: "update_game_config",
                          game: tankGameId,
                          config: {
                            terrainPreset: preset,
                            terrainTheme: themeMap[preset] ?? tankCfg.terrainTheme ?? "classic_hills"
                          }
                        });
                      }}
                      className="rounded-lg border border-white/20 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                    >
                      <option value="hills">1. Classic Hills</option>
                      <option value="desert_dunes">2. Desert Dunes</option>
                      <option value="crater_moon">3. Lunar Craters (Low-G)</option>
                      <option value="ice_world">4. Ice World</option>
                      <option value="lava_land">5. Lava Land</option>
                      <option value="twin_peaks">Twin Peaks</option>
                      <option value="canyon">Canyon Pit</option>
                      <option value="fortress">Citadel Spire</option>
                      <option value="staircase">Terraced Steps</option>
                      <option value="flatlands">Flatlands</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">Side Walls</span>
                    <select
                      disabled={!isHost}
                      value={tankCfg.wallMode ?? "open"}
                      onChange={(e) =>
                        send({
                          type: "update_game_config",
                          game: tankGameId,
                          config: { wallMode: e.target.value as "open" | "bouncy" | "wrap" }
                        })
                      }
                      className="rounded-lg border border-white/20 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                    >
                      <option value="open">Open Sky</option>
                      <option value="bouncy">Bouncy Walls</option>
                      <option value="wrap">Wrap-Around</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">Wind Mode</span>
                    <select
                      disabled={!isHost}
                      value={tankCfg.windMode ?? "dynamic"}
                      onChange={(e) =>
                        send({
                          type: "update_game_config",
                          game: tankGameId,
                          config: { windMode: e.target.value as "dynamic" | "off" | "blind" }
                        })
                      }
                      className="rounded-lg border border-white/20 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                    >
                      <option value="dynamic">Dynamic Wind</option>
                      <option value="blind">Blind Wind (Flag Only)</option>
                      <option value="off">No Wind</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">Attacks / Weapons</span>
                    <div className="flex items-center gap-1">
                      {([5, 6, 7, 8, 9, 10] as const).map((cnt) => {
                        const active =
                          (tankCfg.rounds ?? 5) === cnt;
                        return (
                          <button
                            key={cnt}
                            type="button"
                            disabled={!isHost}
                            onClick={() =>
                              send({
                                type: "update_game_config",
                                game: tankGameId,
                                config: { rounds: cnt }
                              })
                            }
                            className={`rounded-lg px-2 py-1 text-xs font-black transition ${
                              active
                                ? "bg-amber-400 text-slate-950"
                                : "border border-white/15 bg-slate-900 text-white hover:bg-slate-800"
                            } disabled:opacity-50`}
                          >
                            {cnt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">Weapon Selection</span>
                    <select
                      disabled={!isHost}
                      value={tankCfg.draftMode ?? "alternating"}
                      onChange={(e) => {
                        const nextMode = e.target.value as
                          | "alternating"
                          | "snake"
                          | "all_weapons";
                        send({
                          type: "update_game_config",
                          game: tankGameId,
                          config: {
                            draftMode: nextMode,
                            draftEnabled: nextMode !== "all_weapons"
                          }
                        });
                      }}
                      className="rounded-lg border border-white/20 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                    >
                      <option value="alternating">Alternating (A→B→A→B)</option>
                      <option value="snake">Snake Draft (A→B→B→A)</option>
                      <option value="all_weapons">All 30 Weapons (Pick Live)</option>
                    </select>
                  </div>
                  <label className="flex items-center justify-between">
                    <span className="font-bold">Final Volley 2× Damage</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={tankCfg.suddenDeath2x ?? true}
                      onChange={(e) =>
                        send({
                          type: "update_game_config",
                          game: tankGameId,
                          config: { suddenDeath2x: e.target.checked }
                        })
                      }
                    />
                  </label>
                </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      <OnboardingTutorialModal
        pageId="lobby"
        open={showLobbyTutorial}
        onClose={() => {
          markPageTutorialSeen("lobby");
          setShowLobbyTutorial(false);
        }}
      />
    </div>
  );
}
