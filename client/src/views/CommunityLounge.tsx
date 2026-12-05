import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  DoorOpen,
  Globe,
  Hash,
  MessageSquare,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  X
} from "lucide-react";
import type { GameId } from "@shared/engine";
import type { CareerStatsState } from "@shared/stats";
import { DASHBOARD_GAMES, GAME_COLLECTIONS } from "../components/dashboard/gameCollections";
import {
  askToJoinFriendRoom,
  localFriendService,
  type OpenPublicRoom
} from "../services/friendService";
import {
  DEFAULT_CHANNELS,
  fetchChannelFeed,
  fetchCommunityClubs,
  fetchLfgDirectory,
  loadLfgStatus,
  performClubAction,
  postChannelMessage,
  saveLfgStatus,
  type ChannelMessage,
  type CommunityChannelDef,
  type CommunityChannelId,
  type CommunityClub,
  type LfgPlayer
} from "../services/communityService";
import type { GuestProfile } from "../utils/profile";
import { triggerHaptic } from "../utils/sound";

interface CommunityLoungeProps {
  profile: GuestProfile;
  stats: CareerStatsState;
  initialSection?: "channels" | "arena" | "clubs";
  onBack: () => void;
  onJoinRoom: (roomCode: string, preferredGame?: GameId) => void;
  onCreatePublicRoom: (game: GameId) => void;
  onMarkPendingJoinRoom?: (roomCode: string | null) => void;
}

const LFG_PRESETS: { tag: string; category: CommunityChannelId }[] = [
  { tag: "Mafia / Imposter · Mic On", category: "deduction" },
  { tag: "Card Tables · Teen Patti / Poker", category: "cards" },
  { tag: "1v1 Arena · Chess / Carrom", category: "duels" },
  { tag: "Party & Word · Any Room", category: "party" }
];

function categoryForGame(game: GameId): CommunityChannelId {
  const col = GAME_COLLECTIONS.find((c) => c.gameIds.includes(game));
  if (!col) return "general";
  if (col.id === "word") return "party";
  return col.id as CommunityChannelId;
}

export function CommunityLounge({
  profile,
  stats,
  initialSection = "channels",
  onBack,
  onJoinRoom,
  onCreatePublicRoom,
  onMarkPendingJoinRoom
}: CommunityLoungeProps) {
  const [section, setSection] = useState<"channels" | "arena" | "clubs">(initialSection);
  const [channels, setChannels] = useState<CommunityChannelDef[]>(DEFAULT_CHANNELS);
  const [activeChannel, setActiveChannel] = useState<CommunityChannelId>("general");
  const [messages, setMessages] = useState<ChannelMessage[]>([]);
  const [msgText, setMsgText] = useState("");
  const [joinNote, setJoinNote] = useState("");
  const [arenaFilter, setArenaFilter] = useState<CommunityChannelId | "all">("all");
  const [openRooms, setOpenRooms] = useState<OpenPublicRoom[]>([]);
  const [lfgPlayers, setLfgPlayers] = useState<LfgPlayer[]>([]);
  const [clubs, setClubs] = useState<CommunityClub[]>([]);
  const [lfgState, setLfgState] = useState(() => loadLfgStatus());
  const [customLfgTag, setCustomLfgTag] = useState("");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [showCreateClub, setShowCreateClub] = useState(false);
  const [clubName, setClubName] = useState("");
  const [clubEmoji, setClubEmoji] = useState("🎭");
  const [clubDesc, setClubDesc] = useState("");
  const [clubCategory, setClubCategory] = useState<CommunityChannelId>("deduction");
  const [clubJoinMode, setClubJoinMode] = useState<"open" | "request">("request");
  const [clubNotes, setClubNotes] = useState<Record<string, string>>({});
  const [sentFriendIds, setSentFriendIds] = useState<Set<string>>(() => new Set());
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  const refreshChannel = useCallback(async () => {
    const res = await fetchChannelFeed(activeChannel);
    setChannels(res.channels);
    setMessages(res.messages);
  }, [activeChannel]);

  const refreshArena = useCallback(async () => {
    const res = await fetchLfgDirectory(profile.playerId);
    setOpenRooms(res.openRooms);
    setLfgPlayers(res.players);
  }, [profile.playerId]);

  const refreshClubs = useCallback(async () => {
    const res = await fetchCommunityClubs(profile.playerId);
    setClubs(res);
  }, [profile.playerId]);

  useEffect(() => {
    if (section === "channels") void refreshChannel();
    else if (section === "arena") void refreshArena();
    else void refreshClubs();

    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (section === "channels") void refreshChannel();
      else if (section === "arena") void refreshArena();
      else void refreshClubs();
    }, 4500);

    return () => window.clearInterval(timer);
  }, [section, refreshChannel, refreshArena, refreshClubs]);

  const totalPendingClubReqs = useMemo(
    () => clubs.reduce((acc, c) => acc + c.pendingRequests.length, 0),
    [clubs]
  );

  const handleSendText = async () => {
    const clean = msgText.trim();
    if (!clean) return;
    triggerHaptic(8);
    setMsgText("");
    const res = await postChannelMessage({
      channelId: activeChannel,
      kind: "text",
      profile,
      text: clean
    });
    if (!res.ok && res.error) {
      showToast(res.error);
      setMsgText(clean);
      return;
    }
    await refreshChannel();
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleRequestOrJoinRoom = async (roomCode: string, game?: GameId, note?: string) => {
    triggerHaptic(10);
    const res = await askToJoinFriendRoom(roomCode, profile, note ?? joinNote, {
      wins: stats.totalWins,
      gamesPlayed: stats.totalGames,
      bestStreak: stats.bestStreak
    });
    if (res.status === "accepted" || res.status === "already_in_room") {
      onMarkPendingJoinRoom?.(null);
      onJoinRoom(roomCode, res.game ?? game);
      return;
    }
    if (res.ok && res.status === "pending") {
      onMarkPendingJoinRoom?.(roomCode);
      setJoinNote("");
      showToast(`Join request sent to room ${roomCode}! Waiting for host approval.`);
      return;
    }
    showToast(`Room ${roomCode} is closed or full.`);
  };

  const toggleLfgBeacon = (tag: string, category: CommunityChannelId) => {
    triggerHaptic(8);
    const nextTag = lfgState.lfgTag === tag ? null : tag;
    const nextCat = nextTag ? category : null;
    saveLfgStatus(nextTag, nextCat);
    setLfgState({ lfgTag: nextTag, lfgCategory: nextCat });
    showToast(
      nextTag ? `Ready beacon live: "${nextTag}"` : "Turned off Looking to Play beacon."
    );
    window.setTimeout(() => void refreshArena(), 400);
  };

  const handleCreateClub = async () => {
    if (clubName.trim().length < 2) {
      showToast("Enter a club name (2+ characters).");
      return;
    }
    const res = await performClubAction({
      action: "create",
      playerId: profile.playerId,
      name: profile.name,
      avatar: profile.avatarUrl,
      clubName: clubName.trim(),
      emoji: clubEmoji || "🎮",
      description: clubDesc.trim() || "Squad for daily multiplayer matches",
      category: clubCategory,
      joinMode: clubJoinMode
    });
    if (!res.ok) {
      showToast(res.error ?? "Could not create club.");
      return;
    }
    setClubName("");
    setClubDesc("");
    setShowCreateClub(false);
    showToast(`Created club "${clubName.trim()}"!`);
    await refreshClubs();
  };

  const filteredRooms = useMemo(() => {
    if (arenaFilter === "all") return openRooms;
    return openRooms.filter((r) => categoryForGame(r.game) === arenaFilter);
  }, [openRooms, arenaFilter]);

  const filteredLfgPlayers = useMemo(() => {
    if (arenaFilter === "all") return lfgPlayers;
    return lfgPlayers.filter(
      (p) => p.lfgCategory === arenaFilter || p.lfgCategory === "general"
    );
  }, [lfgPlayers, arenaFilter]);

  const activeChannelDef =
    channels.find((c) => c.id === activeChannel) ?? DEFAULT_CHANNELS[0]!;

  return (
    <main className="space-y-3 px-3 py-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl bg-[#34145B] p-2 text-white active:scale-95"
            aria-label="Back to home"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              Community Lounge
            </h1>
            <p className="text-[11px] font-semibold text-[#D8C9EA]">
              Channels, LFG Matchmaking &amp; Player Squads
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (section === "channels") void refreshChannel();
            else if (section === "arena") void refreshArena();
            else void refreshClubs();
          }}
          className="rounded-xl border border-[#BD83FF]/30 bg-[#230D40] p-2 text-[#D8C9EA] hover:text-white active:scale-95"
          aria-label="Refresh lounge"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {statusBanner && (
        <div className="rounded-2xl border border-[#FFD43B]/45 bg-[#34145B] px-3 py-2 text-xs font-extrabold text-[#FFD43B] shadow">
          {statusBanner}
        </div>
      )}

      {/* Top Section Tabs (all visible, zero sliding) */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#230D40] p-1">
        <button
          type="button"
          onClick={() => setSection("channels")}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-extrabold transition ${
            section === "channels" ? "bg-[#942EFF] text-white" : "text-[#D8C9EA]"
          }`}
        >
          <Hash className="h-3.5 w-3.5" />
          <span>Channels</span>
        </button>
        <button
          type="button"
          onClick={() => setSection("arena")}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-extrabold transition ${
            section === "arena" ? "bg-[#942EFF] text-white" : "text-[#D8C9EA]"
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>Arena &amp; LFG</span>
        </button>
        <button
          type="button"
          onClick={() => setSection("clubs")}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-extrabold transition ${
            section === "clubs" ? "bg-[#942EFF] text-white" : "text-[#D8C9EA]"
          }`}
        >
          <Shield className="h-3.5 w-3.5" />
          <span>Clubs</span>
          {totalPendingClubReqs > 0 && (
            <span className="rounded-full bg-[#FF304D] px-1.5 text-[10px] font-black text-white">
              {totalPendingClubReqs}
            </span>
          )}
        </button>
      </div>

      {/* SECTION 1: TOPIC CHANNELS */}
      {section === "channels" && (
        <div className="space-y-3">
          {/* All 5 Channel Pills Always Visible */}
          <div className="flex flex-wrap gap-1.5">
            {channels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setActiveChannel(ch.id)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                  activeChannel === ch.id
                    ? "border-[#FFD43B] bg-[#942EFF] text-white shadow"
                    : "border-white/15 bg-[#230D40] text-[#D8C9EA]"
                }`}
              >
                <span>{ch.emoji}</span>
                <span>{ch.title}</span>
              </button>
            ))}
          </div>

          <div className="gm-panel space-y-2.5 p-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div>
                <p className="text-xs font-black text-[#FFD43B]">
                  {activeChannelDef.emoji} {activeChannelDef.slug}
                </p>
                <p className="text-[11px] text-[#D8C9EA]">
                  {activeChannelDef.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onCreatePublicRoom(
                    activeChannel === "deduction"
                      ? "mafia"
                      : activeChannel === "cards"
                        ? "teenpatti"
                        : activeChannel === "duels"
                          ? "chess"
                          : activeChannel === "party"
                            ? "scribble"
                            : "imposter"
                  )
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#FF9E24] px-2.5 py-1.5 text-[11px] font-black text-[#170B2B] shadow active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Host Table</span>
              </button>
            </div>

            {/* Channel Messages + Interactive Room Cards */}
            <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#170B2B]/60 p-5 text-center">
                  <MessageSquare className="mx-auto mb-1.5 h-6 w-6 text-[#BD83FF]/70" />
                  <p className="text-xs font-bold text-white">
                    No messages in {activeChannelDef.slug} yet
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#D8C9EA]">
                    Say hi, broadcast a Looking-to-Play message, or host an open table!
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const gameInfo = m.game
                    ? DASHBOARD_GAMES.find((g) => g.id === m.game)
                    : null;
                  if (m.kind === "lfg_room" && m.roomCode) {
                    const isOpen = m.liveRoomOpen !== false;
                    return (
                      <div
                        key={m.id}
                        className={`rounded-2xl border p-2.5 ${
                          isOpen
                            ? "border-[#19E58B]/45 bg-[#12263A]/85"
                            : "border-white/10 bg-[#170B2B]/70 opacity-75"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            {gameInfo && (
                              <img
                                src={gameInfo.image}
                                alt={gameInfo.title}
                                className="h-10 w-10 shrink-0 rounded-xl object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-black text-white">
                                  {gameInfo?.title ?? m.game?.toUpperCase() ?? "Open Room"}
                                </span>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                                    !isOpen
                                      ? "bg-slate-600/40 text-slate-200"
                                      : m.requireApproval
                                        ? "bg-[#FFD43B]/20 text-[#FFD43B]"
                                        : "bg-[#19E58B]/20 text-[#19E58B]"
                                  }`}
                                >
                                  {!isOpen
                                    ? "Ended / Full"
                                    : m.requireApproval
                                      ? "🛡️ Request & Accept"
                                      : "🟢 Instant Join"}
                                </span>
                              </div>
                              <p className="truncate text-[11px] font-semibold text-[#D8C9EA]">
                                Host: {m.authorName} · #{m.roomCode}
                                {m.livePlayerCount && m.liveMaxPlayers
                                  ? ` · ${m.livePlayerCount}/${m.liveMaxPlayers} Seated`
                                  : m.maxPlayers
                                    ? ` · Max ${m.maxPlayers}`
                                    : ""}
                              </p>
                            </div>
                          </div>

                          {isOpen && m.authorId !== profile.playerId && (
                            <button
                              type="button"
                              onClick={() => void handleRequestOrJoinRoom(m.roomCode!, m.game)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#12C879] px-3 py-1.5 text-[11px] font-black text-[#052918] shadow active:scale-95"
                            >
                              <DoorOpen className="h-3.5 w-3.5" />
                              <span>{m.requireApproval ? "Request Join" : "Join Room"}</span>
                            </button>
                          )}
                        </div>
                        {m.text && (
                          <p className="mt-1.5 rounded-xl bg-black/25 px-2.5 py-1 text-[11px] font-semibold text-white">
                            &ldquo;{m.text}&rdquo;
                          </p>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={m.id}
                      className="flex items-start gap-2 rounded-2xl bg-[#170B2B]/70 px-2.5 py-2"
                    >
                      <img
                        src={m.authorAvatar}
                        alt={m.authorName}
                        className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-[#BD83FF]/40"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-black text-[#FFD43B]">
                            {m.authorName}
                          </span>
                          <span className="text-[9px] text-[#D8C9EA]/60">
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit"
                            })}
                          </span>
                        </div>
                        <p className="mt-0.5 break-words text-xs font-semibold text-white">
                          {m.text}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendText();
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={msgText}
                maxLength={220}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder={`Message ${activeChannelDef.slug}...`}
                className="flex-1 rounded-2xl border border-[#BD83FF]/30 bg-[#170B2B] px-3 py-2 text-xs font-semibold text-white placeholder:text-[#D8C9EA]/50 outline-none focus:border-[#FFD43B]"
              />
              <button
                type="submit"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#FF9E24] text-[#170B2B] shadow active:scale-95"
                aria-label="Send channel message"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 2: PUBLIC ARENA & READY-TO-PLAY LFG */}
      {section === "arena" && (
        <div className="space-y-3">
          {/* Your LFG Beacon Toggle */}
          <section className="gm-panel space-y-2.5 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Radio
                  className={`h-4 w-4 ${
                    lfgState.lfgTag ? "text-[#19E58B] animate-pulse" : "text-[#BD83FF]"
                  }`}
                />
                <span className="text-xs font-black uppercase tracking-wider text-white">
                  {lfgState.lfgTag
                    ? `Live Beacon: ${lfgState.lfgTag}`
                    : "Broadcast 'Ready to Play' Beacon"}
                </span>
              </div>
              {lfgState.lfgTag && (
                <button
                  type="button"
                  onClick={() => toggleLfgBeacon(lfgState.lfgTag!, "general")}
                  className="rounded-full bg-rose-500/25 px-2.5 py-0.5 text-[10px] font-black text-rose-200"
                >
                  Turn Off
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {LFG_PRESETS.map((preset) => {
                const active = lfgState.lfgTag === preset.tag;
                return (
                  <button
                    key={preset.tag}
                    type="button"
                    onClick={() => toggleLfgBeacon(preset.tag, preset.category)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                      active
                        ? "border-[#19E58B] bg-[#12C879] text-[#052918]"
                        : "border-white/15 bg-[#170B2B] text-[#D8C9EA]"
                    }`}
                  >
                    {active ? "🟢 " : ""}
                    {preset.tag}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customLfgTag.trim()) return;
                toggleLfgBeacon(customLfgTag.trim().slice(0, 48), "general");
                setCustomLfgTag("");
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={customLfgTag}
                maxLength={48}
                onChange={(e) => setCustomLfgTag(e.target.value)}
                placeholder="Custom LFG note (e.g. Looking for 1v1 Chess Blitz)"
                className="flex-1 rounded-xl border border-[#BD83FF]/30 bg-[#170B2B] px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-[#FFD43B]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#942EFF] px-3 py-1.5 text-xs font-black text-white"
              >
                Set
              </button>
            </form>
          </section>

          {/* All Category Filters Visible (No Horizontal Slide) */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: "All Categories" },
              { id: "deduction", label: "🎭 Deduction" },
              { id: "cards", label: "🃏 Card Tables" },
              { id: "duels", label: "⚔️ 1v1 Strategy" },
              { id: "party", label: "🎲 Party & Word" }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setArenaFilter(f.id as CommunityChannelId | "all")}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${
                  arenaFilter === f.id
                    ? "border-[#FFD43B] bg-[#942EFF] text-white"
                    : "border-white/15 bg-[#230D40] text-[#D8C9EA]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Join Note Input */}
          <input
            type="text"
            value={joinNote}
            maxLength={60}
            onChange={(e) => setJoinNote(e.target.value)}
            placeholder="Optional intro note sent with your join request (e.g. Mic on!)"
            className="w-full rounded-2xl border border-[#BD83FF]/25 bg-[#1B0933]/90 px-3 py-2 text-xs font-semibold text-white placeholder:text-[#D8C9EA]/55 outline-none focus:border-[#FFD43B]"
          />

          {/* Open Public Rooms */}
          <section className="gm-panel space-y-2.5 p-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#19E58B]">
                <Globe className="h-4 w-4" />
                <span>Open Public Rooms ({filteredRooms.length})</span>
              </p>
              <button
                type="button"
                onClick={() => onCreatePublicRoom("mafia")}
                className="rounded-xl bg-[#FF9E24] px-2.5 py-1 text-[11px] font-black text-[#170B2B]"
              >
                + Host Public
              </button>
            </div>

            {filteredRooms.length === 0 ? (
              <p className="rounded-2xl bg-[#170B2B]/70 py-4 text-center text-xs font-semibold text-[#D8C9EA]">
                No open lobbies matching this filter yet — host one above!
              </p>
            ) : (
              <div className="space-y-2">
                {filteredRooms.map((rm) => {
                  const g = DASHBOARD_GAMES.find((x) => x.id === rm.game);
                  return (
                    <div
                      key={rm.roomCode}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#170B2B]/85 p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={g?.image ?? rm.hostAvatar}
                          alt={rm.game}
                          className="h-10 w-10 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs font-black text-white">
                              {g?.title ?? rm.game.toUpperCase()}
                            </span>
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                                rm.requireApproval
                                  ? "bg-[#FFD43B]/20 text-[#FFD43B]"
                                  : "bg-[#19E58B]/20 text-[#19E58B]"
                              }`}
                            >
                              {rm.requireApproval ? "🛡️ Approval" : "🟢 Open"}
                            </span>
                          </div>
                          <p className="truncate text-[11px] font-semibold text-[#D8C9EA]">
                            Host: {rm.hostName} · {rm.playerCount}/{rm.maxPlayers} · #{rm.roomCode}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRequestOrJoinRoom(rm.roomCode, rm.game)}
                        className="shrink-0 rounded-xl bg-[#12C879] px-3 py-1.5 text-[11px] font-black text-[#052918] shadow active:scale-95"
                      >
                        {rm.requireApproval ? "Ask to Join" : "Join Now"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Players Ready to Play */}
          <section className="gm-panel space-y-2 p-3">
            <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#FFD43B]">
              <Sparkles className="h-4 w-4" />
              <span>Players Ready to Play ({filteredLfgPlayers.length})</span>
            </p>
            {filteredLfgPlayers.length === 0 ? (
              <p className="rounded-2xl bg-[#170B2B]/70 py-3 text-center text-xs font-semibold text-[#D8C9EA]">
                No players broadcasting LFG right now — flip your Ready beacon on above!
              </p>
            ) : (
              <div className="space-y-2">
                {filteredLfgPlayers.map((pl) => (
                  <div
                    key={pl.playerId}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#170B2B]/80 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img
                        src={pl.avatar}
                        alt={pl.name}
                        className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-[#19E58B]/60"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black text-white">
                          {pl.name}
                          <span className="ml-1.5 text-[10px] font-bold text-[#FFD43B]">
                            {pl.totalWins}W · {pl.totalGames}G · {pl.bestStreak}🔥
                          </span>
                        </p>
                        <p className="truncate text-[11px] font-bold text-[#19E58B]">
                          🟢 {pl.lfgTag}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={sentFriendIds.has(pl.playerId)}
                      onClick={() => {
                        setSentFriendIds((prev) => new Set([...prev, pl.playerId]));
                        void localFriendService.sendRequest(pl.playerId, profile);
                        showToast(`Friend request sent to ${pl.name}!`);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#34145B] px-2.5 py-1.5 text-[11px] font-extrabold text-[#FFD43B] disabled:opacity-50"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>{sentFriendIds.has(pl.playerId) ? "Sent" : "Add"}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 3: CLUBS / SQUADS */}
      {section === "clubs" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#BD83FF]">
              Game Squads &amp; Clubs ({clubs.length})
            </p>
            <button
              type="button"
              onClick={() => setShowCreateClub((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#FF9E24] px-3 py-1.5 text-xs font-black text-[#170B2B] shadow"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showCreateClub ? "Close" : "Create Club"}</span>
            </button>
          </div>

          {showCreateClub && (
            <div className="gm-panel space-y-2.5 p-3.5">
              <p className="text-xs font-black text-[#FFD43B]">New Community Club</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={clubEmoji}
                  maxLength={4}
                  onChange={(e) => setClubEmoji(e.target.value)}
                  className="w-14 rounded-xl border border-[#BD83FF]/30 bg-[#170B2B] px-2 py-2 text-center text-sm"
                />
                <input
                  type="text"
                  value={clubName}
                  maxLength={32}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="Club name (e.g. Midnight Mafia)"
                  className="flex-1 rounded-xl border border-[#BD83FF]/30 bg-[#170B2B] px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#FFD43B]"
                />
              </div>
              <input
                type="text"
                value={clubDesc}
                maxLength={100}
                onChange={(e) => setClubDesc(e.target.value)}
                placeholder="Description (e.g. Daily voice Mafia & Teen Patti tables)"
                className="w-full rounded-xl border border-[#BD83FF]/30 bg-[#170B2B] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-[#FFD43B]"
              />
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_CHANNELS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setClubCategory(c.id)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                      clubCategory === c.id
                        ? "bg-[#942EFF] text-white"
                        : "bg-[#170B2B] text-[#D8C9EA]"
                    }`}
                  >
                    {c.emoji} {c.title}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setClubJoinMode("request")}
                  className={`rounded-xl py-2 text-xs font-extrabold ${
                    clubJoinMode === "request"
                      ? "bg-[#FFD43B] text-[#170B2B]"
                      : "bg-[#170B2B] text-[#D8C9EA]"
                  }`}
                >
                  🛡️ Request &amp; Approve
                </button>
                <button
                  type="button"
                  onClick={() => setClubJoinMode("open")}
                  className={`rounded-xl py-2 text-xs font-extrabold ${
                    clubJoinMode === "open"
                      ? "bg-[#19E58B] text-[#052918]"
                      : "bg-[#170B2B] text-[#D8C9EA]"
                  }`}
                >
                  🟢 Open Instant Join
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleCreateClub()}
                className="gm-create-btn w-full rounded-xl py-2.5 text-xs font-black"
              >
                Create Club
              </button>
            </div>
          )}

          {clubs.length === 0 ? (
            <div className="gm-panel p-6 text-center">
              <Users className="mx-auto mb-2 h-7 w-7 text-[#BD83FF]/70" />
              <p className="text-sm font-bold text-white">No clubs created yet</p>
              <p className="mt-1 text-xs text-[#D8C9EA]">
                Start the first squad for your favorite games and approve members!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {clubs.map((club) => (
                <div
                  key={club.id}
                  className="gm-panel space-y-2.5 border border-[#BD83FF]/30 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-lg">{club.emoji}</span>
                        <h3 className="truncate font-display text-base font-bold text-white">
                          {club.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                            club.joinMode === "request"
                              ? "bg-[#FFD43B]/20 text-[#FFD43B]"
                              : "bg-[#19E58B]/20 text-[#19E58B]"
                          }`}
                        >
                          {club.joinMode === "request" ? "Approval" : "Open"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#D8C9EA]">{club.description}</p>
                      <p className="mt-1 text-[10.5px] font-bold text-[#BD83FF]">
                        Owner: {club.ownerName} · {club.memberCount}{" "}
                        {club.memberCount === 1 ? "Member" : "Members"}
                      </p>
                    </div>

                    {club.isMember ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-xl bg-[#19E58B]/20 px-2.5 py-1 text-[11px] font-black text-[#19E58B]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {club.isOwner ? "Owner" : "Joined"}
                        </span>
                        {!club.isOwner && (
                          <button
                            type="button"
                            onClick={() =>
                              void performClubAction({
                                action: "leave",
                                clubId: club.id,
                                playerId: profile.playerId
                              }).then(() => refreshClubs())
                            }
                            className="rounded-xl bg-white/10 px-2 py-1 text-[10px] font-bold text-[#D8C9EA]"
                          >
                            Leave
                          </button>
                        )}
                      </div>
                    ) : club.hasPendingRequest ? (
                      <span className="shrink-0 rounded-xl bg-[#FFD43B]/20 px-2.5 py-1 text-[11px] font-black text-[#FFD43B]">
                        Pending…
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void performClubAction({
                            action: "join",
                            clubId: club.id,
                            playerId: profile.playerId,
                            name: profile.name,
                            avatar: profile.avatarUrl,
                            note: clubNotes[club.id] ?? ""
                          }).then((res) => {
                            showToast(
                              res.status === "pending"
                                ? `Request sent to ${club.name}!`
                                : `Joined ${club.name}!`
                            );
                            return refreshClubs();
                          })
                        }
                        className="shrink-0 rounded-xl bg-[#12C879] px-3 py-1.5 text-[11px] font-black text-[#052918] shadow active:scale-95"
                      >
                        {club.joinMode === "request" ? "Request Join" : "Join Club"}
                      </button>
                    )}
                  </div>

                  {!club.isMember && !club.hasPendingRequest && club.joinMode === "request" && (
                    <input
                      type="text"
                      maxLength={80}
                      value={clubNotes[club.id] ?? ""}
                      onChange={(e) =>
                        setClubNotes((prev) => ({ ...prev, [club.id]: e.target.value }))
                      }
                      placeholder="Optional note to club owner (e.g. Play daily nights, mic on)"
                      className="w-full rounded-xl border border-white/15 bg-[#170B2B] px-3 py-1.5 text-[11px] font-semibold text-white outline-none focus:border-[#FFD43B]"
                    />
                  )}

                  {/* Owner Incoming Club Join Requests */}
                  {club.isOwner && club.pendingRequests.length > 0 && (
                    <div className="space-y-1.5 rounded-2xl border border-[#FFD43B]/40 bg-[#FFD43B]/10 p-2.5">
                      <p className="text-[10.5px] font-black uppercase tracking-wider text-[#FFD43B]">
                        Pending Join Requests ({club.pendingRequests.length})
                      </p>
                      {club.pendingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-black/35 px-2.5 py-1.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <img
                              src={req.avatar}
                              alt={req.name}
                              className="h-7 w-7 shrink-0 rounded-full object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold text-white">
                                {req.name}
                              </p>
                              {req.note && (
                                <p className="truncate text-[10px] text-[#FFD43B]">
                                  &ldquo;{req.note}&rdquo;
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void performClubAction({
                                  action: "respond_request",
                                  requestId: req.id,
                                  viewerId: profile.playerId,
                                  accept: true
                                }).then(() => refreshClubs())
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#12C879] px-2.5 py-1 text-[10.5px] font-black text-[#052918]"
                            >
                              <Check className="h-3 w-3" />
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void performClubAction({
                                  action: "respond_request",
                                  requestId: req.id,
                                  viewerId: profile.playerId,
                                  accept: false
                                }).then(() => refreshClubs())
                              }
                              className="rounded-lg bg-rose-500/25 p-1 text-rose-200"
                              aria-label="Decline request"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
