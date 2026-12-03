import { useState } from "react";
import { Bot, Check, Send, SlidersHorizontal, Trash2, UserPlus, Users, X } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { useFriends } from "../../../hooks/useFriends";
import { sendRoomInviteToFriend } from "../../../services/friendService";
import { loadProfile } from "../../../utils/profile";
import { resolvePlayerAvatarUrl } from "../shared/avatarMap";

interface PokerTableEditorModalProps {
  open: boolean;
  onClose: () => void;
  roomCode?: string;
  maxPlayers: number;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  send: (msg: ClientMessage) => void;
  onOpenInvite?: () => void;
}

export function PokerTableEditorModal({
  open,
  onClose,
  roomCode,
  maxPlayers,
  players,
  viewerId,
  viewerAvatarUrl,
  send,
  onOpenInvite
}: PokerTableEditorModalProps) {
  const { friends } = useFriends();
  const [invitedIds, setInvitedIds] = useState<Set<string>>(() => new Set());
  const [botNameInput, setBotNameInput] = useState("");

  if (!open) return null;

  const seated = players.filter((p) => !p.isSpectator);
  const spectators = players.filter((p) => p.isSpectator);
  const tableFull = seated.length >= maxPlayers;
  const inRoomIds = new Set(players.map((p) => p.id));
  const invitableFriends = friends.filter((f) => !inRoomIds.has(f.id));

  const handleAddBot = () => {
    if (tableFull) return;
    const trimmed = botNameInput.trim();
    send({ type: "add_bot", ...(trimmed ? { name: trimmed } : {}) });
    setBotNameInput("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="gm-glass-card max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] p-4 shadow-2xl sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#00D9A0]/20 text-[#00D9A0]">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">Edit Poker Table</h3>
              <p className="text-[11px] text-[#D8C9EA]/80">
                Seats {seated.length}/{maxPlayers} · Changes apply next hand
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-white hover:bg-white/20"
            aria-label="Close table editor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Add AI Bot */}
        <div className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#FFD43B]">
            <Bot className="h-3.5 w-3.5" />
            Add AI Bot to Table
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={24}
              value={botNameInput}
              onChange={(e) => setBotNameInput(e.target.value)}
              placeholder="Optional bot name (e.g. Shark AI)"
              className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#170B2B] px-3 py-2 text-xs text-white placeholder:text-white/40 outline-none focus:border-[#00D9A0]"
            />
            <button
              type="button"
              disabled={tableFull}
              onClick={handleAddBot}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#00D9A0] px-3 py-2 text-xs font-black text-[#042318] shadow active:scale-95 disabled:opacity-40"
            >
              <Bot className="h-3.5 w-3.5" />
              + Bot
            </button>
          </div>
          {tableFull && (
            <p className="mt-1.5 text-[10px] font-semibold text-amber-300">
              Table is full ({seated.length}/{maxPlayers} seats). Raise max seats or remove a bot.
            </p>
          )}
        </div>

        {/* Spectators Waiting to Sit */}
        {spectators.length > 0 && (
          <div className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#00E5FF]">
              <UserPlus className="h-3.5 w-3.5" />
              Seat Spectators ({spectators.length})
            </p>
            <div className="space-y-1.5">
              {spectators.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl bg-white/5 px-2.5 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <img
                      src={resolvePlayerAvatarUrl(s.id, viewerId, viewerAvatarUrl, players)}
                      alt={s.name}
                      className="h-6 w-6 rounded-full object-cover"
                    />
                    <span className="truncate text-xs font-bold text-white">{s.name}</span>
                  </div>
                  <button
                    type="button"
                    disabled={tableFull}
                    onClick={() => send({ type: "seat_poker_player", playerId: s.id })}
                    className="rounded-lg bg-[#12C879] px-2.5 py-1 text-[11px] font-black text-[#042318] active:scale-95 disabled:opacity-40"
                  >
                    Seat Player
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Current Seated Players / Bots */}
        <div className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#D8C9EA]">
              <Users className="h-3.5 w-3.5" />
              Seated Players ({seated.length}/{maxPlayers})
            </p>
            {maxPlayers < 10 && (
              <button
                type="button"
                onClick={() =>
                  send({
                    type: "update_room_settings",
                    settings: { maxPlayers: Math.min(10, maxPlayers + 2) }
                  })
                }
                className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-white/20"
              >
                +2 Max Seats
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {seated.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl bg-white/5 px-2.5 py-1.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <img
                    src={resolvePlayerAvatarUrl(p.id, viewerId, viewerAvatarUrl, players)}
                    alt={p.name}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                  <span className="truncate text-xs font-bold text-white">{p.name}</span>
                  {p.isBot && (
                    <span className="rounded bg-indigo-500/25 px-1.5 py-0.5 text-[9px] font-bold text-indigo-300">
                      AI
                    </span>
                  )}
                </div>
                {p.isBot && seated.length > 2 && (
                  <button
                    type="button"
                    onClick={() => send({ type: "remove_bot", botId: p.id })}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/35 active:scale-95"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Invite Player to Live Poker Table */}
        <div className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#BD83FF]">
              <UserPlus className="h-3.5 w-3.5" />
              Invite Real Players
            </p>
            {onOpenInvite && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInvite();
                }}
                className="rounded-xl bg-[#942EFF] px-2.5 py-1 text-[11px] font-extrabold text-white active:scale-95"
              >
                Share Room Link / QR
              </button>
            )}
          </div>
          {roomCode && invitableFriends.length > 0 ? (
            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
              {invitableFriends.map((f) => {
                const invited = invitedIds.has(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={invited}
                    onClick={async () => {
                      const ok = await sendRoomInviteToFriend(loadProfile(), f.id, roomCode, "poker");
                      if (ok) {
                        setInvitedIds((prev) => new Set(prev).add(f.id));
                      }
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold active:scale-95 ${
                      invited
                        ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                        : "border-white/15 bg-black/30 text-white hover:bg-white/10"
                    }`}
                  >
                    <img src={f.avatar} alt={f.username} className="h-4 w-4 rounded-full object-cover" />
                    <span>{f.username}</span>
                    {invited ? <Check className="h-3 w-3 text-emerald-300" /> : <Send className="h-3 w-3 text-[#BD83FF]" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] text-[#D8C9EA]/70">
              Share your room code or invite online friends to join right at this table.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
