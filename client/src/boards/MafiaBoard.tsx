import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  FileText,
  Ghost,
  MessageSquare,
  Moon,
  Send,
  Shield,
  Sun,
  Vote
} from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { computeDeductionBadges } from "@shared/games/deductionHighlights";
import { isMafiaRole, MAFIA_ROLE_META } from "@shared/games/mafia/engine";
import type { MafiaPublicState } from "@shared/games/mafia/types";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { DeductionReactionBar } from "../components/gameplay/shared/DeductionReactionBar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { PhaseCountdown } from "../components/gameplay/shared/PhaseCountdown";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { playSound, triggerHaptic } from "../utils/sound";

interface MafiaBoardProps {
  state: MafiaPublicState;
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

export function MafiaBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "sunset-rose",
  turnDeadline,
  unreadChat = false,
  onOpenChat,
  sendGameAction,
  send
}: MafiaBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const [hideSecret, setHideSecret] = useState(false);
  const [mafiaChatText, setMafiaChatText] = useState("");
  const [townChatText, setTownChatText] = useState("");
  const [spectatorChatText, setSpectatorChatText] = useState("");
  const [selectedVote, setSelectedVote] = useState("");
  const prevPhaseRef = useRef(state.phase);

  useEffect(() => {
    if (prevPhaseRef.current === state.phase) return;
    prevPhaseRef.current = state.phase;
    if (state.phase === "night") playSound("night");
    else if (state.phase === "morning") playSound("dawn");
    else if (state.phase === "voting") playSound("gavel");
    else if (state.phase === "finished") playSound("win");
  }, [state.phase]);

  useEffect(() => {
    setSelectedVote("");
  }, [state.phase, state.roundNumber]);

  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    for (const p of players) map.set(p.id, p);
    return map;
  }, [players]);

  const meHost = Boolean(playerMap.get(viewerId)?.isHost);
  const isAlive = state.aliveIds.includes(viewerId);
  const isSpectator = state.myRole === "spectator";
  const roleMeta =
    state.myRole === "spectator"
      ? { title: "Spectator", emoji: "👁️", team: "citizens" as const, summary: "Watching the investigation." }
      : MAFIA_ROLE_META[state.myRole];
  const isMafia = state.myRole !== "spectator" && isMafiaRole(state.myRole);
  const isNight = state.phase === "night";

  const roleArt = isMafia
    ? "/assets/deduction/role-mafia.svg"
    : "/assets/deduction/role-detective.svg";

  const syndicatePartners = state.knownMafiaIds
    .filter((id) => id !== viewerId)
    .map((id) => playerMap.get(id)?.name ?? id);

  const topWinnerId = state.winnerIds[0];
  const topWinner = topWinnerId ? playerMap.get(topWinnerId) : undefined;

  const sendAction = (action: Record<string, unknown>, sound: "tile" | "chip" | "turn" = "tile") => {
    triggerHaptic(16);
    playSound(sound);
    sendGameAction(action);
  };

  return (
    <div
      className={`relative flex flex-1 flex-col overflow-hidden ${
        isNight
          ? "bg-gradient-to-b from-[#07040B] via-[#1C0712] to-[#0A050D]"
          : "bg-gradient-to-b from-[#130816] via-[#260C1C] to-[#0D060F]"
      }`}
    >
      <ArenaBackground theme={boardTheme} />

      {/* Header Strip */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-3 pt-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF304D]/60 bg-[#2C0916]/90 px-3 py-1 text-xs font-black tracking-wide text-[#FDA4AF] shadow">
            <span>🕶️</span>
            <span>MAFIA</span>
          </span>
          <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[11px] font-extrabold text-white">
            Round {state.roundNumber} ·{" "}
            {state.phase === "role_reveal"
              ? "Dossier"
              : state.phase === "night"
                ? "Night Operations"
                : state.phase === "morning"
                  ? "Morning Dispatch"
                  : state.phase === "discussion"
                    ? "City Debate"
                    : state.phase === "voting"
                      ? "Indictment Vote"
                      : "Case Closed"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {state.phase !== "finished" && (
            <PhaseCountdown
              deadline={turnDeadline}
              normalClassName="border-[#FF4D6D]/45 bg-[#1F0B14]/90 text-[#FFD43B]"
            />
          )}
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="relative inline-flex items-center gap-1 rounded-full border border-[#FF4D6D]/35 bg-[#240B16]/85 px-2.5 py-1 text-xs font-bold text-white active:scale-95"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#FDA4AF]" />
              <span className="hidden sm:inline">Room Chat</span>
              {unreadChat && <span className="h-2 w-2 rounded-full bg-[#FF304D]" />}
            </button>
          )}
        </div>
      </div>

      {/* Citizens & Syndicate Roster */}
      <div className="relative z-10 mx-auto mt-2.5 w-full max-w-4xl px-3">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {state.playerOrder.map((pid) => {
            const p = playerMap.get(pid);
            const alive = state.aliveIds.includes(pid);
            const knownBad = state.knownMafiaIds.includes(pid);
            const revealed = state.publiclyRevealedRoles[pid];
            const voted = state.phase === "voting" && state.votedPlayerIds.includes(pid);

            return (
              <div
                key={pid}
                className={`flex min-w-[76px] shrink-0 flex-col items-center rounded-2xl border px-2 py-1.5 text-center transition ${
                  !alive
                    ? "border-white/10 bg-black/45 opacity-50 grayscale"
                    : knownBad
                      ? "border-[#FF304D]/75 bg-[#36091A]/90"
                      : "border-white/15 bg-[#190A14]/85"
                }`}
              >
                <div className="relative">
                  <img
                    src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    alt={p?.name ?? pid}
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-[#FF4D6D]/40"
                  />
                  {voted && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#19E58B] text-[#05291C]">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="mt-1 max-w-[68px] truncate text-[11px] font-extrabold text-white">
                  {pid === viewerId ? "You" : (p?.name ?? pid)}
                </span>
                <span className="mt-0.5 text-[9.5px] font-bold text-[#FDA4AF]">
                  {!alive
                    ? revealed
                      ? MAFIA_ROLE_META[revealed].emoji + " Out"
                      : "Out"
                    : knownBad
                      ? "🕶️ Mafia"
                      : p?.isBot
                        ? "AI"
                        : "Alive"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
        {/* ROLE REVEAL */}
        {state.phase === "role_reveal" && (
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center">
            <div
              className={`w-full rounded-3xl border p-5 text-center shadow-2xl ${
                isMafia
                  ? "border-[#FF304D]/70 bg-gradient-to-b from-[#330816]/95 to-[#10050B]/95"
                  : "border-[#38BDF8]/55 bg-gradient-to-b from-[#131C38]/95 to-[#0A0B18]/95"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-widest text-[#FDA4AF]">
                  Confidential Case File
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
                <div className="my-8 rounded-2xl border border-dashed border-white/25 bg-black/40 px-4 py-10">
                  <p className="text-sm font-extrabold text-[#FDA4AF]">Dossier hidden 👀</p>
                </div>
              ) : (
                <>
                  <img
                    src={roleArt}
                    alt={roleMeta.title}
                    className={`mx-auto h-28 w-28 rounded-3xl object-cover shadow-xl ring-4 ${
                      isMafia ? "ring-[#FF304D]" : "ring-[#38BDF8]"
                    }`}
                  />
                  <h2 className="mt-3 font-display text-2xl font-black text-white">
                    {roleMeta.emoji} {roleMeta.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-[#E2E8F0]">{roleMeta.summary}</p>
                  {syndicatePartners.length > 0 && (
                    <p className="mt-2 rounded-xl bg-[#FF304D]/25 px-3 py-1 text-xs font-extrabold text-[#FDA4AF]">
                      Syndicate Crew: {syndicatePartners.join(", ")}
                    </p>
                  )}
                </>
              )}

              {!isSpectator && (
                <button
                  type="button"
                  disabled={state.roleConfirmedIds.includes(viewerId)}
                  onClick={() => sendAction({ type: "confirm_role" })}
                  className="gm-create-btn mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold disabled:opacity-55"
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {state.roleConfirmedIds.includes(viewerId)
                      ? `Waiting for City (${state.roleConfirmedIds.length}/${state.aliveIds.length})`
                      : "Accept Dossier"}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* COMPACT DOSSIER BAR */}
        {state.phase !== "role_reveal" && state.phase !== "finished" && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#FF4D6D]/30 bg-[#1B0914]/90 px-3.5 py-2 shadow">
            <div className="flex items-center gap-2.5">
              <img
                src={roleArt}
                alt={roleMeta.title}
                className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/25"
              />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FDA4AF]">
                  {isAlive ? "Assigned Identity" : "Eliminated (Spectating)"}
                </p>
                <p className="font-display text-sm font-black text-white">
                  {hideSecret ? "••••••••" : `${roleMeta.emoji} ${roleMeta.title}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHideSecret((v) => !v)}
              className="rounded-xl bg-white/10 p-2 text-[#FDA4AF]"
            >
              {hideSecret ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        )}

        {/* PRIVATE DETECTIVE / DON FILES */}
        {state.myPrivateFiles.length > 0 && state.phase !== "finished" && (
          <div className="rounded-2xl border border-[#38BDF8]/45 bg-[#101832]/90 px-3.5 py-2.5 text-xs">
            <p className="font-black uppercase tracking-wider text-[#38BDF8]">
              <FileText className="mr-1 inline h-3.5 w-3.5" />
              Confidential Investigation Results
            </p>
            <ul className="mt-1 space-y-0.5 font-semibold text-white">
              {state.myPrivateFiles.map((f, i) => (
                <li key={i}>• {f}</li>
              ))}
            </ul>
          </div>
        )}

        {/* NIGHT PHASE */}
        {state.phase === "night" && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-3xl border border-[#FF304D]/45 bg-[#1B0712]/95 p-4 shadow-xl">
              <h3 className="flex items-center gap-1.5 font-display text-base font-black text-[#FDA4AF]">
                <Moon className="h-4 w-4 text-[#FF304D]" />
                <span>Night Operations</span>
              </h3>

              {!isAlive || isSpectator ? (
                <p className="mt-2 text-xs text-[#CBD5E1]">
                  The city sleeps while the syndicate makes its move...
                </p>
              ) : state.hasActedTonight ? (
                <p className="mt-2 rounded-2xl bg-black/40 p-3 text-xs font-bold text-[#19E58B]">
                  Order confirmed! Waiting for dawn...
                </p>
              ) : isMafia ? (
                <div className="mt-3 space-y-2.5">
                  <p className="text-xs text-[#FDA4AF]">Select a target to eliminate tonight:</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {state.aliveIds
                      .filter((id) => !state.knownMafiaIds.includes(id))
                      .map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => sendAction({ type: "night_mafia_hit", targetId: pid }, "chip")}
                          className="rounded-xl border border-[#FF304D]/50 bg-[#36091A] px-3 py-2 text-xs font-bold text-white hover:border-[#FFD43B]"
                        >
                          🔫 {playerMap.get(pid)?.name ?? pid}
                        </button>
                      ))}
                  </div>
                  {state.myRole === "don" && (
                    <div className="border-t border-white/10 pt-2">
                      <p className="mb-1 text-[11px] font-bold text-[#FFD43B]">
                        Don Intel Check (Find the Detective):
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {state.aliveIds
                          .filter((id) => !state.knownMafiaIds.includes(id))
                          .map((pid) => (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => sendAction({ type: "night_don_check", targetId: pid })}
                              className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-[#E2E8F0]"
                            >
                              Check {playerMap.get(pid)?.name ?? pid}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : state.myRole === "detective" ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-[#7DD3FC]">Investigate a suspect&apos;s affiliation:</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {state.aliveIds
                      .filter((id) => id !== viewerId)
                      .map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => sendAction({ type: "night_detective_check", targetId: pid })}
                          className="rounded-xl border border-[#38BDF8]/50 bg-[#10203E] px-3 py-2 text-xs font-bold text-white"
                        >
                          🔎 {playerMap.get(pid)?.name ?? pid}
                        </button>
                      ))}
                  </div>
                </div>
              ) : state.myRole === "doctor" || state.myRole === "bodyguard" ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-[#6EE7B7]">Choose one player to protect tonight:</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {state.aliveIds
                      .filter((id) => !(state.myRole === "doctor" && id === state.lastDoctorTargetId))
                      .map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          onClick={() =>
                            sendAction({
                              type:
                                state.myRole === "doctor"
                                  ? "night_doctor_save"
                                  : "night_bodyguard_cover",
                              targetId: pid
                            })
                          }
                          className="rounded-xl border border-[#19E58B]/50 bg-[#0B2E26] px-3 py-2 text-xs font-bold text-white"
                        >
                          <Shield className="mr-1 inline h-3 w-3" />
                          {pid === viewerId ? "Yourself" : (playerMap.get(pid)?.name ?? pid)}
                        </button>
                      ))}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#CBD5E1]">
                  Stay indoors while the Detective, Doctor, and Mafia act in secret.
                </p>
              )}
            </div>

            {isMafia ? (
              <div className="flex flex-col rounded-3xl border border-[#FF304D]/50 bg-[#220713]/95 p-4">
                <p className="mb-2 text-xs font-black uppercase tracking-wider text-[#FF4D6D]">
                  🕶️ Secret Mafia Team Chat
                </p>
                <div className="max-h-40 flex-1 space-y-1 overflow-y-auto rounded-2xl bg-black/35 p-2.5 text-xs">
                  {state.mafiaChat.length === 0 ? (
                    <p className="text-[#FDA4AF]/70">Plan your alibi &amp; target privately...</p>
                  ) : (
                    state.mafiaChat.map((m) => (
                      <div key={m.id}>
                        <span className="font-bold text-[#FF4D6D]">
                          {playerMap.get(m.playerId)?.name ?? m.playerId}:{" "}
                        </span>
                        <span className="text-white">{m.text}</span>
                      </div>
                    ))
                  )}
                </div>
                {isAlive && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!mafiaChatText.trim()) return;
                      sendAction({ type: "send_mafia_chat", text: mafiaChatText.trim() });
                      setMafiaChatText("");
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      value={mafiaChatText}
                      maxLength={140}
                      onChange={(e) => setMafiaChatText(e.target.value)}
                      placeholder="Syndicate message..."
                      className="flex-1 rounded-xl border border-[#FF304D]/40 bg-black/45 px-3 py-2 text-xs text-white outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#FF304D] px-3 py-2 text-xs font-black text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="rounded-3xl border border-white/15 bg-[#120914]/90 p-4">
                <p className="mb-2 text-xs font-black uppercase tracking-wider text-[#FDA4AF]">
                  Elimination History
                </p>
                <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
                  {state.history.length === 0 ? (
                    <p className="text-[#CBD5E1]/70">No headlines yet...</p>
                  ) : (
                    [...state.history].reverse().map((h) => (
                      <div key={h.id} className="rounded-xl bg-black/35 px-3 py-2 text-white">
                        {h.headline}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MORNING DISPATCH */}
        {state.phase === "morning" && (
          <div className="mx-auto w-full max-w-md rounded-3xl border border-[#FFD43B]/45 bg-[#1D0B18]/95 p-5 text-center shadow-2xl">
            <Sun className="mx-auto h-10 w-10 text-[#FFD43B]" />
            <h3 className="mt-2 font-display text-xl font-black text-white">
              Morning Dispatch
            </h3>
            <p className="mt-2 text-sm font-bold text-[#FDA4AF]">
              {state.history[state.history.length - 1]?.headline ?? "A tense morning in the city."}
            </p>
            <button
              type="button"
              onClick={() => sendAction({ type: "start_discussion" })}
              className="gm-create-btn mt-4 w-full rounded-2xl py-2.5 text-sm font-extrabold"
            >
              Open City Debate →
            </button>
          </div>
        )}

        {(state.phase === "discussion" || state.phase === "voting") && (
          <DeductionReactionBar
            game="mafia"
            candidates={state.aliveIds
              .filter((id) => id !== viewerId)
              .map((id) => ({ id, name: playerMap.get(id)?.name ?? id }))}
            canSendChat={isAlive}
            send={send}
            onSendChat={
              state.phase === "discussion" && isAlive
                ? (text) => sendAction({ type: "send_town_chat", text }, "tile")
                : undefined
            }
          />
        )}

        {/* DISCUSSION */}
        {state.phase === "discussion" && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-3xl border border-white/15 bg-[#1A0914]/90 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  Case History
                </h3>
                {isAlive && (
                  <button
                    type="button"
                    disabled={state.readyToVoteIds.includes(viewerId)}
                    onClick={() => sendAction({ type: "ready_to_vote" })}
                    className="rounded-xl bg-[#FFD43B] px-3 py-1.5 text-xs font-black text-[#170B2B] disabled:opacity-50"
                  >
                    {state.readyToVoteIds.includes(viewerId)
                      ? `Ready (${state.readyToVoteIds.length})`
                      : "Ready to Vote →"}
                  </button>
                )}
              </div>
              <div className="max-h-52 space-y-1.5 overflow-y-auto text-xs">
                {[...state.history].reverse().map((h) => (
                  <div key={h.id} className="rounded-xl bg-black/35 px-3 py-2 text-[#E2E8F0]">
                    {h.headline}
                  </div>
                ))}
              </div>
              {meHost && (
                <button
                  type="button"
                  onClick={() => sendAction({ type: "force_start_vote" })}
                  className="mt-3 w-full rounded-xl border border-[#FFD43B]/45 bg-[#2A0E22] py-2 text-xs font-extrabold text-[#FFD43B]"
                >
                  Host: Call Vote Now
                </button>
              )}
            </div>

            <div className="flex flex-col rounded-3xl border border-white/15 bg-[#120810]/90 p-4">
              <h3 className="mb-2 font-display text-base font-bold text-white">
                Town Debate
              </h3>
              <div className="max-h-48 flex-1 space-y-1.5 overflow-y-auto rounded-2xl bg-black/30 p-2.5 text-xs">
                {state.townChat.length === 0 ? (
                  <p className="py-6 text-center text-[#CBD5E1]/65">
                    Press suspects, share leads, or talk on Voice Chat!
                  </p>
                ) : (
                  state.townChat.map((m) => (
                    <div key={m.id}>
                      <span className="font-extrabold text-[#FFD43B]">
                        {playerMap.get(m.playerId)?.name ?? m.playerId}:{" "}
                      </span>
                      <span className="text-white">{m.text}</span>
                    </div>
                  ))
                )}
              </div>
              {isAlive && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!townChatText.trim()) return;
                    sendAction({ type: "send_town_chat", text: townChatText.trim() });
                    setTownChatText("");
                  }}
                  className="mt-2.5 flex gap-2"
                >
                  <input
                    value={townChatText}
                    maxLength={140}
                    onChange={(e) => setTownChatText(e.target.value)}
                    placeholder="Make your case..."
                    className="flex-1 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#FF304D] px-3 py-2 text-xs font-black text-white"
                  >
                    Send
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* VOTING */}
        {state.phase === "voting" && (
          <div className="rounded-3xl border border-[#FF304D]/55 bg-[#1D0915]/95 p-4 shadow-2xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-black text-white">
                  Vote to Eliminate Suspect
                </h3>
                <p className="text-xs text-[#FDA4AF]">
                  {state.config.votingMode === "anonymous" ? "Anonymous" : "Public"} ballots ·{" "}
                  {state.votedPlayerIds.length}/{state.aliveIds.length} cast
                </p>
              </div>
              {isAlive && !state.myVote && (
                <button
                  type="button"
                  onClick={() => setSelectedVote("skip")}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold ${
                    selectedVote === "skip"
                      ? "border-[#FFD43B] bg-[#FFD43B] text-[#170B2B]"
                      : "border-white/20 bg-white/5 text-[#E2E8F0]"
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
                const voteCount = state.revealedVotes
                  ? Object.values(state.revealedVotes).filter((v) => v === pid).length
                  : 0;

                return (
                  <button
                    key={pid}
                    type="button"
                    disabled={!isAlive || Boolean(state.myVote) || isSelf}
                    onClick={() => setSelectedVote(pid)}
                    className={`flex flex-col items-center rounded-2xl border p-3 text-center transition ${
                      chosen
                        ? "border-[#FFD43B] bg-[#881337]/65 ring-2 ring-[#FFD43B]/60"
                        : isSelf
                          ? "border-white/10 bg-black/25 opacity-55"
                          : "border-white/15 bg-black/35 hover:border-[#FF4D6D]"
                    }`}
                  >
                    <img
                      src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                      alt={p?.name ?? pid}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    <span className="mt-1.5 truncate text-xs font-extrabold text-white">
                      {isSelf ? "You" : (p?.name ?? pid)}
                    </span>
                    {voteCount > 0 && (
                      <span className="mt-1 rounded-full bg-[#FF304D]/35 px-2 py-0.5 text-[10px] font-bold text-[#FFD43B]">
                        {voteCount} vote{voteCount > 1 ? "s" : ""}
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
                onClick={() => sendAction({ type: "cast_vote", targetId: selectedVote }, "chip")}
                className="gm-create-btn mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-extrabold disabled:opacity-45"
              >
                <Vote className="h-4 w-4" />
                <span>Confirm Elimination Vote</span>
              </button>
            )}
          </div>
        )}

        {/* PRIVATE SPECTATOR / ELIMINATED LOUNGE */}
        {(!isAlive || isSpectator) && state.phase !== "role_reveal" && state.phase !== "finished" && (
          <div className="rounded-3xl border border-[#FDA4AF]/30 bg-[#140912]/90 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#FDA4AF]">
              <Ghost className="h-3.5 w-3.5" />
              <span>Eliminated &amp; Spectator Lounge (Hidden from living players)</span>
            </p>
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-2xl bg-black/35 p-2.5 text-xs">
              {state.spectatorChat.length === 0 ? (
                <p className="text-[#CBD5E1]/65">
                  Discuss theories privately with eliminated players &amp; spectators...
                </p>
              ) : (
                state.spectatorChat.map((m) => (
                  <div key={m.id}>
                    <span className="font-bold text-[#FDA4AF]">
                      {playerMap.get(m.playerId)?.name ?? m.playerId}:{" "}
                    </span>
                    <span className="text-white">{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!spectatorChatText.trim()) return;
                sendAction({ type: "send_spectator_chat", text: spectatorChatText.trim() });
                setSpectatorChatText("");
              }}
              className="mt-2 flex gap-2"
            >
              <input
                value={spectatorChatText}
                maxLength={140}
                onChange={(e) => setSpectatorChatText(e.target.value)}
                placeholder="Whisper in spectator lounge..."
                className="flex-1 rounded-xl border border-[#FF4D6D]/35 bg-black/45 px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#9F1239] px-3 py-2 text-xs font-black text-white"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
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
        title={
          state.winningTeam === "citizens"
            ? "Citizens Win!"
            : state.winningTeam === "jester"
              ? "Jester Wins!"
              : "Mafia Wins!"
        }
        subtitle={state.endReason ?? "Case closed."}
        extraContent={(() => {
          const badges = computeDeductionBadges({ game: "mafia", state });
          return (
            <div className="max-h-44 space-y-1 overflow-y-auto text-left text-xs">
              {state.playerOrder.map((id) => {
                const r = state.revealedFinalRoles?.[id] ?? "citizen";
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
                    <span className="shrink-0 font-extrabold text-[#FDA4AF]">
                      {MAFIA_ROLE_META[r].emoji} {MAFIA_ROLE_META[r].title}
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
