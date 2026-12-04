import { useState } from "react";
import { MessageSquarePlus, Sparkles, X } from "lucide-react";
import type { ClientMessage } from "@shared/protocol";
import { playSound, triggerHaptic } from "../../../utils/sound";

interface CandidatePlayer {
  id: string;
  name: string;
}

interface DeductionReactionBarProps {
  game: "imposter" | "spyfall" | "werewolf" | "mafia";
  candidates?: CandidatePlayer[];
  canSendChat?: boolean;
  send: (msg: ClientMessage) => void;
  onSendChat?: (text: string) => void;
}

const REACTION_CHIPS = [
  { emoji: "🤨", label: "Sus!", soundId: "hehe_boy" },
  { emoji: "😇", label: "Innocent!", soundId: "hii" },
  { emoji: "🤭", label: "Bluffing!", soundId: "funky_laugh" },
  { emoji: "🕵️", label: "Guilty!", soundId: "drum" },
  { emoji: "🔥", label: "Good Point!", soundId: "booyaa" },
  { emoji: "😱", label: "No Way!", soundId: "cheer" }
] as const;

const GAME_PHRASES: Record<
  DeductionReactionBarProps["game"],
  readonly string[]
> = {
  imposter: [
    "I'm innocent!",
    "Trust me!",
    "That clue was super vague 👀",
    "Good clue!"
  ],
  spyfall: [
    "I'm innocent!",
    "That answer sounded suspicious 🤨",
    "Ask them next!",
    "I know the location!"
  ],
  werewolf: [
    "I'm innocent!",
    "Trust me!",
    "Check night clues!",
    "Don't skip this vote!"
  ],
  mafia: [
    "I'm innocent!",
    "Trust me!",
    "Share night leads!",
    "Don't let Mafia stall!"
  ]
};

export function DeductionReactionBar({
  game,
  candidates = [],
  canSendChat = true,
  send,
  onSendChat
}: DeductionReactionBarProps) {
  const [targetPrompt, setTargetPrompt] = useState<"suspect" | "votes" | null>(null);

  const fireReaction = (emoji: string, label: string, soundId?: string) => {
    triggerHaptic(10);
    send({
      type: "reaction",
      emoji,
      label,
      ...(soundId ? { soundId } : {})
    });
  };

  const dispatchQuickChat = (text: string) => {
    triggerHaptic(10);
    playSound("chat");
    if (onSendChat) {
      onSendChat(text);
    } else {
      send({ type: "chat", text });
    }
    setTargetPrompt(null);
  };

  const phrases = GAME_PHRASES[game];

  return (
    <div className="rounded-2xl border border-[#BD83FF]/25 bg-[#120824]/85 px-3 py-2 shadow-lg">
      {/* Row 1: Floating Emoji Reactions */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="inline-flex shrink-0 items-center gap-1 pr-1 text-[10px] font-black uppercase tracking-wider text-[#FFD43B]">
          <Sparkles className="h-3 w-3" />
          React
        </span>
        {REACTION_CHIPS.map((r) => (
          <button
            key={r.label}
            type="button"
            onClick={() => fireReaction(r.emoji, r.label, r.soundId)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-[#FFD43B]/60 hover:bg-white/15 active:scale-95"
          >
            <span>{r.emoji}</span>
            <span>{r.label}</span>
          </button>
        ))}
      </div>

      {/* Row 2: 1-Tap Quick-Chat Chips */}
      {canSendChat && (
        <div className="mt-1.5 border-t border-white/10 pt-1.5">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            <span className="inline-flex shrink-0 items-center gap-1 pr-1 text-[10px] font-black uppercase tracking-wider text-[#BD83FF]">
              <MessageSquarePlus className="h-3 w-3" />
              Quick
            </span>

            <button
              type="button"
              onClick={() => {
                if (candidates.length > 0) {
                  setTargetPrompt((prev) => (prev === "suspect" ? null : "suspect"));
                } else {
                  dispatchQuickChat("I suspect someone here 👀");
                }
              }}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition active:scale-95 ${
                targetPrompt === "suspect"
                  ? "border-[#FF304D] bg-[#FF304D]/25 text-[#FDA4AF]"
                  : "border-[#FF4D6D]/40 bg-[#3B1026]/80 text-[#FBCFE8]"
              }`}
            >
              I suspect...
            </button>

            <button
              type="button"
              onClick={() => {
                if (candidates.length > 0) {
                  setTargetPrompt((prev) => (prev === "votes" ? null : "votes"));
                } else {
                  dispatchQuickChat("Votes on who?");
                }
              }}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition active:scale-95 ${
                targetPrompt === "votes"
                  ? "border-[#FFD43B] bg-[#FFD43B]/25 text-[#FFD43B]"
                  : "border-[#FFD43B]/35 bg-[#2A194A]/85 text-[#FDE68A]"
              }`}
            >
              Votes on...?
            </button>

            {phrases.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => dispatchQuickChat(phrase)}
                className="shrink-0 rounded-full border border-white/15 bg-[#230D40]/90 px-2.5 py-1 text-[11px] font-bold text-[#E9D5FF] transition hover:border-[#BD83FF] active:scale-95"
              >
                {phrase}
              </button>
            ))}
          </div>

          {targetPrompt && candidates.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-xl bg-black/35 px-2.5 py-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFD43B]">
                {targetPrompt === "suspect" ? "Suspect who?" : "Vote who?"}
              </span>
              {candidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    const text =
                      targetPrompt === "suspect"
                        ? `I suspect ${c.name}! 🤨`
                        : `Votes on ${c.name}?`;
                    dispatchQuickChat(text);
                    if (targetPrompt === "suspect") {
                      fireReaction("🤨", `Sus: ${c.name}`);
                    }
                  }}
                  className="rounded-lg border border-[#BD83FF]/35 bg-[#34145B] px-2 py-0.5 text-[11px] font-bold text-white hover:border-[#FFD43B] active:scale-95"
                >
                  {c.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setTargetPrompt(null)}
                className="ml-auto rounded-md bg-white/10 p-1 text-[#D8C9EA]"
                aria-label="Close player picker"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
