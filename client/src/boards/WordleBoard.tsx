import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Share2, ShieldAlert } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { TileMark, WordlePublicState } from "@shared/games/wordle/types";
import type { ThemeId } from "../utils/profile";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { WordleArena } from "../components/gameplay/wordle/WordleArena";
import { WordGrid } from "../components/gameplay/wordle/WordGrid";
import { WordleMascot, type MascotMood } from "../components/gameplay/wordle/WordleMascot";
import { WordlePlayerProgress } from "../components/gameplay/wordle/WordlePlayerProgress";
import { WordleHealthBar } from "../components/gameplay/wordle/WordleHealthBar";
import { WordleKeyboard } from "../components/gameplay/wordle/WordleKeyboard";

interface WordleBoardProps {
  state: WordlePublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  theme: ThemeId;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  unreadChat?: boolean;
  onOpenChat?: () => void;
  voice?: VoiceChatController;
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

function markEmoji(mark: TileMark): string {
  if (mark === "correct") return "🟩";
  if (mark === "present") return "🟨";
  return "⬛";
}

export function WordleBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  theme,
  boardThemeId = "violet-lounge",
  onChangeBoardTheme,
  unreadChat = false,
  onOpenChat,
  voice,
  sendGameAction,
  send
}: WordleBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const [draft, setDraft] = useState("");
  const [customWord, setCustomWord] = useState("");
  const [customClue, setCustomClue] = useState("");
  const [copiedShare, setCopiedShare] = useState(false);

  const meHost = Boolean(players.find((p) => p.id === viewerId)?.isHost);
  const myState = state.players[viewerId];
  const isCoop = state.config.mode === "coop";
  const myGuesses = isCoop ? state.sharedGuesses : myState?.ownGuesses ?? [];
  const isMyCoopTurn = !isCoop || state.coopTurnPlayerId === viewerId;
  const canGuess =
    state.phase === "playing" &&
    Boolean(myState) &&
    !myState?.eliminated &&
    !myState?.solved &&
    !myState?.failed &&
    state.setterId !== viewerId &&
    isMyCoopTurn;

  const prevGuessesLenRef = useRef(myGuesses.length);
  const prevSolvedRef = useRef(Boolean(myState?.solved));
  const prevFailedRef = useRef(Boolean(myState?.failed));

  useEffect(() => {
    setDraft("");
  }, [state.roundNumber, myGuesses.length]);

  useEffect(() => {
    if (myState?.solved && !prevSolvedRef.current) {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    } else if (myState?.failed && !prevFailedRef.current) {
      playSound("loss");
      triggerHaptic(30);
    } else if (myGuesses.length > prevGuessesLenRef.current) {
      const latest = myGuesses[myGuesses.length - 1];
      const hasGreen = latest?.marks.some((m) => m === "correct");
      playSound(hasGreen ? "score" : "tile");
    }
    prevGuessesLenRef.current = myGuesses.length;
    prevSolvedRef.current = Boolean(myState?.solved);
    prevFailedRef.current = Boolean(myState?.failed);
  }, [myGuesses, myGuesses.length, myState?.solved, myState?.failed]);

  const handleKey = useCallback(
    (key: string) => {
      if (!canGuess) return;
      if (key === "BACK" || key === "BACKSPACE") {
        if (draft.length > 0) playSound("move");
        setDraft((d) => d.slice(0, -1));
        return;
      }
      if (key === "ENTER") {
        if (draft.length === state.config.wordLength) {
          playSound("tile");
          triggerHaptic(12);
          sendGameAction({ type: "submit_guess", guess: draft });
        }
        return;
      }
      if (/^[A-Z]$/.test(key) && draft.length < state.config.wordLength) {
        playSound("select");
        setDraft((d) => d + key);
      }
    },
    [canGuess, draft, sendGameAction, state.config.wordLength]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const upper = e.key.toUpperCase();
      if (upper === "ENTER" || upper === "BACKSPACE" || /^[A-Z]$/.test(upper)) {
        handleKey(upper);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey]);

  const keyHints: Record<string, TileMark> = {};
  if (!state.config.blindMode) {
    const priority: Record<TileMark, number> = { absent: 1, present: 2, correct: 3 };
    for (const g of myGuesses) {
      for (let i = 0; i < g.word.length; i++) {
        const ch = g.word[i]!;
        const mk = g.marks[i]!;
        const cur = keyHints[ch];
        if (!cur || priority[mk] > priority[cur]) {
          keyHints[ch] = mk;
        }
      }
    }
  }

  let mood: MascotMood = "idle";
  if (myState?.solved || state.phase === "match_over") mood = "celebrating";
  else if (myState?.failed) mood = "encouraging";
  else if (myGuesses.length > 0) {
    const last = myGuesses[myGuesses.length - 1]!;
    const correctCount = last.marks.filter((m) => m === "correct").length;
    if (correctCount >= state.config.wordLength - 1) mood = "excited";
    else if (correctCount > 0) mood = "happy";
    else mood = "thinking";
  }

  const handleCopyEmojiShare = async () => {
    const grid = myGuesses.map((g) => g.marks.map(markEmoji).join("")).join("\n");
    const text = `Gamigo Wordle (${state.config.wordLength}L) Round ${state.roundNumber}\n${
      myState?.solved ? `${myGuesses.length}/${state.config.maxGuesses}` : `X/${state.config.maxGuesses}`
    }\n${grid}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // Ignore
    }
  };

  const winnerId = state.roundWinnerIds[0] ?? state.matchWinnerIds[0] ?? null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;

  return (
    <WordleArena boardTheme={boardTheme}>
      {/* Top Round Pill + Progress Strip */}
      <div className="relative z-10 space-y-1.5 pt-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-[#34145B] px-2.5 py-0.5 font-display font-bold text-white ring-1 ring-[#BD83FF]/35">
              Round {state.roundNumber} / {state.config.bestOf}
            </span>
            <span className="rounded-full bg-[#942EFF]/35 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#BD83FF]">
              {state.config.mode.replace("_", " ")}
            </span>
            {state.config.hardMode && (
              <span className="rounded-full bg-[#FF9E24]/25 px-2 py-0.5 text-[10px] font-extrabold text-[#FFD43B]">
                HARD
              </span>
            )}
            {state.config.blindMode && (
              <span className="rounded-full bg-[#BD83FF]/25 px-2 py-0.5 text-[10px] font-extrabold text-white">
                BLIND
              </span>
            )}
          </div>

          {myState && state.config.mode === "royale" && (
            <WordleHealthBar hp={myState.hp} />
          )}
        </div>

        {state.clue && (
          <div className="mx-3 rounded-2xl bg-[#34145B]/80 px-3 py-1 text-center text-xs font-bold text-[#FFD43B]">
            Clue: {state.clue}
          </div>
        )}

        <WordlePlayerProgress
          state={state}
          players={players}
          viewerId={viewerId}
          viewerAvatarUrl={viewerAvatarUrl}
        />
      </div>

      {/* Center Mascot + Word Grid / Custom Setter */}
      <div className="relative z-10 flex flex-1 items-center justify-center gap-2 px-2 py-1">
        {state.phase === "awaiting_word" ? (
          state.setterId === viewerId ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendGameAction({
                  type: "set_custom_word",
                  word: customWord,
                  clue: customClue
                });
              }}
              className="gm-glass-card w-full max-w-xs space-y-3 rounded-[24px] p-4"
            >
              <h3 className="text-center font-display text-base font-bold text-white">
                Pick a {state.config.wordLength}-Letter Secret Word
              </h3>
              <input
                value={customWord}
                onChange={(e) => setCustomWord(e.target.value.toUpperCase())}
                maxLength={state.config.wordLength}
                placeholder={`${state.config.wordLength} LETTERS`}
                className="w-full rounded-2xl border border-[#BD83FF]/35 bg-[#170B2B] px-3 py-2 text-center font-mono text-lg font-black tracking-[0.25em] text-white uppercase outline-none focus:border-[#FFD43B]"
              />
              <input
                value={customClue}
                onChange={(e) => setCustomClue(e.target.value)}
                maxLength={40}
                placeholder="Optional clue..."
                className="w-full rounded-2xl border border-[#BD83FF]/25 bg-[#170B2B] px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="submit"
                disabled={customWord.trim().length !== state.config.wordLength}
                className="gm-create-btn w-full rounded-2xl py-2.5 text-sm font-extrabold disabled:opacity-45"
              >
                Lock In Word
              </button>
            </form>
          ) : (
            <div className="gm-glass-card rounded-[24px] px-5 py-6 text-center text-sm font-bold text-[#D8C9EA]">
              Waiting for{" "}
              <span className="text-[#FFD43B]">
                {players.find((p) => p.id === state.setterId)?.name ?? "Setter"}
              </span>{" "}
              to choose a secret word...
            </div>
          )
        ) : (
          <div className="flex w-full items-center justify-center gap-3">
            <div className="hidden md:block">
              <WordleMascot
                mood={mood}
                tileLetter={draft[0] ?? myGuesses[myGuesses.length - 1]?.word[0] ?? "W"}
              />
            </div>

            <WordGrid
              wordLength={state.config.wordLength}
              maxGuesses={state.config.maxGuesses}
              guesses={myGuesses}
              draft={draft}
              canGuess={canGuess}
              highContrast={theme === "high-contrast"}
            />
          </div>
        )}
      </div>

      {/* Bottom Co-op Hint + Keyboard */}
      <div className="relative z-20 flex flex-col items-center gap-1 bg-gradient-to-t from-[#140726] via-[#140726]/88 to-transparent pt-1">
        {isCoop && state.phase === "playing" && (
          <div className="mb-1 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#FFD43B]">
            <ShieldAlert className="h-3.5 w-3.5" />
            {isMyCoopTurn
              ? "Your turn to guess for the team!"
              : `Waiting for ${players.find((p) => p.id === state.coopTurnPlayerId)?.name ?? "teammate"}...`}
          </div>
        )}

        <WordleKeyboard
          keyHints={keyHints}
          canGuess={canGuess}
          canSubmit={draft.length === state.config.wordLength}
          highContrast={theme === "high-contrast"}
          onKey={handleKey}
        />
      </div>

      {/* Round / Match Result Modal */}
      <GameResultModal
        open={state.phase === "round_over" || state.phase === "match_over"}
        title={state.phase === "match_over" ? "Wordle Champion!" : "Round Complete"}
        winnerName={winnerPlayer?.name ?? "Round Complete"}
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl)
            : "/assets/avatars/avatar-default.jpg"
        }
        subtitle={
          state.revealedWord
            ? `Word: ${state.revealedWord} · ${state.lastEvent ?? ""}`
            : state.lastEvent ?? ""
        }
        primaryActionLabel={state.phase === "round_over" ? "Next Round" : undefined}
        onPrimaryAction={
          state.phase === "round_over"
            ? () => sendGameAction({ type: "next_round" })
            : undefined
        }
        isHost={meHost}
        onRematch={
          state.phase === "match_over" ? () => send({ type: "rematch" }) : undefined
        }
        onBackToLobby={() => send({ type: "return_to_lobby" })}
        extraContent={
          <button
            type="button"
            onClick={handleCopyEmojiShare}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white active:scale-95"
          >
            {copiedShare ? (
              <Check className="h-3.5 w-3.5 text-[#19E58B]" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            {copiedShare ? "Copied Emoji Grid!" : "Share Spoiler-Free Grid"}
          </button>
        }
      />
    </WordleArena>
  );
}
