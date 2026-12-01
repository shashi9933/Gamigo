import { useCallback, useEffect, useState } from "react";
import { Check, Delete, RotateCcw, Share2, ShieldAlert } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import type { TileMark, WordlePublicState } from "@shared/games/wordle/types";
import type { ThemeId } from "../utils/profile";
import { playSound, triggerHaptic } from "../utils/sound";

interface WordleBoardProps {
  state: WordlePublicState;
  players: Player[];
  viewerId: string;
  theme: ThemeId;
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

const KEY_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACK"]
];

function markStyle(mark: TileMark): string {
  if (mark === "correct") return "bg-[var(--tile-correct)] border-[var(--tile-correct)] text-white";
  if (mark === "present") return "bg-[var(--tile-present)] border-[var(--tile-present)] text-white";
  return "bg-[var(--tile-absent)] border-[var(--tile-absent)] text-white";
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
  theme,
  sendGameAction,
  send
}: WordleBoardProps) {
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

  useEffect(() => {
    setDraft("");
  }, [state.roundNumber, myGuesses.length]);

  const handleKey = useCallback(
    (key: string) => {
      if (!canGuess) return;
      if (key === "BACK" || key === "BACKSPACE") {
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

  // Compute keyboard hint states (disabled in Blind Mode)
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

  const opponents = state.playerOrder
    .filter((id) => id !== viewerId)
    .map((id) => ({
      player: players.find((p) => p.id === id),
      wState: state.players[id]!
    }));

  const handleCopyEmojiShare = async () => {
    const grid = myGuesses.map((g) => g.marks.map(markEmoji).join("")).join("\n");
    const text = `Gamito Wordle (${state.config.wordLength}L) Round ${state.roundNumber}\n${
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

  const tileSize =
    state.config.wordLength >= 7
      ? "h-10 w-10 text-lg"
      : state.config.wordLength === 6
        ? "h-11 w-11 text-xl"
        : "h-12 w-12 text-2xl";

  return (
    <div className="felt-surface flex flex-1 flex-col justify-between overflow-hidden">
      {/* Top Status & Opponent Progress Grids */}
      <div className="space-y-2 px-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="rounded-lg bg-[var(--accent)]/25 px-2 py-0.5 font-bold uppercase text-[var(--accent-strong)]">
              {state.config.mode.replace("_", " ")}
            </span>
            <span className="font-semibold text-[var(--text-muted)]">
              Rd {state.roundNumber}/{state.config.bestOf}
            </span>
            {state.config.hardMode && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                HARD
              </span>
            )}
            {state.config.blindMode && (
              <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                BLIND
              </span>
            )}
          </div>

          {myState && state.config.mode === "royale" && (
            <span className="rounded-lg bg-rose-500/20 px-2 py-0.5 font-mono font-bold text-rose-300">
              HP {myState.hp}%
            </span>
          )}
        </div>

        {state.clue && (
          <div className="glass-panel rounded-xl px-3 py-1.5 text-center text-xs font-semibold">
            Clue: <span className="text-[var(--accent-strong)]">{state.clue}</span>
          </div>
        )}

        {opponents.length > 0 && !isCoop && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {opponents.map(({ player, wState }) => (
              <div
                key={wState.playerId}
                className={`glass-panel flex shrink-0 items-center gap-2 rounded-xl px-2 py-1 ${
                  wState.eliminated ? "opacity-45" : ""
                }`}
              >
                <div className="text-[11px] font-bold">
                  <span>{player?.avatar ?? "👤"}</span>{" "}
                  <span className="max-w-[60px] truncate">{player?.name ?? "Player"}</span>
                  {wState.solved && " ✅"}
                  {wState.eliminated && " 💀"}
                </div>
                <div className="flex flex-col gap-[2px]">
                  {wState.rows.map((row, rIdx) => (
                    <div key={rIdx} className="flex gap-[2px]">
                      {row.map((m, cIdx) => (
                        <span
                          key={cIdx}
                          className={`h-2 w-2 rounded-[2px] ${
                            m === "correct"
                              ? "bg-[var(--tile-correct)]"
                              : m === "present"
                                ? "bg-[var(--tile-present)]"
                                : "bg-[var(--tile-absent)]"
                          }`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Board or Setter Prompt */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-2 py-1">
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
              className="glass-panel w-full max-w-xs space-y-3 rounded-3xl p-4"
            >
              <h3 className="text-center text-sm font-bold">
                Pick a {state.config.wordLength}-Letter Secret Word
              </h3>
              <input
                value={customWord}
                onChange={(e) => setCustomWord(e.target.value.toUpperCase())}
                maxLength={state.config.wordLength}
                placeholder={`${state.config.wordLength} LETTERS`}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/30 px-3 py-2 text-center font-mono text-lg font-black tracking-[0.25em] uppercase outline-none"
              />
              <input
                value={customClue}
                onChange={(e) => setCustomClue(e.target.value)}
                maxLength={40}
                placeholder="Optional clue..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/30 px-3 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                disabled={customWord.trim().length !== state.config.wordLength}
                className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-bold text-[var(--accent-fg)] disabled:opacity-40"
              >
                Lock In Word
              </button>
            </form>
          ) : (
            <div className="glass-panel rounded-3xl px-5 py-6 text-center text-sm font-semibold text-[var(--text-muted)]">
              Waiting for {players.find((p) => p.id === state.setterId)?.name ?? "Setter"} to
              pick a secret word...
            </div>
          )
        ) : (
          <div className="flex flex-col gap-1.5">
            {Array.from({ length: state.config.maxGuesses }).map((_, rowIdx) => {
              const submitted = myGuesses[rowIdx];
              const isDraftRow = rowIdx === myGuesses.length && canGuess;
              return (
                <div key={rowIdx} className="flex gap-1.5">
                  {Array.from({ length: state.config.wordLength }).map((__, colIdx) => {
                    const ch = submitted
                      ? submitted.word[colIdx]
                      : isDraftRow
                        ? draft[colIdx] ?? ""
                        : "";
                    const mark = submitted?.marks[colIdx];
                    return (
                      <div
                        key={colIdx}
                        className={`relative flex items-center justify-center rounded-xl border-2 font-black uppercase transition ${tileSize} ${
                          mark
                            ? `${markStyle(mark)} animate-tile-flip`
                            : ch
                              ? "border-[var(--accent)] bg-white/10"
                              : "border-[var(--border-subtle)] bg-black/20"
                        }`}
                      >
                        {ch}
                        {theme === "high-contrast" && mark && (
                          <span className="absolute bottom-0.5 right-1 text-[9px] leading-none opacity-90">
                            {mark === "correct" ? "✓" : mark === "present" ? "◆" : "·"}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {/* Round / Match Over Summary */}
        {(state.phase === "round_over" || state.phase === "match_over") && (
          <div className="glass-panel mt-3 w-full max-w-sm rounded-2xl p-3 text-center shadow-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {state.phase === "match_over" ? "Match Complete" : "Round Complete"}
            </p>
            {state.revealedWord && (
              <p className="mt-0.5 font-mono text-xl font-black tracking-[0.2em] text-emerald-400">
                {state.revealedWord}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--text-muted)]">{state.lastEvent}</p>
            <div className="mt-2.5 flex gap-2">
              <button
                onClick={handleCopyEmojiShare}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-xs font-bold"
              >
                {copiedShare ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                {copiedShare ? "Copied!" : "Share Grid"}
              </button>
              {state.phase === "round_over" ? (
                <button
                  onClick={() => sendGameAction({ type: "next_round" })}
                  className="flex-1 rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-[var(--accent-fg)]"
                >
                  Next Round
                </button>
              ) : meHost ? (
                <button
                  onClick={() => send({ type: "return_to_lobby" })}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-[var(--accent-fg)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Lobby
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Bottom 35% Thumb-Zone QWERTY Keyboard */}
      <div className="glass-panel px-1.5 pb-2 pt-2">
        {isCoop && state.phase === "playing" && (
          <div className="mb-1.5 flex items-center justify-center gap-1.5 text-[11px] font-bold">
            <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-strong)]" />
            {isMyCoopTurn
              ? "Your turn to guess for the team!"
              : `Waiting for ${players.find((p) => p.id === state.coopTurnPlayerId)?.name ?? "teammate"}...`}
          </div>
        )}
        <div className="mx-auto flex max-w-md flex-col gap-1.5">
          {KEY_ROWS.map((row, idx) => (
            <div key={idx} className="flex justify-center gap-1">
              {row.map((key) => {
                const hint = keyHints[key];
                const isWide = key === "ENTER" || key === "BACK";
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!canGuess}
                    onClick={() => handleKey(key)}
                    className={`flex h-11 items-center justify-center rounded-xl font-bold transition active:scale-95 disabled:opacity-50 ${
                      isWide ? "px-2.5 text-[11px]" : "flex-1 text-sm"
                    } ${
                      hint
                        ? markStyle(hint)
                        : key === "ENTER"
                          ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    }`}
                  >
                    {key === "BACK" ? <Delete className="h-4 w-4" /> : key}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
