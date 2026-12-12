import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
  CheckCheck,
  Clock,
  Cloud,
  Gamepad2,
  Globe,
  Home as HomeIcon,
  MessageSquare,
  QrCode,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Users,
  X,
  Zap
} from "lucide-react";
import type { JoinRoomOptions } from "../App";
import type { GameId } from "@shared/engine";
import { cryptoRandomId } from "@shared/random";
import {
  AVATAR_CHOICES,
  PORTRAIT_AVATARS,
  THEME_OPTIONS,
  type GuestProfile,
  type ThemeId
} from "../utils/profile";
import { useFriends } from "../hooks/useFriends";
import { formatRelativeTime, useDashboard } from "../hooks/useDashboard";
import { useCareerStats } from "../hooks/useCareerStats";
import {
  askToJoinFriendRoom,
  fetchOpenPublicRooms,
  type Friend,
  type OpenPublicRoom
} from "../services/friendService";
import { DashboardHeader } from "../components/dashboard/DashboardHeader";
import { DashboardHero } from "../components/dashboard/DashboardHero";
import {
  buildRecommendedGames,
  DASHBOARD_GAMES,
  GAME_COLLECTIONS,
  GameCarousel,
  getGamesByIds,
  searchDashboardGames,
  type GameCollectionId
} from "../components/dashboard/GameCarousel";
import { GameCard } from "../components/dashboard/GameCard";
import { SocialDashboardSection } from "../components/dashboard/SocialDashboardSection";
import { RecentActivity } from "../components/dashboard/RecentActivity";
import { MobileBottomNav, type NavTab } from "../components/dashboard/MobileBottomNav";
import { AddFriendSheet } from "../components/dashboard/AddFriendSheet";
import { ActivityItem } from "../components/dashboard/ActivityItem";
import { CustomAvatarModal } from "../components/dashboard/CustomAvatarModal";
import { RewardsModal } from "../components/dashboard/RewardsModal";
import { BottomSheet } from "../components/common/BottomSheet";
import { GameRulesModal } from "../components/common/GameRulesModal";
import { OnboardingTutorialModal } from "../components/common/OnboardingTutorialModal";
import { Modal } from "../components/common/Modal";
import { Badge } from "../components/common/Badge";
import { hasSeenPageTutorial, markPageTutorialSeen } from "../utils/onboarding";
import { CommunityLounge } from "./CommunityLounge";
import { Friends, type FriendFilterMode } from "./Friends";
import { Stats } from "./Stats";

interface HomeProps {
  profile: GuestProfile;
  pendingJoinRoomCode?: string | null;
  onMarkPendingJoinRoom?: (roomCode: string | null) => void;
  onUpdateProfile: (next: GuestProfile) => void;
  onOpenAuth?: () => void;
  onJoinRoom: (
    roomCode: string,
    preferredGame?: GameId,
    soloBots?: number,
    options?: JoinRoomOptions
  ) => void;
}

export function Home({
  profile,
  pendingJoinRoomCode = null,
  onMarkPendingJoinRoom,
  onUpdateProfile,
  onOpenAuth,
  onJoinRoom
}: HomeProps) {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [loungeInitialSection, setLoungeInitialSection] = useState<"channels" | "arena" | "clubs">("channels");
  const [friendsInitialSection, setFriendsInitialSection] = useState<"friends" | "requests">("friends");
  const [friendsInitialFilter, setFriendsInitialFilter] = useState<FriendFilterMode>("all");

  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [createGameChoice, setCreateGameChoice] = useState<GameId>("uno");
  const [createSearch, setCreateSearch] = useState("");
  const [homeSearch, setHomeSearch] = useState("");
  const [createFolder, setCreateFolder] = useState<GameCollectionId | "all">("all");
  const [inviteFriendTarget, setInviteFriendTarget] = useState<Friend | null>(null);
  const [showJoinSheet, setShowJoinSheet] = useState(false);
  const [joinInput, setJoinInput] = useState("");
  const [showPlayActionSheet, setShowPlayActionSheet] = useState(false);
  const [showAddFriendSheet, setShowAddFriendSheet] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showCustomAvatar, setShowCustomAvatar] = useState(false);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [heroCelebrating, setHeroCelebrating] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [allGamesFolder, setAllGamesFolder] = useState<GameCollectionId | "all">("all");
  const [previewGameId, setPreviewGameId] = useState<GameId | null>(null);
  const [showHomeTutorial, setShowHomeTutorial] = useState<boolean>(
    () => !hasSeenPageTutorial("home")
  );
  const [openPublicRooms, setOpenPublicRooms] = useState<OpenPublicRoom[]>([]);
  const [showPublicTables, setShowPublicTables] = useState(true);
  const [loadingPublicRooms, setLoadingPublicRooms] = useState(false);
  const [quickMatchingGame, setQuickMatchingGame] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showPlayActionSheet) return;
    let mounted = true;
    setLoadingPublicRooms(true);
    void fetchOpenPublicRooms(profile.playerId)
      .then((rooms) => {
        if (mounted) setOpenPublicRooms(rooms);
      })
      .finally(() => {
        if (mounted) setLoadingPublicRooms(false);
      });
    return () => {
      mounted = false;
    };
  }, [showPlayActionSheet, profile.playerId]);

  const navigateTab = (tab: NavTab) => {
    setActiveTab(tab);
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const { stats, rank } = useCareerStats();
  const winsByGame = Object.fromEntries(
    Object.entries(stats.perGame).map(([k, v]) => [k, v.wins])
  );
  const playedByGame = Object.fromEntries(
    Object.entries(stats.perGame).map(([k, v]) => [k, v.gamesPlayed])
  );
  const recommendedEntries = buildRecommendedGames(playedByGame);

  const {
    friends,
    requests,
    suggested,
    outgoingIds,
    busyId,
    sendRequest,
    cancelRequest,
    acceptRequest,
    rejectRequest,
    removeFriend,
    searchPlayers
  } = useFriends();

  const onlineFriends = friends.filter((f) => f.status !== "offline");
  const openFriendTables = onlineFriends.filter(
    (f) =>
      f.status === "in-room" &&
      Boolean(f.roomCode) &&
      (!f.maxPlayers || (f.playerCount ?? 1) < f.maxPlayers)
  );

  const {
    coins,
    addCoins,
    activities,
    logActivity,
    notifications,
    unreadCount,
    markAllRead,
    canSpinToday,
    spinDailyWheel,
    missions,
    claimMission
  } = useDashboard();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    if (action === "create") {
      setShowCreateSheet(true);
    } else if (action === "join") {
      setShowJoinSheet(true);
    }
  }, []);

  const myFriendCode = `GAMIGO-${profile.playerId.replace(/^p_/, "").slice(0, 5).toUpperCase()}`;

  const getDefaultSoloBots = (game: GameId): number => {
    if (
      game === "wordle" ||
      game === "crossword" ||
      game === "crossplay" ||
      game === "connect4" ||
      game === "tictactoe" ||
      game === "dots" ||
      game === "rps" ||
      game === "blackjack" ||
      game === "chess" ||
      game === "checkers" ||
      game === "othello" ||
      game === "battleship" ||
      game === "mancala" ||
      game === "carrom" ||
      game === "rummy" ||
      game === "group4" ||
      game === "pocket-tanks" ||
      game === "tank-ultra" ||
      game === "divyastra"
    ) {
      return 1;
    }
    return game === "werewolf" || game === "mafia" ? 5 : 3;
  };

  const launchNewRoom = (
    game: GameId,
    shareViaWhatsApp = false,
    soloBots = 0,
    options?: JoinRoomOptions
  ) => {
    setHeroCelebrating(true);
    const code = cryptoRandomId(6);
    const url = `${window.location.origin}/?room=${code}`;
    if (soloBots === 0 && !options?.quickMatch) {
      void navigator.clipboard?.writeText(url).catch(() => {});
    }
    if (shareViaWhatsApp) {
      const friendHint = inviteFriendTarget ? `Hey ${inviteFriendTarget.username}! ` : "";
      const wa = `https://wa.me/?text=${encodeURIComponent(
        `${friendHint}Join my Gamigo ${game.toUpperCase()} room (${code})! ${url}`
      )}`;
      window.open(wa, "_blank", "noopener,noreferrer");
    }
    setInviteFriendTarget(null);
    logActivity({
      userId: profile.playerId,
      username: profile.name,
      avatar: profile.avatarUrl,
      type: "room_join",
      game,
      description:
        soloBots > 0
          ? `started Instant AI ${game.toUpperCase()} vs ${soloBots} Bot${soloBots > 1 ? "s" : ""}`
          : options?.quickMatch
            ? `queued Quick Online Match for ${game.toUpperCase()}`
            : `created a ${game.toUpperCase()} room`
    });
    setTimeout(() => {
      setHeroCelebrating(false);
      onJoinRoom(code, game, soloBots, options);
    }, 180);
  };

  const handleQuickOnlineMatch = async (game: GameId) => {
    if (quickMatchingGame) return;
    setQuickMatchingGame(true);
    try {
      const rooms = await fetchOpenPublicRooms(profile.playerId);
      const matching = rooms.filter(
        (r) =>
          r.game === game &&
          !r.requireApproval &&
          r.playerCount < r.maxPlayers
      );
      if (matching.length > 0) {
        const chosen = matching[Math.floor(Math.random() * matching.length)]!;
        setShowCreateSheet(false);
        setShowPlayActionSheet(false);
        onJoinRoom(chosen.roomCode, chosen.game, 0, { quickMatch: true });
        return;
      }
      setShowCreateSheet(false);
      setShowPlayActionSheet(false);
      launchNewRoom(game, false, 0, { quickMatch: true, makePublic: true });
    } finally {
      setQuickMatchingGame(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let code = joinInput.trim();
    const match = code.match(/[?&]room=([A-Za-z0-9]+)/i);
    if (match?.[1]) {
      code = match[1];
    }
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length < 3) return;
    logActivity({
      userId: profile.playerId,
      username: profile.name,
      avatar: profile.avatarUrl,
      type: "room_join",
      description: `joined room ${clean.slice(0, 8)}`
    });
    setShowJoinSheet(false);
    onJoinRoom(clean.slice(0, 8));
  };

  const handleQuickGameClick = (game: GameId) => {
    setInviteFriendTarget(null);
    setCreateGameChoice(game);
    setShowCreateSheet(true);
  };

  const handleInviteFriend = (friend: Friend) => {
    setInviteFriendTarget(friend);
    setCreateGameChoice(friend.currentGame ?? "uno");
    setShowCreateSheet(true);
  };

  const handleAskToJoinFriend = async (friend: Friend) => {
    if (!friend.roomCode) {
      handleInviteFriend(friend);
      return;
    }
    const res = await askToJoinFriendRoom(friend.roomCode, profile);
    if (res.status === "accepted" || res.status === "already_in_room") {
      onMarkPendingJoinRoom?.(null);
      onJoinRoom(friend.roomCode, res.game ?? friend.currentGame);
      return;
    }
    if (res.ok && res.status === "pending") {
      onMarkPendingJoinRoom?.(friend.roomCode);
      setStatusNotice(`Asked ${friend.username} to join room ${friend.roomCode}!`);
      window.setTimeout(() => setStatusNotice(null), 4000);
      return;
    }
    setStatusNotice(`${friend.username}'s room is no longer open.`);
    window.setTimeout(() => setStatusNotice(null), 3200);
  };

  return (
    <div className="mobile-dashboard-root flex">
      {/* Desktop / Tablet Sidebar (Part 8.5) */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#BD83FF]/20 bg-[#1B0C33] p-4 lg:flex">
        <div>
          <img
            src="/assets/brand/gamigo-logo.svg"
            alt="Gamigo"
            className="mb-6 h-11 w-auto"
          />

          <nav className="space-y-1.5">
            {(
              [
                { id: "home", label: "Home", icon: HomeIcon },
                { id: "games", label: "Our Games", icon: Gamepad2 },
                { id: "lounge", label: "Lounge & LFG", icon: MessageSquare },
                { id: "stats", label: "Stats & Ranks", icon: BarChart3 },
                { id: "friends", label: "Friends", icon: Users, badge: requests.length },
                { id: "settings", label: "Settings", icon: SettingsIcon }
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === "friends") {
                      setFriendsInitialSection("friends");
                      setFriendsInitialFilter("all");
                    }
                    navigateTab(item.id);
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                    active
                      ? "bg-gradient-to-r from-[#FF9E24] to-[#E65C1C] text-white shadow-lg"
                      : "text-[#D8C9EA] hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {"badge" in item && item.badge > 0 && <Badge count={item.badge} />}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setShowPlayActionSheet(true)}
          className="gm-create-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold"
        >
          <Sparkles className="h-4 w-4" />
          Quick Play
        </button>
      </aside>

      {/* Main Scrollable Viewport */}
      <div ref={scrollRef} className="gm-scroll-container flex-1">
        <div className="mx-auto w-full max-w-md lg:max-w-4xl">
          <DashboardHeader
            coins={coins}
            unreadNotifications={unreadCount}
            profileName={profile.name}
            profileAvatarUrl={profile.avatarUrl}
            onOpenWallet={() => setShowWallet(true)}
            onAddCoins={() => setShowWallet(true)}
            onOpenNotifications={() => setShowNotifications(true)}
            onOpenProfile={() => setShowProfileMenu(true)}
            onOpenGuide={() => setShowHomeTutorial(true)}
          />

          {(statusNotice || pendingJoinRoomCode) && (
            <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-2xl border border-[#FFD43B]/45 bg-[#34145B] px-3 py-2 text-xs font-bold text-white shadow-lg">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#FFD43B] animate-pulse" />
                <span>
                  {statusNotice ??
                    `Waiting for host approval to join room ${pendingJoinRoomCode}...`}
                </span>
              </div>
              {pendingJoinRoomCode && (
                <button
                  type="button"
                  onClick={() => onMarkPendingJoinRoom?.(null)}
                  className="rounded-lg bg-white/15 px-2 py-0.5 text-[10px] font-black text-[#D8C9EA]"
                >
                  Cancel
                </button>
              )}
            </div>
          )}

          {activeTab === "home" && (
            <main>
              <DashboardHero
                onCreateRoom={() => setShowCreateSheet(true)}
                onJoinRoom={() => setShowJoinSheet(true)}
                onOpenCommunity={() => {
                  setLoungeInitialSection("channels");
                  navigateTab("lounge");
                }}
                celebrating={heroCelebrating}
                onlineFriends={onlineFriends}
                totalFriendsCount={friends.length}
                onOpenOnlineFriends={() => {
                  setFriendsInitialSection("friends");
                  setFriendsInitialFilter(onlineFriends.length > 0 ? "active" : "all");
                  navigateTab("friends");
                }}
              />

              {/* Single-Column Semantic Keyword Search Bar (e.g. "coin" -> Carrom) */}
              <div className="mx-3 mt-3">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#BD83FF]" />
                  <input
                    type="text"
                    value={homeSearch}
                    onChange={(e) => setHomeSearch(e.target.value)}
                    placeholder={`Search all ${DASHBOARD_GAMES.length} games or keywords (coin, tank, cards, dice...)`}
                    className="w-full rounded-2xl border border-[#BD83FF]/35 bg-[#1B0B36]/90 py-2.5 pl-10 pr-9 text-xs font-semibold text-white placeholder:text-[#D8C9EA]/55 shadow-[0_6px_18px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-md outline-none transition focus:border-[#FFD43B] sm:text-sm"
                    aria-label="Search games by name or keyword"
                  />
                  {homeSearch && (
                    <button
                      type="button"
                      onClick={() => setHomeSearch("")}
                      className="absolute right-2.5 rounded-full bg-white/10 p-1 text-[#D8C9EA] hover:bg-white/20"
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {homeSearch.trim() && (() => {
                  const matches = searchDashboardGames(homeSearch);
                  return (
                    <div className="mt-2 flex flex-col gap-1.5 rounded-2xl border border-[#BD83FF]/30 bg-[#180A30]/95 p-2 shadow-xl backdrop-blur-md">
                      {matches.length > 0 ? (
                        matches.slice(0, 8).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => handleQuickGameClick(g.id)}
                            className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-left transition hover:border-[#FFD43B]/60 hover:bg-white/10 active:scale-[0.99]"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <img
                                src={g.image}
                                alt={g.title}
                                className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-white/20"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-display text-xs font-bold text-white sm:text-sm">
                                  {g.title}
                                </p>
                                <p className="truncate text-[10.5px] font-medium text-[#D8C9EA]">
                                  {g.subtitle}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-xl px-2.5 py-1 text-[10.5px] font-black shadow ${g.buttonStyle}`}
                            >
                              Play
                            </span>
                          </button>
                        ))
                      ) : (
                        <p className="py-2.5 text-center text-xs font-semibold text-[#D8C9EA]">
                          No games found for &ldquo;{homeSearch.trim()}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>

              <GameCarousel
                winsByGame={winsByGame}
                playedByGame={playedByGame}
                onSelectGame={handleQuickGameClick}
                onPreviewGame={(gid) => setPreviewGameId(gid)}
                onSeeAll={() => setActiveTab("games")}
              />

              <SocialDashboardSection
                friends={friends}
                pendingRequestCount={requests.length}
                onSeeAllFriends={() => {
                  setFriendsInitialSection("friends");
                  setFriendsInitialFilter("all");
                  setActiveTab("friends");
                }}
                onAddFriend={() => setShowAddFriendSheet(true)}
                onViewRequests={() => {
                  setFriendsInitialSection("requests");
                  setActiveTab("friends");
                }}
                onSelectFriend={(friend) => {
                  if (
                    (friend.status === "in-room" || friend.status === "in-game") &&
                    friend.roomCode
                  ) {
                    void handleAskToJoinFriend(friend);
                  } else {
                    handleInviteFriend(friend);
                  }
                }}
              />

              <RecentActivity
                activities={activities}
                onSeeAll={() => setShowAllActivity(true)}
              />

              <footer className="mt-2 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] font-semibold text-[#C9B8E8]/80">
                <span>Gamigo Arcade Hub</span>
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#BD83FF] underline-offset-2 hover:text-[#FFD43B] hover:underline"
                >
                  Privacy Policy &amp; Data
                </a>
              </footer>
            </main>
          )}

          {activeTab === "games" && (
            <main className="space-y-4 px-3 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">
                    Game Collections
                  </h1>
                  <p className="text-xs text-[#D8C9EA]">
                    Pick a folder or browse recommended hits
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  className="rounded-full bg-[#34145B] px-3 py-1 text-xs font-bold text-[#D8C9EA]"
                >
                  Back
                </button>
              </div>

              {/* Folder Filter Tabs — all visible without horizontal sliding */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAllGamesFolder("all")}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
                    allGamesFolder === "all"
                      ? "border-[#FFD43B] bg-[#942EFF] text-white"
                      : "border-white/15 bg-[#230D40] text-[#D8C9EA]"
                  }`}
                >
                  All ({DASHBOARD_GAMES.length})
                </button>
                {GAME_COLLECTIONS.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setAllGamesFolder(col.id)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
                      allGamesFolder === col.id
                        ? "border-[#FFD43B] bg-[#942EFF] text-white"
                        : "border-white/15 bg-[#230D40] text-[#D8C9EA]"
                    }`}
                  >
                    {col.emoji} {col.title} ({col.gameIds.length})
                  </button>
                ))}
              </div>

              {/* Recommended Strip in All Games */}
              {allGamesFolder === "all" && (
                <section className="space-y-2.5">
                  <div className="flex items-center gap-1.5 px-1">
                    <Sparkles className="h-4 w-4 text-[#FFD43B]" />
                    <h2 className="font-display text-base font-bold text-white">
                      Recommended
                    </h2>
                  </div>
                  <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2">
                    {recommendedEntries.map(({ game, badge }) => (
                      <div key={game.id} className="w-[164px] shrink-0 snap-start sm:w-[192px]">
                        <GameCard
                          {...game}
                          badge={badge}
                          wins={winsByGame[game.id] ?? 0}
                          fullWidth
                          onPlay={handleQuickGameClick}
                          onPreview={(gid) => setPreviewGameId(gid)}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Grouped Collection Folders */}
              {GAME_COLLECTIONS.filter(
                (col) => allGamesFolder === "all" || col.id === allGamesFolder
              ).map((col) => {
                const games = getGamesByIds(col.gameIds);
                return (
                  <section
                    key={col.id}
                    className={`space-y-2.5 rounded-3xl border bg-gradient-to-b p-3 ${col.folderGradient} ${col.borderClass}`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-white">
                          <span>{col.emoji}</span>
                          <span>{col.title}</span>
                        </h2>
                        <p className="text-[11px] text-[#D8C9EA]">{col.subtitle}</p>
                      </div>
                      <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-black text-[#FFD43B]">
                        {games.length} Games
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {games.map((game) => (
                        <GameCard
                          key={game.id}
                          {...game}
                          wins={winsByGame[game.id] ?? 0}
                          fullWidth
                          onPlay={handleQuickGameClick}
                          onPreview={(gid) => setPreviewGameId(gid)}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </main>
          )}

          {activeTab === "lounge" && (
            <CommunityLounge
              profile={profile}
              stats={stats}
              initialSection={loungeInitialSection}
              onBack={() => navigateTab("home")}
              onJoinRoom={onJoinRoom}
              onCreatePublicRoom={(g) => launchNewRoom(g, false, 0)}
              onMarkPendingJoinRoom={onMarkPendingJoinRoom}
            />
          )}

          {activeTab === "stats" && (
            <Stats
              stats={stats}
              profile={profile}
              coins={coins}
              onBack={() => setActiveTab("home")}
              onPlayGame={handleQuickGameClick}
            />
          )}

          {activeTab === "friends" && (
            <Friends
              friends={friends}
              requests={requests}
              busyId={busyId}
              pendingJoinRoomCode={pendingJoinRoomCode}
              initialView={friendsInitialSection}
              initialFilter={friendsInitialFilter}
              onBack={() => setActiveTab("home")}
              onOpenLounge={() => {
                setLoungeInitialSection("channels");
                navigateTab("lounge");
              }}
              onOpenAddFriend={() => setShowAddFriendSheet(true)}
              onAcceptRequest={acceptRequest}
              onRejectRequest={rejectRequest}
              onRemoveFriend={removeFriend}
              onInviteFriendToPlay={handleInviteFriend}
              onAskToJoinFriend={(friend) => void handleAskToJoinFriend(friend)}
            />
          )}

          {activeTab === "settings" && (
            <main className="space-y-3 px-3 py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigateTab("home")}
                    className="rounded-xl bg-[#34145B] p-2 text-white active:scale-95"
                    aria-label="Back to home"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <h1 className="font-display text-2xl font-bold text-white">
                    Settings &amp; Profile
                  </h1>
                </div>
              </div>

              {/* Public Profile Preview Card */}
              <section className="gm-panel flex items-center gap-3 p-3.5">
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-[#FFD43B]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-base font-bold text-white">
                    {profile.avatar} {profile.name}
                  </p>
                  <p className="font-mono text-[11px] font-bold text-[#FFD43B]">
                    {myFriendCode} · {rank.badge} {rank.title}
                  </p>
                  <p className="text-[11px] text-[#D8C9EA]">
                    {stats.totalWins} Wins · {stats.totalPoints.toLocaleString()} Pts
                  </p>
                </div>
              </section>

              {/* Phone & Google OAuth Cloud Save */}
              {onOpenAuth && (
                <section className="gm-panel flex items-center justify-between gap-3 border border-[#19E58B]/30 bg-gradient-to-r from-[#1A0D36] to-[#0E2B2A] p-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-[#19E58B]" />
                      <span>
                        {profile.authSessionToken &&
                        (profile.linkedProviders?.phone || profile.linkedProviders?.googleEmail)
                          ? "Cloud Account Linked"
                          : "Sign In (Phone & Google)"}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#D8C9EA]">
                      {profile.linkedProviders?.googleEmail ||
                        profile.linkedProviders?.phone ||
                        "Save stats, coins, cosmetics & friends without losing progress"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="shrink-0 rounded-xl bg-[#19E58B] px-3.5 py-2 text-xs font-black text-[#05291C] shadow active:scale-95"
                  >
                    {profile.authSessionToken ? "Manage" : "Connect"}
                  </button>
                </section>
              )}

              {/* Profile Section */}
              <section className="gm-panel space-y-3 p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#BD83FF]">
                  Player Profile
                </p>
                <input
                  value={profile.name}
                  maxLength={20}
                  onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                  placeholder="Your nickname"
                  className="w-full rounded-2xl border border-[#BD83FF]/30 bg-[#170B2B] px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-[#FFD43B]"
                />

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <p className="text-xs font-bold text-[#D8C9EA]">
                      Portrait Avatars ({PORTRAIT_AVATARS.length} + Custom)
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowCustomAvatar(true)}
                      className="rounded-full bg-[#FF9E24] px-2.5 py-0.5 text-[11px] font-black text-[#170B2B] active:scale-95"
                    >
                      + Custom Avatar
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {PORTRAIT_AVATARS.map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => onUpdateProfile({ ...profile, avatarUrl: av.url })}
                        className={`overflow-hidden rounded-2xl border-2 p-0.5 transition ${
                          profile.avatarUrl === av.url
                            ? "border-[#FFD43B] scale-105"
                            : "border-transparent opacity-75 hover:opacity-100"
                        }`}
                        title={av.label}
                      >
                        <img
                          src={av.url}
                          alt={av.label}
                          className="aspect-square w-full rounded-xl object-cover"
                        />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowCustomAvatar(true)}
                      className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#BD83FF]/70 bg-white/5 text-[10px] font-bold text-[#FFD43B] hover:bg-white/10"
                    >
                      <span className="text-base leading-none">+</span>
                      <span>Custom</span>
                    </button>
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-bold text-[#D8C9EA]">
                    In-Room Badge Emoji
                  </p>
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {AVATAR_CHOICES.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => onUpdateProfile({ ...profile, avatar: em })}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${
                          profile.avatar === em
                            ? "bg-[#942EFF] ring-2 ring-[#FFD43B]"
                            : "bg-white/10"
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Theme Selection */}
              <section className="gm-panel space-y-2.5 p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#BD83FF]">
                  Board & App Theme
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {THEME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        onUpdateProfile({ ...profile, theme: t.id as ThemeId })
                      }
                      className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-bold ${
                        profile.theme === t.id
                          ? "bg-[#942EFF] text-white ring-2 ring-[#FFD43B]"
                          : "bg-[#170B2B] text-[#D8C9EA]"
                      }`}
                    >
                      <span>{t.badge}</span>
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Sound & Haptics */}
              <section className="gm-panel space-y-3 p-4 text-sm font-bold">
                <label className="flex items-center justify-between">
                  <span>Sound Effects (Web Audio)</span>
                  <input
                    type="checkbox"
                    checked={profile.soundEnabled}
                    onChange={(e) =>
                      onUpdateProfile({ ...profile, soundEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#FF9E24]"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Haptic Vibration</span>
                  <input
                    type="checkbox"
                    checked={profile.hapticsEnabled}
                    onChange={(e) =>
                      onUpdateProfile({ ...profile, hapticsEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#FF9E24]"
                  />
                </label>
              </section>

              {/* Privacy & Data Policy */}
              <section className="gm-panel flex items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-extrabold text-white">Privacy Policy &amp; Local Data</p>
                  <p className="text-xs text-[#C9B8E8]">
                    Review data practices or clear local profile storage
                  </p>
                </div>
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-extrabold text-[#FFD43B] hover:bg-white/20"
                >
                  Open
                </a>
              </section>
            </main>
          )}
        </div>
      </div>

      {/* Fixed Bottom Navigation (hidden on lg desktop where sidebar is shown) */}
      <div className="lg:hidden">
        <MobileBottomNav
          activeTab={activeTab}
          pendingFriendCount={requests.length}
          onSelectTab={(tab) => {
            if (tab === "friends") {
              setFriendsInitialSection("friends");
              setFriendsInitialFilter("all");
            }
            navigateTab(tab);
          }}
          onCentralPlay={() => setShowPlayActionSheet(true)}
        />
      </div>

      {/* Central Crown Play Sheet (does not auto-create room) */}
      <BottomSheet
        open={showPlayActionSheet}
        onClose={() => setShowPlayActionSheet(false)}
        title="Ready to Play?"
      >
        <div className="space-y-3">
          {openFriendTables.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[#19E58B]/40 bg-[#122624]/85 p-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#19E58B]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#19E58B]" />
                  Open Friend Tables
                </span>
                <span className="text-[10px] font-bold text-[#A7F3D0]">
                  1-Tap Join
                </span>
              </div>

              {openFriendTables.slice(0, 2).map((friend) => {
                const countLabel =
                  friend.playerCount && friend.maxPlayers
                    ? ` (${friend.playerCount}/${friend.maxPlayers})`
                    : "";
                const gameLabel = friend.currentGame
                  ? friend.currentGame.toUpperCase()
                  : "ROOM";
                const requested =
                  Boolean(pendingJoinRoomCode) &&
                  pendingJoinRoomCode === friend.roomCode;

                return (
                  <button
                    key={friend.id}
                    type="button"
                    disabled={requested}
                    onClick={() => {
                      setShowPlayActionSheet(false);
                      void handleAskToJoinFriend(friend);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#170B2B]/90 px-3 py-2 text-left transition hover:border-[#19E58B]/60 active:scale-[0.99] disabled:opacity-75"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img
                        src={friend.avatar}
                        alt={friend.username}
                        className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-[#19E58B]"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-white">
                          Join {friend.username}&apos;s {gameLabel}
                          {countLabel}
                        </p>
                        <p className="truncate text-[10px] font-semibold text-[#D8C9EA]">
                          Room #{friend.roomCode} · Waiting in lobby
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-black ${
                        requested
                          ? "bg-[#FFD43B]/20 text-[#FFD43B]"
                          : "bg-[#12C879] text-[#052918]"
                      }`}
                    >
                      {requested ? "Requested" : "Join"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Quick Open-Lobby Matchmaking (Public Tables Toggle + 1-Tap Random Open Room) */}
          <div className="space-y-2 rounded-2xl border border-[#BD83FF]/35 bg-[#190933] p-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={() => setShowPublicTables((v) => !v)}
                className="flex items-center gap-1.5 text-left text-[11px] font-black uppercase tracking-wider text-[#BD83FF]"
              >
                <Globe className="h-3.5 w-3.5 text-[#19E58B]" />
                <span>Live Public Tables ({openPublicRooms.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPublicTables((v) => !v)}
                className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-extrabold text-[#E9D5FF]"
              >
                {showPublicTables ? "Hide" : "Show"}
              </button>
            </div>

            {showPublicTables && (
              <>
                {openPublicRooms.length > 0 ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        const chosen =
                          openPublicRooms[
                            Math.floor(Math.random() * openPublicRooms.length)
                          ]!;
                        setShowPlayActionSheet(false);
                        onJoinRoom(chosen.roomCode, chosen.game);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#12C879] to-[#00D9A0] py-2.5 text-xs font-black text-[#052918] shadow active:scale-[0.98]"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>Join Random Open Room</span>
                    </button>

                    <div className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
                      {openPublicRooms.slice(0, 4).map((room) => (
                        <button
                          key={room.roomCode}
                          type="button"
                          onClick={() => {
                            setShowPlayActionSheet(false);
                            onJoinRoom(room.roomCode, room.game);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#230D40] px-2.5 py-2 text-left transition hover:border-[#19E58B]/60 active:scale-[0.99]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <img
                              src={room.hostAvatar}
                              alt={room.hostName}
                              className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-[#19E58B]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold text-white">
                                {room.hostName}&apos;s {room.game.toUpperCase()} (
                                {room.playerCount}/{room.maxPlayers})
                              </p>
                              <p className="truncate text-[10px] font-semibold text-[#D8C9EA]">
                                Room #{room.roomCode} · Open Public Lobby
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg bg-[#942EFF] px-2.5 py-1 text-[10.5px] font-black text-white">
                            Join
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="px-1 py-1 text-[11px] font-semibold text-[#D8C9EA]/80">
                    {loadingPublicRooms
                      ? "Scanning live public rooms..."
                      : "No public lobbies open right now — Create Room below to host a Public table!"}
                  </p>
                )}
              </>
            )}
          </div>

          <button
            type="button"
            disabled={quickMatchingGame}
            onClick={() => void handleQuickOnlineMatch(createGameChoice)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#12C879] via-[#10B981] to-[#06B6D4] py-3.5 text-sm font-black text-[#042419] shadow-lg active:scale-[0.98] disabled:opacity-60"
          >
            <Zap className="h-4 w-4" />
            <span>
              {quickMatchingGame
                ? "Finding Online Player..."
                : `Quick Online Match (${createGameChoice.toUpperCase()})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPlayActionSheet(false);
              launchNewRoom(
                createGameChoice,
                false,
                getDefaultSoloBots(createGameChoice)
              );
            }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FFD43B]/45 bg-[#2A114B] py-3 text-xs font-extrabold text-[#FFD43B] shadow active:scale-[0.98]"
          >
            <Bot className="h-4 w-4 text-[#FFD43B]" />
            <span>Instant AI Match ({createGameChoice.toUpperCase()})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPlayActionSheet(false);
              setShowCreateSheet(true);
            }}
            className="gm-create-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-extrabold"
          >
            <span>Pick Game &amp; Create Room</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPlayActionSheet(false);
              setShowJoinSheet(true);
            }}
            className="gm-join-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold"
          >
            <QrCode className="h-4 w-4 text-[#BD83FF]" />
            <span>Join with Room Code</span>
          </button>
        </div>
      </BottomSheet>

      {/* Create Room Sheet */}
      <BottomSheet
        open={showCreateSheet}
        onClose={() => {
          setShowCreateSheet(false);
          setInviteFriendTarget(null);
        }}
        title={
          inviteFriendTarget
            ? `Invite ${inviteFriendTarget.username} to Play`
            : "Create Multiplayer Room"
        }
      >
        <p className="-mt-1 mb-2.5 text-xs text-[#D8C9EA]">
          {inviteFriendTarget
            ? `Pick a game to start a room for ${inviteFriendTarget.username} — room link copies automatically!`
            : `Pick from all ${DASHBOARD_GAMES.length} games — you can switch anytime in Lobby.`}
        </p>

        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#BD83FF]" />
          <input
            type="text"
            value={createSearch}
            onChange={(e) => setCreateSearch(e.target.value)}
            placeholder="Filter games..."
            className="w-full rounded-xl border border-[#BD83FF]/30 bg-[#170B2B] py-1.5 pl-8 pr-3 text-xs font-semibold text-white outline-none focus:border-[#FFD43B]"
          />
        </div>

        <div className="mb-2.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCreateFolder("all")}
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
              createFolder === "all"
                ? "border-[#FFD43B] bg-[#942EFF] text-white"
                : "border-white/15 bg-[#170B2B] text-[#D8C9EA]"
            }`}
          >
            All ({DASHBOARD_GAMES.length})
          </button>
          {GAME_COLLECTIONS.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => setCreateFolder(col.id)}
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                createFolder === col.id
                  ? "border-[#FFD43B] bg-[#942EFF] text-white"
                  : "border-white/15 bg-[#170B2B] text-[#D8C9EA]"
              }`}
            >
              {col.emoji} {col.title}
            </button>
          ))}
        </div>

        <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto pr-0.5">
          {(() => {
            const folderGames =
              createFolder === "all"
                ? DASHBOARD_GAMES
                : getGamesByIds(
                    GAME_COLLECTIONS.find((c) => c.id === createFolder)?.gameIds ?? []
                  );
            const matchedSet = createSearch.trim()
              ? new Set(searchDashboardGames(createSearch).map((g) => g.id))
              : null;
            return folderGames.filter((g) => !matchedSet || matchedSet.has(g.id));
          })()
            .map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setCreateGameChoice(g.id)}
                className={`flex flex-col items-center rounded-2xl border p-2 text-center transition ${
                  createGameChoice === g.id
                    ? "border-[#FFD43B] bg-[#942EFF]/35"
                    : "border-white/10 bg-[#170B2B] opacity-75"
                }`}
              >
                <img
                  src={g.image}
                  alt={g.title}
                  className="h-12 w-12 rounded-xl object-cover"
                />
                <span className="mt-1.5 line-clamp-1 text-xs font-extrabold text-white">
                  {g.title}
                </span>
              </button>
            ))}
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {!inviteFriendTarget && (
            <>
              <button
                type="button"
                disabled={quickMatchingGame}
                onClick={() => void handleQuickOnlineMatch(createGameChoice)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#12C879] via-[#10B981] to-[#06B6D4] py-3.5 text-sm font-black text-[#042419] shadow-lg active:scale-[0.98] disabled:opacity-60"
              >
                <Zap className="h-4 w-4" />
                <span>
                  {quickMatchingGame
                    ? "Matching Online Player..."
                    : "Quick Match (Online Random)"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCreateSheet(false);
                  launchNewRoom(
                    createGameChoice,
                    false,
                    getDefaultSoloBots(createGameChoice)
                  );
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FFD43B]/45 bg-[#2A114B] py-3 text-xs font-extrabold text-[#FFD43B] shadow active:scale-95"
              >
                <Bot className="h-4 w-4 text-[#FFD43B]" />
                <span>Instant AI (Solo vs Bot)</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setShowCreateSheet(false);
              launchNewRoom(createGameChoice);
            }}
            className="gm-create-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold"
          >
            <span>
              {inviteFriendTarget
                ? `Launch ${createGameChoice.toUpperCase()} & Copy Link`
                : "Create Private / Invite Room"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>

          {inviteFriendTarget && (
            <button
              type="button"
              onClick={() => {
                setShowCreateSheet(false);
                launchNewRoom(createGameChoice, true);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] py-3 text-xs font-extrabold text-[#042310] shadow active:scale-95"
            >
              <span>Launch &amp; Send WhatsApp Invite</span>
            </button>
          )}
        </div>
      </BottomSheet>

      {/* Join Room Sheet */}
      <BottomSheet
        open={showJoinSheet}
        onClose={() => setShowJoinSheet(false)}
        title="Join Room"
      >
        <form onSubmit={handleJoinSubmit} className="space-y-3">
          <p className="text-xs text-[#D8C9EA]">
            Enter a 6-character room code or paste an invite link.
          </p>
          <input
            value={joinInput}
            onChange={(e) => setJoinInput(e.target.value)}
            placeholder="e.g. A7K9P2 or invite URL"
            className="w-full rounded-2xl border border-[#BD83FF]/35 bg-[#170B2B] px-4 py-3 text-center font-mono text-base font-black tracking-widest text-white uppercase outline-none focus:border-[#FFD43B]"
          />
          <button
            type="submit"
            disabled={joinInput.trim().length < 3}
            className="gm-create-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold disabled:opacity-45"
          >
            <span>Join Room</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </BottomSheet>

      {/* Add Friend Sheet */}
      <AddFriendSheet
        open={showAddFriendSheet}
        onClose={() => setShowAddFriendSheet(false)}
        myFriendCode={myFriendCode}
        suggested={suggested}
        outgoingIds={outgoingIds}
        busyId={busyId}
        onSearch={searchPlayers}
        onSendRequest={sendRequest}
        onCancelRequest={cancelRequest}
      />

      {/* Notifications Drawer */}
      <BottomSheet
        open={showNotifications}
        onClose={() => setShowNotifications(false)}
        title="Notifications"
      >
        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#BD83FF]"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        </div>
        <div className="space-y-2">
          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#170B2B]/60 p-5 text-center text-xs text-[#D8C9EA]/80">
              All caught up! Friend requests and daily rewards will show up here.
            </div>
          ) : (
            notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                setShowNotifications(false);
                if (n.actionType === "friends") {
                  setFriendsInitialSection("requests");
                  setActiveTab("friends");
                } else if (n.actionType === "games") {
                  setActiveTab("games");
                } else {
                  setShowWallet(true);
                }
              }}
              className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${
                n.read
                  ? "border-white/10 bg-[#170B2B]/60 opacity-75"
                  : "border-[#BD83FF]/35 bg-[#34145B]"
              }`}
            >
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#FFD43B]" />
              <div className="flex-1">
                <p className="text-xs font-extrabold text-white">{n.title}</p>
                <p className="mt-0.5 text-xs text-[#D8C9EA]">{n.body}</p>
              </div>
              <span className="text-[10px] text-[#D8C9EA]/70">
                {formatRelativeTime(n.createdAt)}
              </span>
            </button>
          ))
          )}
        </div>
      </BottomSheet>

      {/* Rewards, Daily Spin, Missions & Cosmetics Shop */}
      <RewardsModal
        open={showWallet}
        onClose={() => setShowWallet(false)}
        coins={coins}
        canSpinToday={canSpinToday}
        onSpinWheel={spinDailyWheel}
        missions={missions}
        onClaimMission={claimMission}
        profile={profile}
        onUpdateProfile={onUpdateProfile}
        onSpendCoins={(amount) => addCoins(-amount)}
      />

      {/* Quick Profile Modal */}
      <Modal
        open={showProfileMenu}
        onClose={() => setShowProfileMenu(false)}
        title="Your Profile"
      >
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={profile.avatarUrl}
              alt={profile.name}
              className="h-14 w-14 rounded-full object-cover ring-2 ring-[#BD83FF]"
            />
            <div>
              <p className="text-base font-extrabold text-white">
                {profile.avatar} {profile.name}
              </p>
              <p className="font-mono text-xs text-[#FFD43B]">{myFriendCode}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setShowProfileMenu(false);
                setActiveTab("stats");
              }}
              className="w-full rounded-2xl bg-[#34145B] py-2.5 text-sm font-extrabold text-[#FFD43B] ring-1 ring-[#FFD43B]/40"
            >
              View Stats
            </button>
            <button
              type="button"
              onClick={() => {
                setShowProfileMenu(false);
                setActiveTab("settings");
              }}
              className="w-full rounded-2xl bg-[#942EFF] py-2.5 text-sm font-extrabold text-white"
            >
              Edit Profile
            </button>
          </div>

          {onOpenAuth && (
            <button
              type="button"
              onClick={() => {
                setShowProfileMenu(false);
                onOpenAuth();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#19E58B]/40 bg-[#19E58B]/15 py-2.5 text-sm font-extrabold text-[#19E58B] hover:bg-[#19E58B]/25"
            >
              <Cloud className="h-4 w-4" />
              <span>
                {profile.authSessionToken &&
                (profile.linkedProviders?.phone || profile.linkedProviders?.googleEmail)
                  ? "Cloud Account Linked (Manage)"
                  : "Sign In with Phone / Google"}
              </span>
            </button>
          )}
        </div>
      </Modal>

      {/* All Recent Activity Sheet */}
      <BottomSheet
        open={showAllActivity}
        onClose={() => setShowAllActivity(false)}
        title="Activity History"
      >
        <div className="max-h-72 divide-y divide-white/10 overflow-y-auto">
          {activities.map((item) => (
            <ActivityItem key={item.id} activity={item} />
          ))}
        </div>
      </BottomSheet>

      <CustomAvatarModal
        open={showCustomAvatar}
        onClose={() => setShowCustomAvatar(false)}
        initialEmoji={profile.avatar}
        initialColor={profile.color}
        onSave={(avatarUrl, emoji) =>
          onUpdateProfile({ ...profile, avatarUrl, avatar: emoji })
        }
      />

      <GameRulesModal
        gameId={previewGameId}
        open={Boolean(previewGameId)}
        onClose={() => setPreviewGameId(null)}
        onPlayNow={(gid) => {
          setPreviewGameId(null);
          handleQuickGameClick(gid);
        }}
      />

      <OnboardingTutorialModal
        pageId="home"
        open={showHomeTutorial}
        onClose={() => {
          markPageTutorialSeen("home");
          setShowHomeTutorial(false);
        }}
      />
    </div>
  );
}
