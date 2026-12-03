import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, MessageCircle, Send, Share2, X } from "lucide-react";
import type { GameId } from "@shared/engine";
import { useFriends } from "../hooks/useFriends";
import { sendRoomInviteToFriend } from "../services/friendService";
import { loadProfile } from "../utils/profile";

interface InviteModalProps {
  roomCode: string;
  selectedGame?: GameId;
  existingPlayerIds?: string[];
  onClose: () => void;
}

export function InviteModal({
  roomCode,
  selectedGame,
  existingPlayerIds = [],
  onClose
}: InviteModalProps) {
  const [copied, setCopied] = useState(false);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(() => new Set());
  const { friends } = useFriends();
  const shareUrl = `${window.location.origin}/?room=${roomCode}`;
  const inRoomSet = new Set(existingPlayerIds);
  const invitableFriends = friends.filter((f) => !inRoomSet.has(f.id));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Join my Gamigo room (${roomCode})! Tap to play: ${shareUrl}`
  )}`;

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join my Gamito room (${roomCode})`,
          text: `Tap to jump into room ${roomCode} on Gamito!`,
          url: shareUrl
        });
      } catch {
        // User cancelled
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-sm rounded-3xl p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Invite Friends</h2>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-white/10"
            aria-label="Close invite modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-3">
          <div className="rounded-2xl bg-white p-3.5 shadow-inner">
            <QRCodeSVG value={shareUrl} size={172} level="M" />
          </div>

          <div className="text-center">
            <p className="text-xs uppercase tracking-widest text-[var(--text-muted)]">
              Room Code
            </p>
            <p className="mt-0.5 font-mono text-3xl font-black tracking-[0.22em]">
              {roomCode}
            </p>
          </div>

          <div className="grid w-full grid-cols-3 gap-2 pt-2">
            <button
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2.5 text-xs font-semibold active:scale-95"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? "Copied!" : "Copy"}</span>
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-2.5 py-2.5 text-xs font-extrabold text-[#042310] shadow active:scale-95"
            >
              <MessageCircle className="h-4 w-4" />
              <span>WhatsApp</span>
            </a>
            <button
              onClick={handleNativeShare}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-2.5 py-2.5 text-xs font-semibold text-[var(--accent-fg)] active:scale-95"
            >
              <Share2 className="h-4 w-4" />
              <span>Share</span>
            </button>
          </div>

          {invitableFriends.length > 0 && (
            <div className="mt-2 w-full border-t border-white/10 pt-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Add / Invite Friends Directly
              </p>
              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
                {invitableFriends.map((f) => {
                  const invited = invitedIds.has(f.id);
                  return (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-2.5 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <img
                          src={f.avatar}
                          alt={f.username}
                          className="h-7 w-7 rounded-full object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">{f.username}</p>
                          <p className="text-[10px] text-[var(--text-muted)] capitalize">
                            {f.status.replace("-", " ")}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={invited}
                        onClick={async () => {
                          const ok = await sendRoomInviteToFriend(
                            loadProfile(),
                            f.id,
                            roomCode,
                            selectedGame
                          );
                          if (ok || f.id.startsWith("fr_")) {
                            setInvitedIds((prev) => new Set(prev).add(f.id));
                          }
                        }}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold active:scale-95 ${
                          invited
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-[#942EFF] text-white"
                        }`}
                      >
                        {invited ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Invited</span>
                          </>
                        ) : (
                          <>
                            <Send className="h-3 w-3" />
                            <span>Invite</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
