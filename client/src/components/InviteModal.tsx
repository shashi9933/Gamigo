import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Share2, X } from "lucide-react";

interface InviteModalProps {
  roomCode: string;
  onClose: () => void;
}

export function InviteModal({ roomCode, onClose }: InviteModalProps) {
  const [copied, setCopied] = useState(false);
  const shareUrl = `${window.location.origin}/?room=${roomCode}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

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

          <div className="flex w-full gap-2 pt-2">
            <button
              onClick={handleCopy}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm font-semibold active:scale-95"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy Link"}
            </button>
            <button
              onClick={handleNativeShare}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-3 py-2.5 text-sm font-semibold text-[var(--accent-fg)] active:scale-95"
            >
              <Share2 className="h-4 w-4" />
              Share
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
