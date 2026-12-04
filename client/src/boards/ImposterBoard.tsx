import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  MessageSquare,
  Mic,
  Send,
  ShieldAlert,
  Sparkles,
  Vote
} from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { computeDeductionBadges } from "@shared/games/deductionHighlights";
import type { ImposterPublicState } from "@shared/games/imposter/types";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { DeductionReactionBar } from "../components/gameplay/shared/DeductionReactionBar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { PhaseCountdown } from "../components/gameplay/shared/PhaseCountdown";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { playSound, triggerHaptic } from "../utils/sound";

interface ImposterBoardProps {
  state: ImposterPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  boardThemeId?: BoardThemeId;
  onChangeBoardTheme?: (id: BoardThemeId) => void;
  turnDeadline: number | null;
  unreadChat?: boolean;
  onOpenChat?: () => void;
  voice?: VoiceChatController;
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

export function ImposterBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "violet-lounge",
  turnDeadline,
  unreadChat = false,
  onOpenChat,
  sendGameAction,
  send
}: ImposterBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const [hideSecret, setHideSecret] = useState(false);
  const [clueInput, setClueInput] = useState("");
  const [debateInput, setDebateInput] = useState("");
  const [selectedVote, setSelectedVote] = useState<string>("");
  const [finalGuessInput, setFinalGuessInput] = useState("");
  const prevPhaseRef = useRef(state.phase);

  useEffect(() => {
    if (prevPhaseRef.current === state.phase) return;
    prevPhaseRef.current = state.phase;
    if (state.phase === "clues") playSound("turn");
    else if (state.phase === "voting") playSound("gavel");
    else if (state.phase === "final_guess") playSound("error");
    else if (state.phase === "finished") playSound("win");
  }, [state.phase]);

  useEffect(() => {
    setSelectedVote("");
    setClueInput("");
  }, [state.phase, state.clueRound, state.currentCluePlayerId]);

  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    for (const p of players) map.set(p.id, p);
    return map;
  }, [players]);

  const meHost = Boolean(playerMap.get(viewerId)?.isHost);
  const isAlive = state.aliveIds.includes(viewerId);
  const isImposter = state.myRole === "imposter";
  const isMyClueTurn = state.phase === "clues" && state.currentCluePlayerId === viewerId;

  const fellowImposters = state.knownImposterIds
    .filter((id) => id !== viewerId)
    .map((id) => playerMap.get(id)?.name ?? id);

  const handleConfirmRole = () => {
    triggerHaptic(12);
    playSound("tile");
    sendGameAction({ type: "confirm_role" });
  };

  const handleSubmitClue = (text: string, spokenOnVoice = false) => {
    const clean = text.trim();
    if (!spokenOnVoice && !clean) return;
    triggerHaptic(18);
    playSound("tile");
    sendGameAction({ type: "submit_clue", text: clean, spokenOnVoice });
    setClueInput("");
  };

  const handleSendDebate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = debateInput.trim();
    if (!clean) return;
    playSound("chat");
    sendGameAction({ type: "send_debate", text: clean });
    setDebateInput("");
  };

  const handleConfirmVote = () => {
    if (!selectedVote) return;
    triggerHaptic(20);
    playSound("chip");
    sendGameAction({ type: "cast_vote", targetId: selectedVote });
  };

  const handleSubmitFinalGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = finalGuessInput.trim();
    if (!clean) return;
    triggerHaptic(30);
    playSound("turn");
    sendGameAction({ type: "submit_final_guess", guess: clean });
  };

  const phaseBadge =
    state.phase === "role_reveal"
      ? "Secret Role Reveal"
      : state.phase === "clues"
        ? `Clue Round ${state.clueRound}/${state.config.clueRounds}`
        : state.phase === "discussion"
          ? "Discussion"
          : state.phase === "voting"
            ? "Elimination Vote"
            : state.phase === "final_guess"
              ? "Last Chance Guess"
              : "Match Complete";

  const topWinnerId = state.winnerIds[0];
  const topWinner = topWinnerId ? playerMap.get(topWinnerId) : undefined;

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#17092E] via-[#260E49] to-[#120624]">
      <ArenaBackground theme={boardTheme} />
      {/* Top Status Strip */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-3 pt-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F472B6]/45 bg-[#3B1059]/85 px-3 py-1 text-xs font-black tracking-wide text-[#FBCFE8] shadow">
            <Sparkles className="h-3.5 w-3.5 text-[#F472B6]" />
            <span>IMPOSTER</span>
          </span>
          <span className="rounded-full border border-[#BD83FF]/30 bg-black/35 px-2.5 py-1 text-[11px] font-extrabold text-white">
            {phaseBadge}
          </span>
          <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase text-[#E9D5FF] sm:inline-block">
            {state.config.variant} · {state.config.votingMode}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {state.phase !== "finished" && <PhaseCountdown deadline={turnDeadline} />}
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="relative inline-flex items-center gap-1 rounded-full border border-[#BD83FF]/35 bg-[#34145B]/85 px-2.5 py-1 text-xs font-bold text-white active:scale-95"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#BD83FF]" />
              <span className="hidden sm:inline">Room Chat</span>
              {unreadChat && (
                <span className="h-2 w-2 rounded-full bg-[#FF304D]" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Player Roster Strip */}
      <div className="relative z-10 mx-auto mt-2.5 w-full max-w-4xl px-3">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {state.playerOrder.map((pid) => {
            const p = playerMap.get(pid);
            const eliminated = state.eliminatedIds.includes(pid);
            const isTurn = state.currentCluePlayerId === pid;
            const hasConfirmed =
              state.phase === "role_reveal" && state.roleConfirmedIds.includes(pid);
            const hasVoted =
              state.phase === "voting" && state.votedPlayerIds.includes(pid);
            const knownBad = state.knownImposterIds.includes(pid);
            const latestClue = [...state.clues]
              .reverse()
              .find((c) => c.playerId === pid);

            return (
              <div
                key={pid}
                className={`flex min-w-[76px] shrink-0 flex-col items-center rounded-2xl border px-2 py-1.5 text-center transition ${
                  isTurn
                    ? "border-[#FFD43B] bg-[#461775]/95 shadow-[0_0_16px_rgba(255,212,59,0.35)]"
                    : knownBad
                      ? "border-[#FF304D]/65 bg-[#3B0D2B]/90"
                      : eliminated
                        ? "border-white/10 bg-black/30 opacity-45 grayscale"
                        : "border-[#BD83FF]/25 bg-[#230D40]/80"
                }`}
              >
                <div className="relative">
                  <img
                    src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    alt={p?.name ?? pid}
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-[#BD83FF]/50"
                  />
                  {(hasConfirmed || hasVoted) && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#19E58B] text-[#05291C]">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="mt-1 max-w-[68px] truncate text-[11px] font-extrabold text-white">
                  {pid === viewerId ? "You" : (p?.name ?? pid)}
                </span>
                {latestClue ? (
                  <span className="mt-0.5 max-w-[70px] truncate rounded-full bg-white/10 px-1.5 py-0.5 text-[9.5px] font-bold text-[#FBCFE8]">
                    {latestClue.text}
                  </span>
                ) : (
                  <span className="mt-0.5 text-[9px] font-semibold text-[#D8C9EA]/75">
                    {eliminated
                      ? "Out"
                      : isTurn
                        ? "Clue Turn"
                        : hasVoted
                          ? "Voted"
                          : p?.isBot
                            ? "AI"
                            : "Ready"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Game Arena */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
        {/* Status Banner */}
        {state.endReason && state.phase !== "finished" && (
          <div className="rounded-2xl border border-[#FFD43B]/45 bg-[#34145B]/90 px-3.5 py-2 text-center text-xs font-extrabold text-[#FFD43B]">
            {state.endReason}
          </div>
        )}

        {(state.phase === "clues" ||
          state.phase === "discussion" ||
          state.phase === "voting") && (
          <DeductionReactionBar
            game="imposter"
            candidates={state.aliveIds
              .filter((id) => id !== viewerId)
              .map((id) => ({ id, name: playerMap.get(id)?.name ?? id }))}
            canSendChat={isAlive}
            send={send}
            onSendChat={
              state.phase === "discussion" && isAlive
                ? (text) => {
                    playSound("chat");
                    sendGameAction({ type: "send_debate", text });
                  }
                : undefined
            }
          />
        )}

        {/* PHASE 1: ROLE REVEAL */}
        {state.phase === "role_reveal" && (
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center">
            <div
              className={`w-full rounded-3xl border p-5 text-center shadow-2xl ${
                isImposter
                  ? "border-[#FF304D]/65 bg-gradient-to-b from-[#450A2B]/95 to-[#1C071E]/95 shadow-[0_0_38px_rgba(255,48,77,0.3)]"
                  : "border-[#FFD43B]/55 bg-gradient-to-b from-[#34145B]/95 to-[#170B2B]/95 shadow-[0_0_36px_rgba(148,46,255,0.35)]"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-widest text-[#D8C9EA]">
                  Your Secret Dossier
                </span>
                <button
                  type="button"
                  onClick={() => setHideSecret((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  {hideSecret ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  <span>{hideSecret ? "Reveal" : "Hide"}</span>
                </button>
              </div>

              {hideSecret ? (
                <div className="my-8 rounded-2xl border border-dashed border-white/25 bg-black/35 px-4 py-10">
                  <p className="text-sm font-extrabold text-[#D8C9EA]">
                    Card hidden to prevent screen peeking 👀
                  </p>
                </div>
              ) : (
                <>
                  <img
                    src={
                      isImposter
                        ? "/assets/deduction/role-imposter.svg"
                        : state.secretImageUrl ?? "/assets/deduction/role-crew.jpg"
                    }
                    alt={isImposter ? "Imposter" : "Secret Role"}
                    className={`mx-auto h-28 w-28 rounded-3xl object-cover shadow-xl ring-4 ${
                      isImposter ? "ring-[#FF304D]" : "ring-[#FFD43B]"
                    }`}
                  />

                  <h2
                    className={`mt-3 font-display text-2xl font-black tracking-wide ${
                      isImposter ? "text-[#FF4D6D]" : "text-[#FFD43B]"
                    }`}
                  >
                    {state.myRole === "spectator"
                      ? "SPECTATOR"
                      : isImposter
                        ? "IMPOSTER"
                        : state.config.variant === "question"
                          ? "CREWMATE"
                          : state.secretWord ?? "CREWMATE"}
                  </h2>

                  {state.categoryLabel ? (
                    <p className="mt-1 inline-block rounded-full bg-white/10 px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#FBCFE8]">
                      Category: {state.categoryLabel}
                    </p>
                  ) : (
                    <p className="mt-1 inline-block rounded-full bg-[#FF304D]/25 px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#FFD43B]">
                      Blind Mode · No Category Hint!
                    </p>
                  )}

                  {state.myPrompt && (
                    <div className="mt-3 rounded-2xl border border-[#BD83FF]/35 bg-black/30 p-3 text-sm font-bold text-white">
                      {state.myPrompt}
                    </div>
                  )}

                  {isImposter && fellowImposters.length > 0 && (
                    <p className="mt-2 text-xs font-bold text-[#FBCFE8]">
                      Fellow Imposters: {fellowImposters.join(", ")}
                    </p>
                  )}

                  <p className="mt-2.5 text-xs font-medium text-[#D8C9EA]">
                    {isImposter
                      ? "Blend in with the clues and don't let anyone suspect you!"
                      : "Give subtle 1-word clues without handing the answer to the Imposter."}
                  </p>
                </>
              )}

              {state.myRole !== "spectator" && (
                <button
                  type="button"
                  disabled={state.roleConfirmedIds.includes(viewerId)}
                  onClick={handleConfirmRole}
                  className="gm-create-btn mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold disabled:opacity-55"
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {state.roleConfirmedIds.includes(viewerId)
                      ? `Waiting for others (${state.roleConfirmedIds.length}/${state.aliveIds.length})`
                      : "Got it!"}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* COMPACT SECRET BAR FOR CLUES / DISCUSSION / VOTING */}
        {state.phase !== "role_reveal" && state.phase !== "finished" && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#BD83FF]/30 bg-[#230D40]/90 px-3.5 py-2.5 shadow">
            <div className="flex min-w-0 items-center gap-2.5">
              {state.secretImageUrl && !hideSecret ? (
                <img
                  src={state.secretImageUrl}
                  alt="Secret scene"
                  className="h-11 w-11 shrink-0 rounded-xl object-cover ring-2 ring-[#FFD43B]"
                />
              ) : (
                <img
                  src={
                    isImposter
                      ? "/assets/deduction/role-imposter.svg"
                      : "/assets/deduction/role-crew.jpg"
                  }
                  alt="Role"
                  className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-white/25"
                />
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#D8C9EA]">
                  {isImposter ? "Your Role" : state.myPrompt ? "Your Question" : "Secret Word"}
                  {state.categoryLabel ? ` · ${state.categoryLabel}` : " · Blind"}
                </p>
                <p className="truncate font-display text-base font-black text-white">
                  {hideSecret
                    ? "••••••••"
                    : state.myRole === "spectator"
                      ? "Spectating"
                      : isImposter
                        ? state.myPrompt ?? "IMPOSTER (Bluff!)"
                        : state.myPrompt ?? state.secretWord ?? "CREWMATE"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHideSecret((v) => !v)}
              className="shrink-0 rounded-xl bg-white/10 p-2 text-[#D8C9EA] active:scale-95"
              title={hideSecret ? "Show Secret" : "Hide Secret"}
            >
              {hideSecret ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        )}

        {/* PHASE 2: CLUE ROUNDS */}
        {state.phase === "clues" && (
          <div className="grid gap-3 md:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-3xl border border-[#BD83FF]/35 bg-[#230D40]/90 p-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  {isMyClueTurn
                    ? state.config.variant === "question"
                      ? "Your Turn — Answer the Question!"
                      : "Your Turn — Give 1 Clue!"
                    : `Waiting for ${playerMap.get(state.currentCluePlayerId ?? "")?.name ?? "player"}...`}
                </h3>
                <span className="rounded-full bg-[#942EFF]/35 px-2.5 py-0.5 text-[11px] font-bold text-[#FBCFE8]">
                  Round {state.clueRound}/{state.config.clueRounds}
                </span>
              </div>

              {isMyClueTurn ? (
                <div className="mt-3 space-y-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSubmitClue(clueInput, false);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      value={clueInput}
                      maxLength={48}
                      onChange={(e) => setClueInput(e.target.value)}
                      placeholder={
                        state.config.variant === "question"
                          ? "Type your short answer..."
                          : "Type a 1–2 word clue..."
                      }
                      className="flex-1 rounded-2xl border border-[#BD83FF]/45 bg-[#120723] px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-[#FFD43B]"
                    />
                    <button
                      type="submit"
                      disabled={!clueInput.trim()}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FF9E24] px-4 py-2.5 text-sm font-extrabold text-[#1A0900] disabled:opacity-45 active:scale-95"
                    >
                      <Send className="h-4 w-4" />
                      <span>Send</span>
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => handleSubmitClue("", true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#19E58B]/40 bg-[#19E58B]/15 px-3 py-1.5 text-xs font-extrabold text-[#19E58B] active:scale-95"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>I gave my clue on Voice Chat</span>
                  </button>

                  {state.clueSuggestions.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold text-[#FFD43B]">
                        💡 Safe Clue Suggestions (Only visible to you)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {state.clueSuggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => handleSubmitClue(s, false)}
                            className="rounded-xl border border-[#BD83FF]/40 bg-[#34145B] px-3 py-1.5 text-xs font-extrabold text-white hover:border-[#FFD43B] active:scale-95"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4 text-center text-xs font-semibold text-[#D8C9EA]">
                  Watch everyone&apos;s clues closely — spot who sounds too vague or off-topic!
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-[#BD83FF]/25 bg-[#1B0B33]/90 p-4">
              <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#BD83FF]">
                Clue Board ({state.clues.length})
              </p>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {state.clues.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#D8C9EA]/65">
                    Clues will appear here in order...
                  </p>
                ) : (
                  state.clues.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-[#D8C9EA]">
                        R{c.round} · {playerMap.get(c.playerId)?.name ?? c.playerId}
                      </span>
                      <span className="rounded-lg bg-[#942EFF]/35 px-2 py-0.5 font-extrabold text-white">
                        {c.text}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* PHASE 3: DISCUSSION */}
        {state.phase === "discussion" && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-3xl border border-[#BD83FF]/30 bg-[#230D40]/90 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  Clues Summary
                </h3>
                {isAlive && (
                  <button
                    type="button"
                    disabled={state.readyToVoteIds.includes(viewerId)}
                    onClick={() => sendGameAction({ type: "ready_to_vote" })}
                    className="rounded-xl bg-[#FFD43B] px-3 py-1.5 text-xs font-black text-[#170B2B] disabled:opacity-55 active:scale-95"
                  >
                    {state.readyToVoteIds.includes(viewerId)
                      ? `Voted Ready (${state.readyToVoteIds.length})`
                      : "Ready to Vote →"}
                  </button>
                )}
              </div>
              <div className="max-h-60 space-y-1.5 overflow-y-auto">
                {state.clues.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl bg-black/30 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-[#E9D5FF]">
                      {playerMap.get(c.playerId)?.name ?? c.playerId}
                    </span>
                    <span className="font-black text-[#FBCFE8]">{c.text}</span>
                  </div>
                ))}
              </div>
              {meHost && (
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "force_start_vote" })}
                  className="mt-3 w-full rounded-xl border border-[#FFD43B]/45 bg-[#34145B] py-2 text-xs font-extrabold text-[#FFD43B] active:scale-95"
                >
                  Host: Start Voting Now
                </button>
              )}
            </div>

            <div className="flex flex-col rounded-3xl border border-[#BD83FF]/30 bg-[#1B0B33]/90 p-4">
              <h3 className="mb-2 font-display text-base font-bold text-white">
                Table Debate
              </h3>
              <div className="max-h-48 flex-1 space-y-1.5 overflow-y-auto rounded-2xl bg-black/25 p-2.5">
                {state.debateMessages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#D8C9EA]/65">
                    Debate who the Imposter is — or talk live on Voice Chat!
                  </p>
                ) : (
                  state.debateMessages.map((m) => (
                    <div key={m.id} className="text-xs">
                      <span className="font-extrabold text-[#FFD43B]">
                        {playerMap.get(m.playerId)?.name ?? m.playerId}:{" "}
                      </span>
                      <span className="text-white">{m.text}</span>
                    </div>
                  ))
                )}
              </div>
              {isAlive && (
                <form onSubmit={handleSendDebate} className="mt-2.5 flex gap-2">
                  <input
                    value={debateInput}
                    maxLength={140}
                    onChange={(e) => setDebateInput(e.target.value)}
                    placeholder="Share your suspicion..."
                    className="flex-1 rounded-xl border border-white/15 bg-[#120723] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-[#FFD43B]"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#942EFF] px-3 py-2 text-xs font-extrabold text-white active:scale-95"
                  >
                    Send
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* PHASE 4: VOTING */}
        {state.phase === "voting" && (
          <div className="rounded-3xl border border-[#FFD43B]/40 bg-[#230D40]/95 p-4 shadow-2xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-black text-white">
                  Who is the Imposter?
                </h3>
                <p className="text-xs text-[#D8C9EA]">
                  {state.config.votingMode === "anonymous"
                    ? "Anonymous voting — ballots stay hidden until revealed."
                    : "Public voting — votes are visible to the room."}{" "}
                  ({state.votedPlayerIds.length}/{state.aliveIds.length} cast)
                </p>
              </div>
              {isAlive && !state.myVote && (
                <button
                  type="button"
                  onClick={() => setSelectedVote("skip")}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
                    selectedVote === "skip"
                      ? "border-[#FFD43B] bg-[#FFD43B] text-[#170B2B]"
                      : "border-white/20 bg-white/5 text-[#D8C9EA]"
                  }`}
                >
                  Skip Vote
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {state.aliveIds.map((pid) => {
                const p = playerMap.get(pid);
                const isSelf = pid === viewerId;
                const chosen = selectedVote === pid || state.myVote === pid;
                const votersForTarget = state.revealedVotes
                  ? Object.entries(state.revealedVotes)
                      .filter(([, target]) => target === pid)
                      .map(([voter]) => playerMap.get(voter)?.name ?? voter)
                  : [];

                return (
                  <button
                    key={pid}
                    type="button"
                    disabled={!isAlive || Boolean(state.myVote) || isSelf}
                    onClick={() => setSelectedVote(pid)}
                    className={`flex flex-col items-center rounded-2xl border p-3 text-center transition ${
                      chosen
                        ? "border-[#FFD43B] bg-[#942EFF]/45 ring-2 ring-[#FFD43B]/60"
                        : isSelf
                          ? "border-white/10 bg-black/25 opacity-55"
                          : "border-white/15 bg-[#170B2B]/90 hover:border-[#BD83FF]"
                    }`}
                  >
                    <img
                      src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                      alt={p?.name ?? pid}
                      className="h-12 w-12 rounded-full object-cover ring-2 ring-white/25"
                    />
                    <span className="mt-1.5 truncate text-xs font-extrabold text-white">
                      {isSelf ? "You" : (p?.name ?? pid)}
                    </span>
                    <span className="mt-0.5 text-[10px] text-[#FBCFE8]">
                      {state.clues.find((c) => c.playerId === pid)?.text ?? "No clue"}
                    </span>
                    {votersForTarget.length > 0 && (
                      <span className="mt-1 rounded-full bg-[#FF304D]/25 px-2 py-0.5 text-[10px] font-bold text-[#FFD43B]">
                        {votersForTarget.length} vote{votersForTarget.length > 1 ? "s" : ""}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {isAlive && !state.myVote && (
              <button
                type="button"
                disabled={!selectedVote}
                onClick={handleConfirmVote}
                className="gm-create-btn mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold disabled:opacity-45"
              >
                <Vote className="h-4 w-4" />
                <span>Confirm Vote</span>
              </button>
            )}
          </div>
        )}

        {/* PHASE 5: FINAL GUESS */}
        {state.phase === "final_guess" && (
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center">
            <div className="w-full rounded-3xl border border-[#FF304D]/65 bg-gradient-to-b from-[#450A2B]/95 to-[#170B2B]/95 p-5 text-center shadow-2xl">
              <ShieldAlert className="mx-auto h-10 w-10 text-[#FF4D6D]" />
              <h2 className="mt-2 font-display text-2xl font-black text-white">
                Caught the Imposter!
              </h2>
              <p className="mt-1 text-xs font-semibold text-[#FBCFE8]">
                {playerMap.get(state.caughtImposterId ?? "")?.name ?? "The Imposter"} gets one final chance to guess the secret word!
              </p>

              {state.caughtImposterId === viewerId ? (
                <form onSubmit={handleSubmitFinalGuess} className="mt-4 space-y-2.5">
                  <input
                    value={finalGuessInput}
                    maxLength={40}
                    onChange={(e) => setFinalGuessInput(e.target.value)}
                    placeholder="Type your secret word guess..."
                    className="w-full rounded-2xl border border-[#FF4D6D]/60 bg-[#120723] px-4 py-3 text-center text-sm font-extrabold text-white uppercase outline-none focus:border-[#FFD43B]"
                  />
                  <button
                    type="submit"
                    disabled={!finalGuessInput.trim()}
                    className="gm-create-btn w-full rounded-2xl py-3 text-sm font-extrabold disabled:opacity-45"
                  >
                    Submit Final Guess →
                  </button>
                </form>
              ) : (
                <div className="mt-4 rounded-2xl border border-white/15 bg-black/30 px-4 py-4 text-xs font-bold text-[#FFD43B]">
                  Waiting for {playerMap.get(state.caughtImposterId ?? "")?.name ?? "Imposter"} to submit their guess...
                </div>
              )}
            </div>
          </div>
        )}

        {/* REVEAL SUMMARY WHEN FINISHED */}
        {state.phase === "finished" && (
          <div className="rounded-3xl border border-[#FFD43B]/45 bg-[#230D40]/95 p-4 text-center shadow-xl">
            <h3 className="font-display text-xl font-black text-[#FFD43B]">
              {state.winningTeam === "crew" ? "Crewmates Win!" : "Imposters Win!"}
            </h3>
            <p className="mt-1 text-xs font-semibold text-[#E9D5FF]">{state.endReason}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
              {state.secretWord && (
                <span className="rounded-full bg-[#FFD43B]/20 px-3 py-1 font-extrabold text-[#FFD43B]">
                  Secret Word: {state.secretWord}
                </span>
              )}
              <span className="rounded-full bg-[#FF304D]/25 px-3 py-1 font-extrabold text-[#FBCFE8]">
                Imposter(s):{" "}
                {state.knownImposterIds
                  .map((id) => playerMap.get(id)?.name ?? id)
                  .join(", ")}
              </span>
            </div>
            {state.revealedCrewQuestion && state.revealedImposterQuestion && (
              <div className="mt-3 grid gap-2 text-left text-xs sm:grid-cols-2">
                <div className="rounded-2xl bg-black/30 p-3">
                  <p className="font-bold text-[#19E58B]">Crew Question</p>
                  <p className="mt-0.5 text-white">{state.revealedCrewQuestion}</p>
                </div>
                <div className="rounded-2xl bg-black/30 p-3">
                  <p className="font-bold text-[#FF4D6D]">Imposter Question</p>
                  <p className="mt-0.5 text-white">{state.revealedImposterQuestion}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <GameResultModal
        open={state.phase === "finished"}
        winnerName={topWinner?.name ?? "Winners"}
        winnerAvatarUrl={
          topWinnerId
            ? resolvePlayerAvatarUrl(topWinnerId, viewerId, viewerAvatarUrl, players)
            : "/assets/avatars/avatar-default.jpg"
        }
        title={state.winningTeam === "crew" ? "Crewmates Win!" : "Imposters Win!"}
        subtitle={state.endReason ?? "Match complete!"}
        extraContent={(() => {
          const badges = computeDeductionBadges({ game: "imposter", state });
          return (
            <div className="space-y-1 text-left text-xs">
              {state.playerOrder.map((id) => {
                const badge = badges[id];
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-white">
                        {playerMap.get(id)?.name ?? id}
                      </span>
                      {badge && (
                        <span className="ml-1.5 inline-block rounded-full bg-[#FFD43B]/20 px-1.5 py-0.5 text-[10px] font-extrabold text-[#FFD43B]">
                          {badge.emoji} {badge.title}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-extrabold text-[#FBCFE8]">
                      {state.knownImposterIds.includes(id) ? "🎭 Imposter" : "🛡️ Crew"} ·{" "}
                      {state.scores[id] ?? 0} pts
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })()}
        isHost={meHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
