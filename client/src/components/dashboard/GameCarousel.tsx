import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Search,
  Sparkles,
  X
} from "lucide-react";
import { GameCard, type GameCardConfig } from "./GameCard";
import { SectionHeader } from "./SectionHeader";
import {
  buildRecommendedGames,
  DASHBOARD_GAMES,
  GAME_COLLECTIONS,
  getGamesByIds,
  RECOMMENDED_GAMES,
  type GameCollectionId
} from "./gameCollections";

export { buildRecommendedGames, DASHBOARD_GAMES, GAME_COLLECTIONS, getGamesByIds, RECOMMENDED_GAMES };
export type { GameCollectionId };

interface GameCarouselProps {
  winsByGame?: Record<string, number>;
  playedByGame?: Record<string, number>;
  onSelectGame: (game: GameCardConfig["id"]) => void;
  onPreviewGame?: (game: GameCardConfig["id"]) => void;
  onSeeAll: () => void;
}

export function GameCarousel({
  winsByGame,
  playedByGame,
  onSelectGame,
  onPreviewGame,
  onSeeAll
}: GameCarouselProps) {
  const [selectedFolder, setSelectedFolder] = useState<GameCollectionId | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const recRailRef = useRef<HTMLDivElement | null>(null);

  const recommendedEntries = buildRecommendedGames(playedByGame);

  const slideRecommended = (dir: -1 | 1) => {
    recRailRef.current?.scrollBy({ left: dir * 240, behavior: "smooth" });
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const searchResults = trimmedQuery
    ? DASHBOARD_GAMES.filter(
        (g) =>
          g.title.toLowerCase().includes(trimmedQuery) ||
          g.subtitle.toLowerCase().includes(trimmedQuery) ||
          g.id.toLowerCase().includes(trimmedQuery)
      )
    : [];

  const visibleCollections = selectedFolder
    ? GAME_COLLECTIONS.filter((c) => c.id === selectedFolder)
    : GAME_COLLECTIONS;

  return (
    <div className="space-y-4">
      {/* Recommended Section (Slidable Carousel: 2 Most Played + Imposter + Mafia) */}
      <section className="mt-3.5 px-3">
        <div className="flex items-center justify-between gap-2">
          <SectionHeader
            icon={<Sparkles className="h-5 w-5 text-[#FFD43B]" />}
            title="Recommended"
            actionLabel="All Games"
            onAction={onSeeAll}
          />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => slideRecommended(-1)}
              aria-label="Slide recommended left"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#230D40]/90 text-[#D8C9EA] hover:border-[#FFD43B] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => slideRecommended(1)}
              aria-label="Slide recommended right"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#230D40]/90 text-[#D8C9EA] hover:border-[#FFD43B] hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={recRailRef}
          className="no-scrollbar mt-2.5 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
        >
          {recommendedEntries.map(({ game, badge }) => (
            <div key={game.id} className="w-[164px] shrink-0 snap-start sm:w-[192px]">
              <GameCard
                {...game}
                badge={badge}
                wins={winsByGame?.[game.id] ?? 0}
                onPlay={onSelectGame}
                onPreview={onPreviewGame}
                fullWidth
              />
            </div>
          ))}
        </div>
      </section>

      {/* Game Collection Folders + Instant Search */}
      <section className="px-3">
        <div className="flex items-center justify-between gap-2">
          <SectionHeader
            icon={<FolderOpen className="h-5 w-5 text-[#BD83FF]" />}
            title="Collections"
            actionLabel={selectedFolder ? "All Folders" : "See All"}
            onAction={selectedFolder ? () => setSelectedFolder(null) : onSeeAll}
          />
        </div>

        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#BD83FF]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search all ${DASHBOARD_GAMES.length} games (e.g. Connect 4, Teen Patti, Bluff)...`}
            className="w-full rounded-2xl border border-[#BD83FF]/30 bg-[#1B0933]/90 py-2 pl-8 pr-8 text-xs font-semibold text-white placeholder:text-[#D8C9EA]/55 outline-none focus:border-[#FFD43B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-0.5 text-[#D8C9EA]"
              aria-label="Clear game search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {trimmedQuery ? (
          <div className="mt-3">
            {searchResults.length > 0 ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {searchResults.map((game) => (
                  <GameCard
                    key={game.id}
                    {...game}
                    wins={winsByGame?.[game.id] ?? 0}
                    onPlay={onSelectGame}
                    onPreview={onPreviewGame}
                    fullWidth
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-white/10 bg-[#1B0933]/75 py-4 text-center text-xs font-semibold text-[#D8C9EA]">
                No games matching &ldquo;{searchQuery.trim()}&rdquo;
              </p>
            )}
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {GAME_COLLECTIONS.map((col, colIdx) => {
              const games = getGamesByIds(col.gameIds);
              const active = selectedFolder === col.id;
              const isLastOddMobile =
                GAME_COLLECTIONS.length % 2 === 1 && colIdx === GAME_COLLECTIONS.length - 1;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() =>
                    setSelectedFolder((prev) => (prev === col.id ? null : col.id))
                  }
                  className={`group relative flex min-h-[144px] flex-col justify-between overflow-hidden rounded-[24px] border bg-gradient-to-br p-4 text-left transition active:scale-[0.97] ${col.folderGradient} ${
                    isLastOddMobile ? "col-span-2 sm:col-span-1" : ""
                  } ${
                    active
                      ? "border-[#FFD43B] ring-2 ring-[#FFD43B]/55 shadow-xl"
                      : `${col.borderClass} hover:border-[#BD83FF]/70`
                  }`}
                >
                  {/* Folder Tab Top & Stacked Preview Thumbnails */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex -space-x-2.5">
                      {games.slice(0, 3).map((g, idx) => (
                        <img
                          key={g.id}
                          src={g.image}
                          alt={g.title}
                          style={{ zIndex: 10 - idx }}
                          className="h-11 w-11 rounded-2xl border-2 border-white/50 object-cover shadow-lg"
                        />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-black text-[#FFD43B]">
                      <span>{games.length}</span>
                      {active ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </div>

                  <div className="mt-3">
                    <p className="flex items-center gap-1.5 font-display text-[15px] font-bold leading-snug text-white sm:text-base">
                      <span>{col.emoji}</span>
                      <span className="truncate">{col.title}</span>
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs font-medium text-[#D8C9EA]">
                      {col.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Grouped Collection Sections */}
      {!trimmedQuery &&
        visibleCollections.map((col) => {
        const games = getGamesByIds(col.gameIds);
        return (
          <section key={col.id} className="px-3">
            <SectionHeader
              icon={<span className="text-lg leading-none">{col.emoji}</span>}
              title={col.title}
              actionLabel={
                selectedFolder === col.id
                  ? "Show All"
                  : `${games.length} Games`
              }
              onAction={() =>
                setSelectedFolder((prev) => (prev === col.id ? null : col.id))
              }
            />

            <div
              className={
                selectedFolder === col.id
                  ? "mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                  : "no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:gap-2.5 sm:overflow-visible"
              }
            >
              {games.map((game) => (
                <GameCard
                  key={game.id}
                  {...game}
                  wins={winsByGame?.[game.id] ?? 0}
                  onPlay={onSelectGame}
                  onPreview={onPreviewGame}
                  fullWidth={selectedFolder === col.id}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
