import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Compass,
  Eye,
  EyeOff,
  MapPin,
  MessageSquare,
  Mic,
  Search,
  Send,
  ShieldAlert
} from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { computeDeductionBadges } from "@shared/games/deductionHighlights";
import type { SpyfallPublicState } from "@shared/games/spyfall/types";
import { SPYFALL_LOCATIONS } from "@shared/games/spyfall/locations";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { DeductionReactionBar } from "../components/gameplay/shared/DeductionReactionBar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { PhaseCountdown } from "../components/gameplay/shared/PhaseCountdown";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { playSound, triggerHaptic } from "../utils/sound";

interface SpyfallBoardProps {
  state: SpyfallPublicState;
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

export function SpyfallBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "cyber-cyan",
  turnDeadline,
  unreadChat = false,
  onOpenChat,
  sendGameAction,
  send
}: SpyfallBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const [hideDossier, setHideDossier] = useState(false);
  const [targetId, setTargetId] = useState<string>("");
  const [questionText, setQuestionText] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [selectedGuessLocId, setSelectedGuessLocId] = useState<string>("");
  const [showAccusePicker, setShowAccusePicker] = useState(false);
  const prevPhaseRef = useRef(state.phase);

  const activeDeadline = state.roundEndsAt ?? turnDeadline;

  useEffect(() => {
    if (prevPhaseRef.current === state.phase) return;
    prevPhaseRef.current = state.phase;
    if (state.phase === "questioning") playSound("turn");
    else if (state.phase === "accusation_vote") playSound("gavel");
    else if (state.phase === "spy_final_guess") playSound("error");
    else if (state.phase === "finished") playSound("win");
  }, [state.phase]);

  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    for (const p of players) map.set(p.id, p);
    return map;
  }, [players]);

  const packLocations = useMemo(
    () =>
      state.availableLocationIds.map((id) => {
        const builtIn = SPYFALL_LOCATIONS.find((l) => l.id === id);
        if (builtIn) return builtIn;
        return {
          id,
          name: state.customLocationNames?.[id] ?? id,
          pack: "city" as const,
          emoji: "📍",
          accentHex: "#22D3EE",
          roles: [],
          botAnswers: []
        };
      }),
    [state.availableLocationIds, state.customLocationNames]
  );

  // Pick a sensible default target when it becomes viewer's turn to ask
  useEffect(() => {
    if (
      state.phase === "questioning" &&
      !state.pendingTargetId &&
      state.currentQuestionerId === viewerId
    ) {
      const candidates = state.playerOrder.filter((id) => id !== viewerId);
      setTargetId((prev) =>
        prev && candidates.includes(prev) ? prev : (candidates[0] ?? "")
      );
    }
    setQuestionText("");
    setAnswerText("");
  }, [
    state.phase,
    state.currentQuestionerId,
    state.pendingTargetId,
    state.playerOrder,
    viewerId
  ]);

  const meHost = Boolean(playerMap.get(viewerId)?.isHost);
  const isSpy = state.myRole === "spy";
  const isQuestioner =
    state.phase === "questioning" &&
    !state.pendingTargetId &&
    state.currentQuestionerId === viewerId;
  const isAnswering =
    state.phase === "questioning" && state.pendingTargetId === viewerId;

  const secretLocationDef = state.secretLocationId
    ? SPYFALL_LOCATIONS.find((l) => l.id === state.secretLocationId)
    : undefined;

  const latestQA = state.qaHistory[state.qaHistory.length - 1];
  const topWinnerId = state.winnerIds[0];
  const topWinner = topWinnerId ? playerMap.get(topWinnerId) : undefined;

  const fellowSpies = state.knownSpyIds
    .filter((id) => id !== viewerId)
    .map((id) => playerMap.get(id)?.name ?? id);

  const handleAsk = (text: string, spokenOnVoice = false) => {
    if (!targetId) return;
    const clean = text.trim();
    if (!spokenOnVoice && !clean) return;
    triggerHaptic(18);
    playSound("tile");
    sendGameAction({
      type: "ask_question",
      targetId,
      question: clean,
      spokenOnVoice
    });
    setQuestionText("");
  };

  const handleAnswer = (text: string, spokenOnVoice = false) => {
    const clean = text.trim();
    if (!spokenOnVoice && !clean) return;
    triggerHaptic(12);
    playSound("tile");
    sendGameAction({
      type: "answer_question",
      answer: clean,
      spokenOnVoice
    });
    setAnswerText("");
  };

  const handleAccuse = (suspectId: string) => {
    triggerHaptic(28);
    playSound("turn");
    setShowAccusePicker(false);
    sendGameAction({ type: "start_accusation", suspectId });
  };

  const handleSpyGuess = () => {
    if (!selectedGuessLocId) return;
    triggerHaptic(30);
    playSound("chip");
    sendGameAction({
      type:
        state.phase === "spy_final_guess"
          ? "submit_final_guess"
          : "spy_reveal_guess",
      locationId: selectedGuessLocId
    });
  };

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#090F29] via-[#131942] to-[#08152E]">
      <ArenaBackground theme={boardTheme} />
      {/* Top Status Strip */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-3 pt-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22D3EE]/50 bg-[#0B2A4A]/90 px-3 py-1 text-xs font-black tracking-wide text-[#67E8F9] shadow">
            <Search className="h-3.5 w-3.5 text-[#22D3EE]" />
            <span>SPYFALL</span>
          </span>
          <span className="rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[11px] font-extrabold text-white">
            {state.phase === "role_reveal"
              ? "Briefing"
              : state.phase === "questioning"
                ? "Interrogation"
                : state.phase === "accusation_vote"
                  ? "Accusation Vote"
                  : state.phase === "spy_final_guess"
                    ? "Spy Final Guess"
                    : "Case Closed"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {state.phase !== "finished" && (
            <PhaseCountdown
              deadline={activeDeadline}
              urgentMs={30_000}
              normalClassName="border-[#22D3EE]/50 bg-[#0F2447]/90 text-[#FFD43B]"
            />
          )}
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="relative inline-flex items-center gap-1 rounded-full border border-[#22D3EE]/35 bg-[#112247]/85 px-2.5 py-1 text-xs font-bold text-white active:scale-95"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#22D3EE]" />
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
            const isAsking =
              state.phase === "questioning" &&
              !state.pendingTargetId &&
              state.currentQuestionerId === pid;
            const isTarget =
              state.phase === "questioning" && state.pendingTargetId === pid;
            const confirmed =
              state.phase === "role_reveal" && state.roleConfirmedIds.includes(pid);
            const caughtSpy = state.eliminatedSpyIds.includes(pid);

            return (
              <div
                key={pid}
                className={`flex min-w-[78px] shrink-0 flex-col items-center rounded-2xl border px-2 py-1.5 text-center transition ${
                  isAsking || isTarget
                    ? "border-[#22D3EE] bg-[#0D385C]/95 shadow-[0_0_16px_rgba(34,211,238,0.35)]"
                    : caughtSpy
                      ? "border-[#FF304D]/65 bg-[#3A1026]/85"
                      : "border-[#38BDF8]/25 bg-[#0F1B3D]/85"
                }`}
              >
                <div className="relative">
                  <img
                    src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    alt={p?.name ?? pid}
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-[#38BDF8]/50"
                  />
                  {confirmed && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#19E58B] text-[#05291C]">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="mt-1 max-w-[70px] truncate text-[11px] font-extrabold text-white">
                  {pid === viewerId ? "You" : (p?.name ?? pid)}
                </span>
                <span className="mt-0.5 text-[9.5px] font-bold text-[#67E8F9]">
                  {caughtSpy
                    ? "Caught Spy"
                    : isTarget
                      ? "Answering"
                      : isAsking
                        ? "Asking"
                        : p?.isBot
                          ? "AI Agent"
                          : "Ready"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
        {/* Secret Location / Spy Dossier Banner */}
        {state.phase === "role_reveal" ? (
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center">
            <div
              className={`w-full rounded-3xl border p-5 text-center shadow-2xl ${
                isSpy
                  ? "border-[#22D3EE]/70 bg-gradient-to-b from-[#0C264A]/95 to-[#090F24]/95 shadow-[0_0_38px_rgba(34,211,238,0.28)]"
                  : "border-[#34D399]/60 bg-gradient-to-b from-[#13294B]/95 to-[#091229]/95 shadow-[0_0_34px_rgba(52,211,153,0.25)]"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-widest text-[#A5F3FC]">
                  Classified Briefing
                </span>
                <button
                  type="button"
                  onClick={() => setHideDossier((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  {hideDossier ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  <span>{hideDossier ? "Reveal" : "Hide"}</span>
                </button>
              </div>

              {hideDossier ? (
                <div className="my-8 rounded-2xl border border-dashed border-white/25 bg-black/35 px-4 py-10">
                  <p className="text-sm font-extrabold text-[#A5F3FC]">
                    Dossier hidden — keep your role secret!
                  </p>
                </div>
              ) : isSpy ? (
                <>
                  <img
                    src="/assets/deduction/role-spy.svg"
                    alt="The Spy"
                    className="mx-auto h-28 w-28 rounded-3xl object-cover ring-4 ring-[#22D3EE]"
                  />
                  <h2 className="mt-3 font-display text-2xl font-black text-[#22D3EE]">
                    YOU ARE THE SPY
                  </h2>
                  {fellowSpies.length > 0 && (
                    <p className="mt-1 text-xs font-bold text-[#A5F3FC]">
                      Co-Spy: {fellowSpies.join(", ")}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-[#CBD5E1]">
                    Listen carefully to every answer, figure out the location, and blend right in!
                  </p>
                </>
              ) : (
                <>
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-[#34D399]/60 bg-[#0B2A3C] text-5xl shadow-lg">
                    {secretLocationDef?.emoji ?? "📍"}
                  </div>
                  <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-[#6EE7B7]">
                    Current Location
                  </p>
                  <h2 className="font-display text-2xl font-black text-white">
                    {state.secretLocationName ?? "SECRET"}
                  </h2>
                  {state.myLocationRole && (
                    <span className="mt-1.5 inline-block rounded-full bg-[#34D399]/20 px-3 py-0.5 text-xs font-extrabold text-[#6EE7B7]">
                      Your Role: {state.myLocationRole}
                    </span>
                  )}
                  <p className="mt-2 text-xs text-[#CBD5E1]">
                    Ask sharp questions and spot who doesn&apos;t know where we are!
                  </p>
                </>
              )}

              {state.myRole !== "spectator" && (
                <button
                  type="button"
                  disabled={state.roleConfirmedIds.includes(viewerId)}
                  onClick={() => {
                    playSound("tile");
                    sendGameAction({ type: "confirm_role" });
                  }}
                  className="gm-create-btn mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold disabled:opacity-55"
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {state.roleConfirmedIds.includes(viewerId)
                      ? `Agents Briefing (${state.roleConfirmedIds.length}/${state.playerOrder.length})`
                      : "Got it — Start Clock!"}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : (
          state.phase !== "finished" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#22D3EE]/35 bg-[#0F1B3D]/90 px-3.5 py-2.5 shadow">
              <div className="flex items-center gap-2.5">
                {isSpy && !hideDossier ? (
                  <img
                    src="/assets/deduction/role-spy.svg"
                    alt="Spy"
                    className="h-10 w-10 rounded-xl object-cover ring-2 ring-[#22D3EE]"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0C2B48] text-2xl">
                    {hideDossier ? "🕶️" : (secretLocationDef?.emoji ?? "📍")}
                  </div>
                )}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#67E8F9]">
                    {isSpy ? "Secret Identity" : "Current Location"}
                  </p>
                  <p className="font-display text-base font-black text-white">
                    {hideDossier
                      ? "••••••••"
                      : state.myRole === "spectator"
                        ? "Spectator View"
                        : isSpy
                          ? "SPY (Deduce Location!)"
                          : `${state.secretLocationName ?? "Location"}${
                              state.myLocationRole ? ` · ${state.myLocationRole}` : ""
                            }`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHideDossier((v) => !v)}
                  className="rounded-xl bg-white/10 p-2 text-[#A5F3FC] active:scale-95"
                  title="Hide or show secret card"
                >
                  {hideDossier ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                {state.phase === "questioning" &&
                  state.myRole !== "spectator" &&
                  !state.eliminatedSpyIds.includes(viewerId) && (
                    <button
                      type="button"
                      onClick={() => setShowAccusePicker((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#FF304D]/55 bg-[#FF304D]/20 px-3 py-1.5 text-xs font-extrabold text-[#FFD43B] active:scale-95"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Accuse Spy</span>
                    </button>
                  )}
              </div>
            </div>
          )
        )}

        {/* ACCUSE PICKER DRAWER */}
        {showAccusePicker && state.phase === "questioning" && (
          <div className="rounded-2xl border border-[#FF304D]/60 bg-[#2C0E2E]/95 p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-extrabold text-[#FFD43B]">
                Select who you want to accuse as the Spy:
              </p>
              <button
                type="button"
                onClick={() => setShowAccusePicker(false)}
                className="text-xs font-bold text-[#D8C9EA]"
              >
                Cancel
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.playerOrder
                .filter((id) => id !== viewerId && !state.eliminatedSpyIds.includes(id))
                .map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => handleAccuse(pid)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF304D]/45 bg-black/35 px-3 py-1.5 text-xs font-bold text-white hover:bg-[#FF304D]/35 active:scale-95"
                  >
                    <img
                      src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                      alt={playerMap.get(pid)?.name ?? pid}
                      className="h-5 w-5 rounded-full object-cover"
                    />
                    <span>{playerMap.get(pid)?.name ?? pid}</span>
                  </button>
                ))}
            </div>
          </div>
        )}

        {(state.phase === "questioning" || state.phase === "accusation_vote") && (
          <DeductionReactionBar
            game="spyfall"
            candidates={state.playerOrder
              .filter((id) => id !== viewerId && !state.eliminatedSpyIds.includes(id))
              .map((id) => ({ id, name: playerMap.get(id)?.name ?? id }))}
            canSendChat={state.myRole !== "spectator"}
            send={send}
          />
        )}

        {/* PHASE 2: QUESTIONING */}
        {state.phase === "questioning" && (
          <div className="grid gap-3 md:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-3 rounded-3xl border border-[#22D3EE]/30 bg-[#0F1B3D]/90 p-4 shadow-xl">
              {isQuestioner ? (
                <>
                  <h3 className="font-display text-base font-black text-[#67E8F9]">
                    Your Turn — Ask Anyone a Question!
                  </h3>
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-[#CBD5E1]">
                      Target Player
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {state.playerOrder
                        .filter((id) => id !== viewerId)
                        .map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => setTargetId(pid)}
                            className={`rounded-xl border px-2.5 py-1 text-xs font-bold transition ${
                              targetId === pid
                                ? "border-[#22D3EE] bg-[#22D3EE]/25 text-white"
                                : "border-white/15 bg-black/30 text-[#CBD5E1]"
                            }`}
                          >
                            {playerMap.get(pid)?.name ?? pid}
                          </button>
                        ))}
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAsk(questionText, false);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      value={questionText}
                      maxLength={140}
                      onChange={(e) => setQuestionText(e.target.value)}
                      placeholder={`Ask ${playerMap.get(targetId)?.name ?? "player"}...`}
                      className="flex-1 rounded-2xl border border-[#22D3EE]/40 bg-[#090F24] px-3.5 py-2.5 text-xs font-bold text-white outline-none focus:border-[#FFD43B]"
                    />
                    <button
                      type="submit"
                      disabled={!targetId || !questionText.trim()}
                      className="inline-flex items-center gap-1 rounded-2xl bg-[#22D3EE] px-4 py-2 text-xs font-black text-[#062033] disabled:opacity-45 active:scale-95"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Ask</span>
                    </button>
                  </form>

                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() => handleAsk("", true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#19E58B]/40 bg-[#19E58B]/15 px-3 py-1.5 text-xs font-extrabold text-[#19E58B] disabled:opacity-45 active:scale-95"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>Asked on Voice Chat</span>
                  </button>

                  {state.questionSuggestions.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold text-[#FFD43B]">
                        💡 Question Ideas (Only visible to you)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {state.questionSuggestions.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => handleAsk(q, false)}
                            className="rounded-xl border border-[#22D3EE]/35 bg-[#12284D] px-2.5 py-1.5 text-left text-[11px] font-bold text-[#A5F3FC] hover:border-[#FFD43B] active:scale-95"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : isAnswering && latestQA ? (
                <>
                  <h3 className="font-display text-base font-black text-[#FFD43B]">
                    {playerMap.get(latestQA.questionerId)?.name ?? "Someone"} asks you:
                  </h3>
                  <div className="rounded-2xl border border-[#22D3EE]/50 bg-[#0A1E3D] p-3 text-sm font-extrabold text-white">
                    &ldquo;{latestQA.question}&rdquo;
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAnswer(answerText, false);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      value={answerText}
                      maxLength={140}
                      onChange={(e) => setAnswerText(e.target.value)}
                      placeholder="Give a convincing answer without giving it away..."
                      className="flex-1 rounded-2xl border border-[#FFD43B]/45 bg-[#090F24] px-3.5 py-2.5 text-xs font-bold text-white outline-none focus:border-[#22D3EE]"
                    />
                    <button
                      type="submit"
                      disabled={!answerText.trim()}
                      className="rounded-2xl bg-[#FFD43B] px-4 py-2 text-xs font-black text-[#170B2B] disabled:opacity-45 active:scale-95"
                    >
                      Reply
                    </button>
                  </form>
                  <button
                    type="button"
                    onClick={() => handleAnswer("", true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#19E58B]/40 bg-[#19E58B]/15 px-3 py-1.5 text-xs font-extrabold text-[#19E58B] active:scale-95"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>Answered on Voice Chat</span>
                  </button>
                </>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4 text-center">
                  <p className="text-xs font-extrabold text-[#67E8F9]">
                    {state.pendingTargetId
                      ? `Waiting for ${playerMap.get(state.pendingTargetId)?.name ?? "player"} to answer ${playerMap.get(state.currentQuestionerId)?.name ?? "questioner"}...`
                      : `Waiting for ${playerMap.get(state.currentQuestionerId)?.name ?? "player"} to ask a question...`}
                  </p>
                </div>
              )}

              {/* Q&A Transcript */}
              <div className="border-t border-white/10 pt-2.5">
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#67E8F9]">
                  Interrogation Log ({state.qaHistory.length})
                </p>
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {state.qaHistory.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#94A3B8]">
                      First question starting now...
                    </p>
                  ) : (
                    [...state.qaHistory].reverse().map((qa) => (
                      <div
                        key={qa.id}
                        className="rounded-xl bg-black/30 px-3 py-2 text-xs"
                      >
                        <p className="font-bold text-[#67E8F9]">
                          {playerMap.get(qa.questionerId)?.name ?? qa.questionerId} →{" "}
                          {playerMap.get(qa.targetId)?.name ?? qa.targetId}:{" "}
                          <span className="text-white">{qa.question}</span>
                        </p>
                        {qa.answer && (
                          <p className="mt-0.5 font-semibold text-[#FFD43B]">
                            ↳ {qa.answer}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Locations Reference Grid (clickable for Spy to Reveal & Guess!) */}
            <div className="rounded-3xl border border-[#22D3EE]/30 bg-[#0A132E]/90 p-4 shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#67E8F9]">
                  <Compass className="h-3.5 w-3.5" />
                  <span>Location Grid ({packLocations.length})</span>
                </p>
                {isSpy && (
                  <span className="rounded-full bg-[#22D3EE]/20 px-2 py-0.5 text-[10px] font-bold text-[#22D3EE]">
                    Tap to Guess
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {packLocations.map((loc) => {
                  const isMine = state.secretLocationId === loc.id;
                  const isPicked = selectedGuessLocId === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      disabled={!isSpy}
                      onClick={() => isSpy && setSelectedGuessLocId(loc.id)}
                      className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition ${
                        isPicked
                          ? "border-[#FFD43B] bg-[#22D3EE]/30 text-white ring-2 ring-[#FFD43B]/60"
                          : isMine
                            ? "border-[#34D399] bg-[#10B981]/25 text-[#6EE7B7]"
                            : "border-white/10 bg-white/5 text-[#CBD5E1]"
                      }`}
                    >
                      <span>{loc.emoji}</span>
                      <span className="truncate">{loc.name}</span>
                    </button>
                  );
                })}
              </div>

              {isSpy && !state.eliminatedSpyIds.includes(viewerId) && (
                <button
                  type="button"
                  disabled={!selectedGuessLocId}
                  onClick={handleSpyGuess}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#06B6D4] to-[#6366F1] py-2.5 text-xs font-black text-white shadow-lg disabled:opacity-45 active:scale-95"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Reveal Spy &amp; Guess Location</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* PHASE 3: ACCUSATION VOTE */}
        {state.phase === "accusation_vote" && (
          <div className="mx-auto w-full max-w-md rounded-3xl border border-[#FF304D]/60 bg-[#1B123A]/95 p-5 text-center shadow-2xl">
            <ShieldAlert className="mx-auto h-10 w-10 text-[#FFD43B]" />
            <h3 className="mt-2 font-display text-xl font-black text-white">
              Accusation Called!
            </h3>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              <span className="font-bold text-[#67E8F9]">
                {playerMap.get(state.accuserId ?? "")?.name ?? "Someone"}
              </span>{" "}
              accused{" "}
              <span className="font-black text-[#FFD43B]">
                {playerMap.get(state.accusedId ?? "")?.name ?? "Suspect"}
              </span>{" "}
              of being the Spy!
            </p>
            <p className="mt-1 text-[11px] font-bold text-[#94A3B8]">
              Votes cast: {state.accusationVotedIds.length}/
              {Math.max(1, state.playerOrder.length - 1)}
            </p>

            {viewerId === state.accusedId ? (
              <div className="mt-4 rounded-2xl bg-black/30 p-4 text-xs font-bold text-[#FFD43B]">
                You are on trial — defend yourself while the others vote!
              </div>
            ) : state.myAccusationVote !== null ? (
              <div className="mt-4 rounded-2xl bg-black/30 p-4 text-xs font-bold text-[#67E8F9]">
                You voted {state.myAccusationVote ? "GUILTY" : "NOT GUILTY"}. Waiting for others...
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "vote_accusation", guilty: true })}
                  className="rounded-2xl bg-[#FF304D] py-3 text-sm font-black text-white shadow active:scale-95"
                >
                  Guilty (Spy!)
                </button>
                <button
                  type="button"
                  onClick={() => sendGameAction({ type: "vote_accusation", guilty: false })}
                  className="rounded-2xl bg-white/15 py-3 text-sm font-black text-white active:scale-95"
                >
                  Not Guilty
                </button>
              </div>
            )}
          </div>
        )}

        {/* PHASE 4: SPY FINAL GUESS */}
        {state.phase === "spy_final_guess" && (
          <div className="mx-auto w-full max-w-lg rounded-3xl border border-[#22D3EE]/60 bg-[#0F1B3D]/95 p-5 text-center shadow-2xl">
            <h3 className="font-display text-xl font-black text-[#FFD43B]">
              Spy Uncovered — Final Guess!
            </h3>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              {playerMap.get(state.caughtSpyId ?? "")?.name ?? "The Spy"} has one last shot to identify the secret location!
            </p>

            {state.caughtSpyId === viewerId ? (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {packLocations.map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setSelectedGuessLocId(loc.id)}
                      className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold ${
                        selectedGuessLocId === loc.id
                          ? "border-[#FFD43B] bg-[#22D3EE]/35 text-white"
                          : "border-white/15 bg-black/30 text-[#CBD5E1]"
                      }`}
                    >
                      <span>{loc.emoji}</span>
                      <span className="truncate">{loc.name}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!selectedGuessLocId}
                  onClick={handleSpyGuess}
                  className="gm-create-btn w-full rounded-2xl py-3 text-sm font-extrabold disabled:opacity-45"
                >
                  Lock Final Location Guess →
                </button>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl bg-black/30 p-4 text-xs font-bold text-[#67E8F9]">
                Waiting for the Spy to pick a location...
              </div>
            )}
          </div>
        )}

        {/* FINISHED SUMMARY */}
        {state.phase === "finished" && (
          <div className="rounded-3xl border border-[#22D3EE]/45 bg-[#0F1B3D]/95 p-4 text-center shadow-xl">
            <h3 className="font-display text-xl font-black text-[#67E8F9]">
              {state.winningTeam === "agents" ? "Agents Win!" : "The Spy Wins!"}
            </h3>
            <p className="mt-1 text-xs text-[#CBD5E1]">{state.endReason}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
              <span className="rounded-full bg-[#34D399]/20 px-3 py-1 font-extrabold text-[#6EE7B7]">
                Location: {secretLocationDef?.emoji} {state.secretLocationName}
              </span>
              <span className="rounded-full bg-[#22D3EE]/20 px-3 py-1 font-extrabold text-[#67E8F9]">
                Spy(s):{" "}
                {state.knownSpyIds
                  .map((id) => playerMap.get(id)?.name ?? id)
                  .join(", ")}
              </span>
            </div>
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
        title={state.winningTeam === "agents" ? "Agents Win!" : "The Spy Wins!"}
        subtitle={state.endReason ?? "Case closed!"}
        extraContent={(() => {
          const badges = computeDeductionBadges({ game: "spyfall", state });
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
                    <span className="shrink-0 font-extrabold text-[#67E8F9]">
                      {state.knownSpyIds.includes(id) ? "🕵️ Spy" : "🧭 Agent"} ·{" "}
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
