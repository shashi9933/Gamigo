import type { GameId } from "@shared/engine";
import type { GuestProfile } from "../utils/profile";
import type { OpenPublicRoom } from "./friendService";

export type CommunityChannelId = "general" | "deduction" | "cards" | "duels" | "party";

export interface CommunityChannelDef {
  id: CommunityChannelId;
  slug: string;
  title: string;
  emoji: string;
  description: string;
}

export interface ChannelMessage {
  id: string;
  channelId: CommunityChannelId;
  kind: "text" | "lfg_room";
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  roomCode?: string;
  game?: GameId;
  maxPlayers?: number;
  livePlayerCount?: number;
  liveMaxPlayers?: number;
  liveRoomOpen?: boolean;
  requireApproval?: boolean;
  createdAt: number;
}

export interface LfgPlayer {
  playerId: string;
  name: string;
  avatar: string;
  lfgTag: string;
  lfgCategory: string;
  totalWins: number;
  totalGames: number;
  bestStreak: number;
  updatedAt: number;
}

export interface ClubJoinRequest {
  id: string;
  clubId: string;
  playerId: string;
  name: string;
  avatar: string;
  note: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: number;
}

export interface CommunityClub {
  id: string;
  name: string;
  emoji: string;
  description: string;
  category: string;
  joinMode: "open" | "request";
  ownerId: string;
  ownerName: string;
  memberCount: number;
  isMember: boolean;
  isOwner: boolean;
  hasPendingRequest: boolean;
  pendingRequests: ClubJoinRequest[];
  createdAt: number;
}

export const LFG_UPDATED_EVENT = "gamito:lfg-updated";
const LFG_STORAGE_KEY = "gamito_lfg_status_v1";

export interface LocalLfgStatus {
  lfgTag: string | null;
  lfgCategory: string | null;
}

export function loadLfgStatus(): LocalLfgStatus {
  try {
    const raw = localStorage.getItem(LFG_STORAGE_KEY);
    if (!raw) return { lfgTag: null, lfgCategory: null };
    const parsed = JSON.parse(raw) as Partial<LocalLfgStatus>;
    return {
      lfgTag: typeof parsed.lfgTag === "string" && parsed.lfgTag ? parsed.lfgTag : null,
      lfgCategory: typeof parsed.lfgCategory === "string" && parsed.lfgCategory ? parsed.lfgCategory : null
    };
  } catch {
    return { lfgTag: null, lfgCategory: null };
  }
}

export function saveLfgStatus(lfgTag: string | null, lfgCategory: string | null): void {
  try {
    localStorage.setItem(LFG_STORAGE_KEY, JSON.stringify({ lfgTag, lfgCategory }));
    window.dispatchEvent(new CustomEvent(LFG_UPDATED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export const DEFAULT_CHANNELS: CommunityChannelDef[] = [
  { id: "general", slug: "#general-lounge", title: "General", emoji: "🌐", description: "All games, chill chat & open lobbies" },
  { id: "deduction", slug: "#social-deduction", title: "Deduction", emoji: "🎭", description: "Imposter, Mafia, Werewolf & Spyfall squads" },
  { id: "cards", slug: "#card-tables", title: "Card Tables", emoji: "🃏", description: "Poker, Teen Patti, Bluff, UNO & Blackjack" },
  { id: "duels", slug: "#1v1-arena", title: "1v1 Arena", emoji: "⚔️", description: "Chess, Checkers, Carrom, Battleship & Othello" },
  { id: "party", slug: "#party-word", title: "Party & Word", emoji: "🎲", description: "Scribble, Ludo, Dominoes, Wordle & Crossplay" }
];

export function channelForGame(game: GameId): CommunityChannelId {
  if (
    game === "imposter" ||
    game === "mafia" ||
    game === "werewolf" ||
    game === "spyfall" ||
    game === "codenames"
  ) {
    return "deduction";
  }
  if (
    game === "uno" ||
    game === "poker" ||
    game === "bluff" ||
    game === "teenpatti" ||
    game === "blackjack" ||
    game === "coup" ||
    game === "callbreak" ||
    game === "rummy"
  ) {
    return "cards";
  }
  if (
    game === "connect4" ||
    game === "tictactoe" ||
    game === "dots" ||
    game === "rps" ||
    game === "chess" ||
    game === "checkers" ||
    game === "othello" ||
    game === "battleship" ||
    game === "mancala" ||
    game === "carrom" ||
    game === "pocket-tanks" ||
    game === "tank-ultra" ||
    game === "divyastra"
  ) {
    return "duels";
  }
  if (
    game === "ludo" ||
    game === "snakes" ||
    game === "scribble" ||
    game === "dominoes" ||
    game === "gartic" ||
    game === "mindsync" ||
    game === "wordle" ||
    game === "crossword" ||
    game === "crossplay" ||
    game === "categories" ||
    game === "group4"
  ) {
    return "party";
  }
  return "general";
}

export async function fetchChannelFeed(channelId: CommunityChannelId): Promise<{
  channels: CommunityChannelDef[];
  messages: ChannelMessage[];
}> {
  try {
    const res = await fetch(`/api/community/channels?channel=${encodeURIComponent(channelId)}`);
    if (!res.ok) return { channels: DEFAULT_CHANNELS, messages: [] };
    const data = (await res.json()) as {
      channels?: CommunityChannelDef[];
      messages?: ChannelMessage[];
    };
    return {
      channels: Array.isArray(data.channels) && data.channels.length > 0 ? data.channels : DEFAULT_CHANNELS,
      messages: Array.isArray(data.messages) ? data.messages : []
    };
  } catch {
    return { channels: DEFAULT_CHANNELS, messages: [] };
  }
}

export async function postChannelMessage(input: {
  channelId: CommunityChannelId;
  kind: "text" | "lfg_room";
  profile: GuestProfile;
  text: string;
  roomCode?: string;
  game?: GameId;
  maxPlayers?: number;
  requireApproval?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/community/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelId: input.channelId,
        kind: input.kind,
        authorId: input.profile.playerId,
        authorName: input.profile.name,
        authorAvatar: input.profile.avatarUrl.startsWith("data:")
          ? "/assets/avatars/avatar-default.jpg"
          : input.profile.avatarUrl,
        text: input.text,
        roomCode: input.roomCode,
        game: input.game,
        maxPlayers: input.maxPlayers,
        requireApproval: input.requireApproval
      })
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: "Network error" };
  }
}

export async function fetchLfgDirectory(viewerId: string): Promise<{
  players: LfgPlayer[];
  openRooms: OpenPublicRoom[];
}> {
  try {
    const res = await fetch(`/api/community/lfg?viewerId=${encodeURIComponent(viewerId)}`);
    if (!res.ok) return { players: [], openRooms: [] };
    const data = (await res.json()) as {
      players?: LfgPlayer[];
      openRooms?: OpenPublicRoom[];
    };
    return {
      players: Array.isArray(data.players) ? data.players : [],
      openRooms: Array.isArray(data.openRooms) ? data.openRooms : []
    };
  } catch {
    return { players: [], openRooms: [] };
  }
}

export async function fetchCommunityClubs(viewerId: string): Promise<CommunityClub[]> {
  try {
    const res = await fetch(`/api/community/clubs?viewerId=${encodeURIComponent(viewerId)}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { clubs?: CommunityClub[] };
    return Array.isArray(data.clubs) ? data.clubs : [];
  } catch {
    return [];
  }
}

export async function performClubAction(
  body: Record<string, unknown>
): Promise<{ ok: boolean; status?: string; clubId?: string; error?: string }> {
  try {
    const res = await fetch("/api/community/clubs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    return (await res.json()) as { ok: boolean; status?: string; clubId?: string; error?: string };
  } catch {
    return { ok: false, error: "Network error" };
  }
}
