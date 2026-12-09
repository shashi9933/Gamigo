import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  History,
  Medal,
  RefreshCw,
  Star,
  Trophy
} from "lucide-react";
import type { GameId } from "@shared/engine";
import {
  ACHIEVEMENT_DEFS,
  ALL_GAME_IDS,
  getCareerRankTier,
  type CareerStatsState,
  type GlobalLeaderboardEntry
} from "@shared/stats";
import type { GuestProfile } from "../utils/profile";
import { getAchievementMetricValue, getTopPlayedGame } from "../utils/careerStats";
import { formatRelativeTime } from "../hooks/useDashboard";
import { DASHBOARD_GAMES } from "../components/dashboard/GameCarousel";

interface StatsViewProps {
  stats: CareerStatsState;
  profile: GuestProfile;
  coins: number;
  onBack: () => void;
  onPlayGame: (game: GameId) => void;
}

type StatsTab = "overview" | "games" | "history" | "ranks";

const GAME_META: Record<GameId, { title: string; emoji: string; accent: string }> = {
  uno: { title: "UNO", emoji: "🃏", accent: "#EF4444" },
  poker: { title: "Poker", emoji: "♠️", accent: "#10B981" },
  ludo: { title: "Ludo", emoji: "🎲", accent: "#F59E0B" },
  snakes: { title: "Snakes & Ladders", emoji: "🐍", accent: "#22C55E" },
  wordle: { title: "Wordle Party", emoji: "🟩", accent: "#34D399" },
  scribble: { title: "Scribble", emoji: "🎨", accent: "#EC4899" },
  crossword: { title: "Crossword", emoji: "🧩", accent: "#8B5CF6" },
  crossplay: { title: "NYT Crossplay", emoji: "🔡", accent: "#38BDF8" },
  imposter: { title: "Imposter", emoji: "🎭", accent: "#F472B6" },
  spyfall: { title: "Spyfall", emoji: "🕵️", accent: "#22D3EE" },
  werewolf: { title: "Werewolf", emoji: "🐺", accent: "#818CF8" },
  mafia: { title: "Mafia", emoji: "🕶️", accent: "#FF304D" },
  connect4: { title: "Connect 4", emoji: "🔵", accent: "#3B82F6" },
  tictactoe: { title: "Tic-Tac-Toe", emoji: "❌", accent: "#22D3EE" },
  dots: { title: "Dots & Boxes", emoji: "🟦", accent: "#38BDF8" },
  rps: { title: "RPS Showdown", emoji: "✊", accent: "#FB923C" },
  bluff: { title: "Bluff (Cheat)", emoji: "🎭", accent: "#FB7185" },
  teenpatti: { title: "Teen Patti", emoji: "🪙", accent: "#10B981" },
  blackjack: { title: "Blackjack 21", emoji: "🃏", accent: "#FDE047" },
  chess: { title: "Chess Blitz", emoji: "♟️", accent: "#818CF8" },
  checkers: { title: "Checkers", emoji: "🔴", accent: "#F87171" },
  othello: { title: "Othello", emoji: "⚫", accent: "#34D399" },
  battleship: { title: "Battleship", emoji: "🚢", accent: "#38BDF8" },
  mancala: { title: "Mancala", emoji: "🪨", accent: "#FBBF24" },
  carrom: { title: "Carrom Striker", emoji: "🎯", accent: "#F59E0B" },
  dominoes: { title: "Dominoes", emoji: "🁣", accent: "#94A3B8" },
  codenames: { title: "Codewords", emoji: "🕵️", accent: "#38BDF8" },
  gartic: { title: "Draw Chain", emoji: "🎨", accent: "#F472B6" },
  mindsync: { title: "Mind Sync", emoji: "🧠", accent: "#22D3EE" },
  coup: { title: "Court Bluff", emoji: "👑", accent: "#FB7185" },
  callbreak: { title: "Callbreak", emoji: "♠️", accent: "#60A5FA" },
  rummy: { title: "Gin Rummy", emoji: "🃏", accent: "#34D399" },
  categories: { title: "Categories", emoji: "🔤", accent: "#FBBF24" },
  group4: { title: "Group 4", emoji: "🟦", accent: "#A78BFA" },
  "pocket-tanks": { title: "Tank Blitz", emoji: "🚀", accent: "#38BDF8" },
  "tank-ultra": { title: "Tank Ultra", emoji: "⚡", accent: "#22D3EE" },
  divyastra: { title: "DIVYASTRA", emoji: "🏹", accent: "#FACC15" }
};

export function Stats({ stats, profile, coins, onBack, onPlayGame }: StatsViewProps) {
  const [subTab, setSubTab] = useState<StatsTab>("overview");
  const [rankMode, setRankMode] = useState<"trophies" | "leaderboard">("trophies");
  const [lbSort, setLbSort] = useState<"points" | "wins" | "streak" | "coins">("wins");
  const [leaderboard, setLeaderboard] = useState<GlobalLeaderboardEntry[]>([]);
  const [loadingLb, setLoadingLb] = useState(false);

  const rank = getCareerRankTier(stats.xp);
  const xpSpan = Math.max(1, rank.nextXp - rank.minXp);
  const xpPct = Math.min(100, Math.max(4, Math.round(((stats.xp - rank.minXp) / xpSpan) * 100)));
  const winRate =
    stats.totalGames > 0 ? Math.round((stats.totalWins / stats.totalGames) * 100) : 0;
  const topGame = getTopPlayedGame(stats);
  const topGameStat = topGame ? stats.perGame[topGame] : null;
  const maxGameWins = Math.max(
    1,
    ...ALL_GAME_IDS.map((id) => stats.perGame[id]?.wins ?? 0)
  );

  const loadLeaderboard = async (sort: "points" | "wins" | "streak" | "coins") => {
    setLoadingLb(true);
    try {
      const res = await fetch(`/api/leaderboard?sort=${sort}`);
      if (res.ok) {
        const data = (await res.json()) as { entries?: GlobalLeaderboardEntry[] };
        if (Array.isArray(data.entries)) {
          setLeaderboard(data.entries);
        }
      }
    } catch {
      // Offline fallback
    } finally {
      setLoadingLb(false);
    }
  };

  useEffect(() => {
    if (subTab === "ranks" && rankMode === "leaderboard") {
      void loadLeaderboard(lbSort);
    }
  }, [subTab, rankMode, lbSort]);

  const unlockedSet = new Set(stats.unlockedAchievements);

  // Merge local viewer row into leaderboard preview if server hasn't persisted it yet
  const mergedLeaderboard: GlobalLeaderboardEntry[] = (() => {
    const mine: GlobalLeaderboardEntry = {
      playerId: profile.playerId,
      name: profile.name,
      avatar: profile.avatar,
      avatarUrl: profile.avatarUrl,
      equippedFrame: profile.equippedFrame,
      totalWins: stats.totalWins,
      totalGames: stats.totalGames,
      totalPoints: stats.totalPoints,
      bestStreak: stats.bestStreak,
      coins,
      topGame,
      updatedAt: Date.now()
    };
    const withoutMe = leaderboard.filter((e) => e.playerId !== profile.playerId);
    const serverMe = leaderboard.find((e) => e.playerId === profile.playerId);
    const mergedMe: GlobalLeaderboardEntry = serverMe
      ? {
          ...serverMe,
          totalWins: Math.max(serverMe.totalWins, mine.totalWins),
          totalGames: Math.max(serverMe.totalGames, mine.totalGames),
          totalPoints: Math.max(serverMe.totalPoints, mine.totalPoints),
          bestStreak: Math.max(serverMe.bestStreak, mine.bestStreak),
          coins: Math.max(serverMe.coins, mine.coins)
        }
      : mine;
    return [mergedMe, ...withoutMe].sort((a, b) => {
      if (lbSort === "wins") return b.totalWins - a.totalWins || b.totalPoints - a.totalPoints;
      if (lbSort === "coins") return b.coins - a.coins || b.totalPoints - a.totalPoints;
      if (lbSort === "streak") return b.bestStreak - a.bestStreak || b.totalWins - a.totalWins;
      return b.totalPoints - a.totalPoints || b.totalWins - a.totalWins;
    });
  })();

  return (
    <div className="space-y-3 px-3 py-3">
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
            <h1 className="font-display text-2xl font-bold leading-none text-white">
              Stats &amp; Career
            </h1>
            <p className="mt-0.5 text-[11px] font-semibold text-[#D8C9EA]">
              Wins, points &amp; milestones across all 8 games
            </p>
          </div>
        </div>

        <span
          style={{ borderColor: rank.accentColor }}
          className="inline-flex items-center gap-1 rounded-full border bg-[#230D40] px-2.5 py-1 text-[11px] font-black text-white shadow"
        >
          <span>{rank.badge}</span>
          <span>Lv.{rank.level}</span>
        </span>
      </div>

      {/* Career Tier Card */}
      <section className="gm-panel relative overflow-hidden p-3.5">
        <div className="flex items-center gap-3">
          <img
            src={profile.avatarUrl}
            alt={profile.name}
            className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-[#FFD43B]"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate font-display text-lg font-bold text-white">
                {profile.name}
              </p>
              <span
                style={{ color: rank.accentColor }}
                className="shrink-0 text-xs font-black uppercase tracking-wide"
              >
                {rank.title}
              </span>
            </div>

            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#170B2B]">
              <div
                style={{ width: `${xpPct}%`, backgroundColor: rank.accentColor }}
                className="h-full rounded-full transition-[width] duration-300"
              />
            </div>

            <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-[#D8C9EA]">
              <span>{stats.xp} XP</span>
              <span>
                Next tier: {rank.nextXp} XP · {unlockedSet.size}/{ACHIEVEMENT_DEFS.length} Badges
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Sub-navigation */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#230D40] p-1">
        {(
          [
            { id: "overview", label: "Overview", icon: BarChart3 },
            { id: "games", label: "Games", icon: Gamepad2 },
            { id: "history", label: "History", icon: History },
            { id: "ranks", label: "Ranks", icon: Trophy }
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-extrabold transition ${
              subTab === id ? "bg-[#942EFF] text-white shadow" : "text-[#D8C9EA]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {subTab === "overview" && (
        <div className="space-y-3">
          {/* 4 Main Stat Tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="gm-panel p-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#D8C9EA]">
                <span>Games Won</span>
                <Crown className="h-4 w-4 text-[#FFD43B]" />
              </div>
              <p className="mt-1 font-display text-2xl font-black text-white">
                {stats.totalWins}
              </p>
              <p className="text-[11px] font-semibold text-[#19E58B]">
                {stats.totalGames} played · {stats.totalLosses} lost
              </p>
            </div>

            <div className="gm-panel p-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#D8C9EA]">
                <span>Total Points</span>
                <Star className="h-4 w-4 fill-[#FFD43B] text-[#FFD43B]" />
              </div>
              <p className="mt-1 font-display text-2xl font-black text-[#FFD43B]">
                {stats.totalPoints.toLocaleString()}
              </p>
              <p className="text-[11px] font-semibold text-[#D8C9EA]">
                +{stats.totalCoinsEarned.toLocaleString()} coins won
              </p>
            </div>

            <div className="gm-panel p-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#D8C9EA]">
                <span>Win Rate</span>
                <Award className="h-4 w-4 text-[#19E58B]" />
              </div>
              <p className="mt-1 font-display text-2xl font-black text-[#19E58B]">
                {winRate}%
              </p>
              <p className="text-[11px] font-semibold text-[#D8C9EA]">
                Across {ALL_GAME_IDS.filter((id) => stats.perGame[id].gamesPlayed > 0).length}/8 games
              </p>
            </div>

            <div className="gm-panel p-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#D8C9EA]">
                <span>Win Streak</span>
                <Flame className="h-4 w-4 fill-[#FF9E24] text-[#FF9E24]" />
              </div>
              <p className="mt-1 font-display text-2xl font-black text-[#FF9E24]">
                {stats.bestStreak}
              </p>
              <p className="text-[11px] font-semibold text-[#D8C9EA]">
                Current streak: {stats.currentStreak}
              </p>
            </div>
          </div>

          {/* Favorite / Best Performing Game */}
          {topGame && topGameStat ? (
            <section className="gm-panel flex items-center justify-between gap-3 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#34145B] text-2xl ring-1 ring-[#FFD43B]/40">
                  {GAME_META[topGame].emoji}
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#FFD43B]">
                    Top Performing Game
                  </p>
                  <p className="font-display text-lg font-bold text-white">
                    {GAME_META[topGame].title}
                  </p>
                  <p className="text-xs font-semibold text-[#D8C9EA]">
                    {topGameStat.wins}W / {topGameStat.gamesPlayed}G ·{" "}
                    {topGameStat.points.toLocaleString()} pts
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onPlayGame(topGame)}
                className="gm-create-btn shrink-0 rounded-2xl px-3.5 py-2 text-xs font-extrabold"
              >
                Play Now
              </button>
            </section>
          ) : (
            <section className="gm-panel p-4 text-center">
              <p className="text-sm font-extrabold text-white">No finished matches recorded yet</p>
              <p className="mt-1 text-xs text-[#D8C9EA]">
                Finish any multiplayer or bot match to log your wins, points, streaks &amp; coins!
              </p>
            </section>
          )}

          {/* Wins by Game Distribution */}
          <section className="gm-panel space-y-2.5 p-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-white">
                Wins &amp; Points by Game
              </h2>
              <span className="text-[11px] font-bold text-[#D8C9EA]">All 8 Games</span>
            </div>

            <div className="space-y-2">
              {ALL_GAME_IDS.map((id) => {
                const g = stats.perGame[id];
                const meta = GAME_META[id];
                const barWidth = g.wins > 0 ? Math.max(8, Math.round((g.wins / maxGameWins) * 100)) : 0;
                return (
                  <div key={id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-bold text-white">
                        <span>{meta.emoji}</span>
                        <span>{meta.title}</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#D8C9EA]">
                        <strong className="text-[#FFD43B]">{g.wins}W</strong> · {g.gamesPlayed}G ·{" "}
                        {g.points} pts
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#170B2B]">
                      <div
                        style={{ width: `${barWidth}%`, backgroundColor: meta.accent }}
                        className="h-full rounded-full transition-[width] duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: ALL 8 GAMES DETAILED BREAKDOWN */}
      {subTab === "games" && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {DASHBOARD_GAMES.map((card) => {
            const g = stats.perGame[card.id];
            const meta = GAME_META[card.id];
            const rate = g.gamesPlayed > 0 ? Math.round((g.wins / g.gamesPlayed) * 100) : 0;

            return (
              <div key={card.id} className="gm-panel flex flex-col justify-between gap-2.5 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={card.image}
                      alt={card.title}
                      className="h-11 w-11 rounded-xl object-cover ring-1 ring-white/20"
                    />
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        {meta.emoji} {card.title}
                      </h3>
                      <p className="text-[11px] font-semibold text-[#D8C9EA]">
                        {g.gamesPlayed} played · {rate}% win rate
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPlayGame(card.id)}
                    className="rounded-xl bg-[#942EFF] px-2.5 py-1.5 text-[11px] font-extrabold text-white active:scale-95"
                  >
                    Play
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#170B2B]/90 p-2 text-center">
                  <div>
                    <p className="text-[10px] font-bold text-[#D8C9EA]">Wins</p>
                    <p className="font-mono text-sm font-black text-[#19E58B]">{g.wins}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#D8C9EA]">Points</p>
                    <p className="font-mono text-sm font-black text-[#FFD43B]">{g.points}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#D8C9EA]">Best Score</p>
                    <p className="font-mono text-sm font-black text-white">{g.bestMatchScore}</p>
                  </div>
                </div>

                {/* Game-specific Highlights */}
                {card.id === "crossplay" && (g.bestWord || (g.wordsSolved ?? 0) > 0) && (
                  <p className="rounded-xl bg-[#0284C7]/20 px-2.5 py-1 text-[11px] font-bold text-[#7DD3FC]">
                    Best Word: {g.bestWord ?? "—"} ({g.bestWordScore ?? 0} pts) ·{" "}
                    {g.wordsSolved ?? 0} words played
                  </p>
                )}

                {card.id === "wordle" && (
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-[#D8C9EA]">
                      Guess Distribution{" "}
                      {g.bestSolveGuesses ? `· Best: ${g.bestSolveGuesses} guesses` : ""}
                    </p>
                    <div className="grid grid-cols-6 gap-1 text-center">
                      {[1, 2, 3, 4, 5, 6].map((guessCount) => {
                        const count = g.guessDistribution?.[guessCount] ?? 0;
                        return (
                          <div key={guessCount} className="rounded-lg bg-[#170B2B] py-1">
                            <p className="text-[9px] font-bold text-[#D8C9EA]">{guessCount}</p>
                            <p className="font-mono text-[11px] font-black text-[#34D399]">
                              {count}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {card.id === "poker" && (g.biggestPot ?? 0) > 0 && (
                  <p className="rounded-xl bg-[#10B981]/20 px-2.5 py-1 text-[11px] font-bold text-[#6EE7B7]">
                    Peak Stack / Pot: ${(g.biggestPot ?? 0).toLocaleString()}
                  </p>
                )}

                {card.id === "crossword" && (g.wordsSolved ?? 0) > 0 && (
                  <p className="rounded-xl bg-[#8B5CF6]/20 px-2.5 py-1 text-[11px] font-bold text-[#DDD6FE]">
                    Total Clues Solved: {g.wordsSolved}
                  </p>
                )}

                {g.bestStreak >= 2 && (
                  <p className="text-[10.5px] font-bold text-[#FF9E24]">
                    🔥 Best {card.title} Streak: {g.bestStreak}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: MATCH HISTORY */}
      {subTab === "history" && (
        <div className="space-y-2">
          {stats.history.length === 0 ? (
            <div className="gm-panel p-6 text-center text-xs font-semibold text-[#D8C9EA]">
              Your recent matches will appear here automatically after each completed game.
            </div>
          ) : (
            stats.history.map((m) => {
              const meta = GAME_META[m.game];
              return (
                <div
                  key={m.id}
                  className="gm-panel flex items-center justify-between gap-2.5 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg ${
                        m.won
                          ? "bg-[#12C879]/25 ring-1 ring-[#19E58B]/60"
                          : "bg-[#34145B] ring-1 ring-white/15"
                      }`}
                    >
                      {meta.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-black uppercase ${
                            m.won
                              ? "bg-[#12C879] text-[#052918]"
                              : "bg-white/15 text-[#D8C9EA]"
                          }`}
                        >
                          {m.won ? "WIN" : "PLAYED"}
                        </span>
                        <span className="truncate text-xs font-extrabold text-white">
                          {meta.title}
                        </span>
                        <span className="font-mono text-[10px] text-[#BD83FF]">
                          #{m.roomCode}
                        </span>
                      </div>

                      <p className="mt-0.5 truncate text-[11px] text-[#D8C9EA]">
                        {m.highlight ? `${m.highlight} · ` : ""}
                        {m.opponentNames.length > 0
                          ? `vs ${m.opponentNames.slice(0, 3).join(", ")}`
                          : `${m.playersCount} players`}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-mono text-xs font-black text-[#FFD43B]">
                      +{m.pointsEarned} pts
                    </p>
                    <p className="text-[10px] font-bold text-[#19E58B]">
                      +{m.coinsEarned} coins · {formatRelativeTime(m.endedAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: ACHIEVEMENTS & LEADERBOARD */}
      {subTab === "ranks" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#230D40] p-1">
            <button
              type="button"
              onClick={() => setRankMode("trophies")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold ${
                rankMode === "trophies" ? "bg-[#FF9E24] text-[#170B2B]" : "text-[#D8C9EA]"
              }`}
            >
              <Medal className="h-3.5 w-3.5" />
              <span>Trophies ({unlockedSet.size}/{ACHIEVEMENT_DEFS.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setRankMode("leaderboard")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold ${
                rankMode === "leaderboard" ? "bg-[#FF9E24] text-[#170B2B]" : "text-[#D8C9EA]"
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Leaderboard</span>
            </button>
          </div>

          {rankMode === "trophies" ? (
            <div className="space-y-2">
              {ACHIEVEMENT_DEFS.map((def) => {
                const unlocked = unlockedSet.has(def.id);
                const val = Math.min(
                  def.target,
                  getAchievementMetricValue(stats, def.metric)
                );
                const pct = Math.round((val / def.target) * 100);
                return (
                  <div
                    key={def.id}
                    className={`gm-panel flex items-center gap-3 p-3 ${
                      unlocked ? "border-[#FFD43B]/60" : "opacity-80"
                    }`}
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${
                        unlocked
                          ? "bg-[#FFD43B]/20 ring-2 ring-[#FFD43B]"
                          : "bg-[#170B2B] grayscale"
                      }`}
                    >
                      {def.badge}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-extrabold text-white">
                          {def.title}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                            unlocked
                              ? "bg-[#19E58B]/20 text-[#19E58B]"
                              : "bg-[#FFD43B]/15 text-[#FFD43B]"
                          }`}
                        >
                          <Coins className="h-3 w-3" />+{def.rewardCoins}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#D8C9EA]">{def.description}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#170B2B]">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${
                              unlocked ? "bg-[#19E58B]" : "bg-[#942EFF]"
                            }`}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-bold text-[#D8C9EA]">
                          {val}/{def.target}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {(["wins", "points", "streak", "coins"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setLbSort(s)}
                      className={`rounded-full px-3 py-1 text-[11px] font-extrabold capitalize ${
                        lbSort === s
                          ? "bg-[#FFD43B] text-[#170B2B]"
                          : "bg-[#34145B] text-[#D8C9EA]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void loadLeaderboard(lbSort)}
                  className="rounded-full bg-[#34145B] p-1.5 text-[#D8C9EA] active:scale-95"
                  title="Refresh Leaderboard"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingLb ? "animate-spin" : ""}`} />
                </button>
              </div>

              <div className="space-y-2">
                {mergedLeaderboard.map((entry, idx) => {
                  const isMe = entry.playerId === profile.playerId;
                  return (
                    <div
                      key={entry.playerId}
                      className={`gm-panel flex items-center justify-between gap-2 px-3 py-2.5 ${
                        isMe ? "border-[#FFD43B]/70 bg-[#361666]" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-black ${
                            idx === 0
                              ? "bg-[#FFD43B] text-[#170B2B]"
                              : idx === 1
                                ? "bg-slate-200 text-slate-900"
                                : idx === 2
                                  ? "bg-amber-600 text-white"
                                  : "bg-[#170B2B] text-[#D8C9EA]"
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <img
                          src={entry.avatarUrl || "/assets/avatars/avatar-default.jpg"}
                          alt={entry.name}
                          className="h-9 w-9 shrink-0 rounded-full object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-white">
                            {entry.name} {isMe ? "(You)" : ""}
                          </p>
                          <p className="text-[10.5px] font-semibold text-[#D8C9EA]">
                            {entry.totalWins}W · {entry.totalGames}G · Streak {entry.bestStreak}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-mono text-xs font-black text-[#FFD43B]">
                          {lbSort === "wins"
                            ? `${entry.totalWins} Wins`
                            : lbSort === "streak"
                              ? `🔥 ${entry.bestStreak}`
                              : lbSort === "coins"
                                ? `${entry.coins.toLocaleString()} 💰`
                                : `${entry.totalPoints.toLocaleString()} pts`}
                        </p>
                        <p className="text-[10px] text-[#D8C9EA]">
                          {entry.totalPoints.toLocaleString()} pts
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
