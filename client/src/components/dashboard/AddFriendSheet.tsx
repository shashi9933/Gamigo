import { useEffect, useState } from "react";
import { Check, Copy, Search, Share2, UserPlus } from "lucide-react";
import type { Friend } from "../../services/friendService";
import { Avatar } from "../common/Avatar";
import { BottomSheet } from "../common/BottomSheet";

interface AddFriendSheetProps {
  open: boolean;
  onClose: () => void;
  myFriendCode: string;
  suggested: Friend[];
  outgoingIds: string[];
  busyId: string | null;
  onSearch: (query: string) => Promise<Friend[]>;
  onSendRequest: (userId: string) => Promise<void>;
  onCancelRequest: (userId: string) => Promise<void>;
}

export function AddFriendSheet({
  open,
  onClose,
  myFriendCode,
  suggested,
  outgoingIds,
  busyId,
  onSearch,
  onSendRequest,
  onCancelRequest
}: AddFriendSheetProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Friend[]>(suggested);
  const [searching, setSearching] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSearching(true);
    setError(null);
    onSearch(query)
      .then((list) => {
        if (!cancelled) setResults(list);
      })
      .catch(() => {
        if (!cancelled) setError("Could not search players.");
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, query, onSearch]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(myFriendCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleShareInvite = async () => {
    const url = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Add me on Gamigo!",
          text: `Use my Gamigo friend code ${myFriendCode} to play UNO, Poker, and Wordle together!`,
          url
        });
      } catch {
        // User cancelled
      }
    } else {
      await handleCopyCode();
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Add Friend">
      <p className="-mt-1 mb-3 text-xs font-medium text-[#D8C9EA]">
        Find people to play with! (Local social preview)
      </p>

      {/* Search Field */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#BD83FF]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search username or friend code..."
          className="w-full rounded-2xl border border-[#BD83FF]/30 bg-[#170B2B] py-2.5 pl-9 pr-3 text-sm text-white placeholder-[#D8C9EA]/55 outline-none focus:border-[#FFD43B]"
        />
      </div>

      {/* Results */}
      <div className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#BD83FF]">
          {query.trim() ? "Search Results" : "Suggested Players"}
        </p>

        {searching ? (
          <p className="py-4 text-center text-xs text-[#D8C9EA]">Searching...</p>
        ) : error ? (
          <p className="py-4 text-center text-xs text-[#FF304D]">{error}</p>
        ) : results.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#D8C9EA]">
            No players matched "{query}".
          </p>
        ) : (
          results.map((player) => {
            const isSent = outgoingIds.includes(player.id);
            const isBusy = busyId === player.id;
            return (
              <div
                key={player.id}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#34145B]/65 px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <Avatar src={player.avatar} alt={player.username} sizeClass="h-10 w-10" />
                  <div>
                    <p className="text-sm font-bold text-white">{player.username}</p>
                    <p className="text-[11px] text-[#D8C9EA]">{player.friendCode}</p>
                  </div>
                </div>

                {isSent ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onCancelRequest(player.id)}
                    className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-[#FFD43B] active:scale-95"
                  >
                    Request Sent
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onSendRequest(player.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#942EFF] px-3 py-1.5 text-xs font-extrabold text-white active:scale-95"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Friend Code */}
      <div className="mt-4 rounded-2xl border border-[#BD83FF]/25 bg-[#170B2B] p-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#D8C9EA]">
          Your Friend Code
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="font-mono text-sm font-black tracking-wider text-[#FFD43B]">
            {myFriendCode}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1 rounded-xl bg-[#34145B] px-2.5 py-1.5 text-xs font-bold text-white active:scale-95"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#19E58B]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={handleShareInvite}
              className="inline-flex items-center gap-1 rounded-xl bg-[#FF9E24] px-2.5 py-1.5 text-xs font-extrabold text-[#170B2B] active:scale-95"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
