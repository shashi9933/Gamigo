import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  Ghost,
  Heart,
  MessageSquare,
  Moon,
  Send,
  Shield,
  Sparkles,
  Sun,
  Vote
} from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { computeDeductionBadges } from "@shared/games/deductionHighlights";
import {
  isWolfRole,
  WEREWOLF_ROLE_META
} from "@shared/games/werewolf/engine";
import type { WerewolfPublicState } from "@shared/games/werewolf/types";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import { DeductionReactionBar } from "../components/gameplay/shared/DeductionReactionBar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { PhaseCountdown } from "../components/gameplay/shared/PhaseCountdown";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { playSound, triggerHaptic } from "../utils/sound";

interface WerewolfBoardProps {
  state: WerewolfPublicState;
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

export function WerewolfBoard({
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
}: WerewolfBoardProps) {
  const boardTheme = getBoardTheme(boardThemeId);
  const [hideSecret, setHideSecret] = useState(false);
  const [wolfChatText, setWolfChatText] = useState("");
  const [dayChatText, setDayChatText] = useState("");
  const [ghostChatText, setGhostChatText] = useState("");
  const [selectedVote, setSelectedVote] = useState("");
  const [cupidPicks, setCupidPicks] = useState<string[]>([]);
  const [witchSwapCenter, setWitchSwapCenter] = useState<0 | 1 | 2>(0);
  const prevPhaseRef = useRef(state.phase);

  useEffect(() => {
    if (prevPhaseRef.current === state.phase) return;
    prevPhaseRef.current = state.phase;
    if (state.phase === "night") playSound("howl");
    else if (state.phase === "morning") playSound("dawn");
    else if (state.phase === "day_voting") playSound("gavel");
    else if (state.phase === "finished") playSound("win");
  }, [state.phase]);

  useEffect(() => {
    setSelectedVote("");
    setCupidPicks([]);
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
      ? { title: "Spectator", emoji: "👁️", team: "villagers" as const, summary: "Watch the village unfold." }
      : WEREWOLF_ROLE_META[state.myRole];
  const isWolf = state.myRole !== "spectator" && isWolfRole(state.myRole);
  const isNight = state.phase === "night";

  const roleArt = isWolf
    ? "/assets/deduction/role-werewolf.svg"
    : state.myRole === "seer" || state.myRole === "witch"
      ? "/assets/deduction/role-seer.svg"
      : "/assets/deduction/role-crew.jpg";

  const packMates = state.knownWolfIds
    .filter((id) => id !== viewerId)
    .map((id) => playerMap.get(id)?.name ?? id);

  const loverPartnerId = state.lovers?.find((id) => id !== viewerId);
  const topWinnerId = state.winnerIds[0];
  const topWinner = topWinnerId ? playerMap.get(topWinnerId) : undefined;

  const sendAction = (action: Record<string, unknown>, sound: "tile" | "chip" | "turn" = "tile") => {
    triggerHaptic(16);
    playSound(sound);
    sendGameAction(action);
  };

  return (
    <div
      className={`relative flex flex-1 flex-col overflow-hidden transition-colors duration-500 ${
        isNight
          ? "bg-gradient-to-b from-[#06081C] via-[#13133A] to-[#26091E]"
          : "bg-gradient-to-b from-[#131747] via-[#241A5E] to-[#110C2B]"
      }`}
    >
      <ArenaBackground theme={boardTheme} />

      {/* Header Status Strip */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-3 pt-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black tracking-wide shadow ${
              isNight
                ? "border-[#FF304D]/60 bg-[#3B0A22]/90 text-[#FDA4AF]"
                : "border-[#818CF8]/50 bg-[#1E1B4B]/90 text-[#E0E7FF]"
            }`}
          >
            {isNight ? <Moon className="h-3.5 w-3.5 text-[#FF4D6D]" /> : <Sun className="h-3.5 w-3.5 text-[#FFD43B]" />}
            <span>WEREWOLF</span>
          </span>
          <span className="rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[11px] font-extrabold text-white">
            {state.config.variant === "one_night" ? "One Night" : `Cycle ${state.roundNumber}`} ·{" "}
            {state.phase === "role_reveal"
              ? "Role Card"
              : state.phase === "night"
                ? "Night Falls"
                : state.phase === "morning"
                  ? "Morning News"
                  : state.phase === "day_discussion"
                    ? "Day Discussion"
                    : state.phase === "day_voting"
                      ? "Village Vote"
                      : "Outcome"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {state.phase !== "finished" && (
            <PhaseCountdown
              deadline={turnDeadline}
              normalClassName="border-[#818CF8]/45 bg-[#1B1D4E]/90 text-[#FFD43B]"
            />
          )}
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="relative inline-flex items-center gap-1 rounded-full border border-[#818CF8]/35 bg-[#1E1B4B]/85 px-2.5 py-1 text-xs font-bold text-white active:scale-95"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#A5B4FC]" />
              <span className="hidden sm:inline">Room Chat</span>
              {unreadChat && <span className="h-2 w-2 rounded-full bg-[#FF304D]" />}
            </button>
          )}
        </div>
      </div>

      {/* Village Roster */}
      <div className="relative z-10 mx-auto mt-2.5 w-full max-w-4xl px-3">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {state.playerOrder.map((pid) => {
            const p = playerMap.get(pid);
            const alive = state.aliveIds.includes(pid);
            const knownWolf = state.knownWolfIds.includes(pid);
            const revealed = state.publiclyRevealedRoles[pid];
            const voted = state.phase === "day_voting" && state.votedPlayerIds.includes(pid);

            return (
              <div
                key={pid}
                className={`flex min-w-[76px] shrink-0 flex-col items-center rounded-2xl border px-2 py-1.5 text-center transition ${
                  !alive
                    ? "border-white/10 bg-black/40 opacity-50 grayscale"
                    : knownWolf
                      ? "border-[#FF304D]/70 bg-[#3B0D24]/90"
                      : "border-[#818CF8]/30 bg-[#1B1A48]/85"
                }`}
              >
                <div className="relative">
                  <img
                    src={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    alt={p?.name ?? pid}
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-[#818CF8]/50"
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
                <span className="mt-0.5 text-[9.5px] font-bold text-[#C7D2FE]">
                  {!alive
                    ? revealed
                      ? WEREWOLF_ROLE_META[revealed].emoji + " Out"
                      : "Out"
                    : knownWolf
                      ? "🐺 Wolf"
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
        {/* PHASE 1: ROLE REVEAL */}
        {state.phase === "role_reveal" && (
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center">
            <div
              className={`w-full rounded-3xl border p-5 text-center shadow-2xl ${
                isWolf
                  ? "border-[#FF304D]/65 bg-gradient-to-b from-[#3E0922]/95 to-[#120719]/95"
                  : "border-[#818CF8]/55 bg-gradient-to-b from-[#1E1B4B]/95 to-[#0D0B24]/95"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-widest text-[#C7D2FE]">
                  Moonlit Role Card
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
                  <p className="text-sm font-extrabold text-[#C7D2FE]">Role hidden 👀</p>
                </div>
              ) : (
                <>
                  <img
                    src={roleArt}
                    alt={roleMeta.title}
                    className={`mx-auto h-28 w-28 rounded-3xl object-cover shadow-xl ring-4 ${
                      isWolf ? "ring-[#FF304D]" : "ring-[#818CF8]"
                    }`}
                  />
                  <h2 className="mt-3 font-display text-2xl font-black text-white">
                    {roleMeta.emoji} {roleMeta.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-[#E0E7FF]">{roleMeta.summary}</p>
                  {packMates.length > 0 && (
                    <p className="mt-2 rounded-xl bg-[#FF304D]/20 px-3 py-1 text-xs font-extrabold text-[#FDA4AF]">
                      Wolf Pack: {packMates.join(", ")}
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
                      ? `Village Assembling (${state.roleConfirmedIds.length}/${state.aliveIds.length})`
                      : "Enter Nightfall"}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* COMPACT ROLE BAR */}
        {state.phase !== "role_reveal" && state.phase !== "finished" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#818CF8]/30 bg-[#17153E]/90 px-3.5 py-2 shadow">
            <div className="flex items-center gap-2.5">
              <img
                src={roleArt}
                alt={roleMeta.title}
                className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/25"
              />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#A5B4FC]">
                  {isAlive ? "Your Secret Role" : "Eliminated (Spectating)"}
                </p>
                <p className="font-display text-sm font-black text-white">
                  {hideSecret ? "••••••••" : `${roleMeta.emoji} ${roleMeta.title}`}
                  {!hideSecret && loverPartnerId && (
                    <span className="ml-2 text-xs text-[#F472B6]">
                      💘 Linked: {playerMap.get(loverPartnerId)?.name ?? loverPartnerId}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHideSecret((v) => !v)}
              className="rounded-xl bg-white/10 p-2 text-[#C7D2FE]"
            >
              {hideSecret ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        )}

        {/* PRIVATE INVESTIGATION / VISION NOTES */}
        {state.myPrivateNotes.length > 0 && state.phase !== "finished" && (
          <div className="rounded-2xl border border-[#FFD43B]/45 bg-[#241B4B]/90 px-3.5 py-2.5 text-xs">
            <p className="font-black uppercase tracking-wider text-[#FFD43B]">
              <Sparkles className="mr-1 inline h-3.5 w-3.5" />
              Private Visions &amp; Intel
            </p>
            <ul className="mt-1 space-y-0.5 font-semibold text-white">
              {state.myPrivateNotes.map((n, i) => (
                <li key={i}>• {n}</li>
              ))}
            </ul>
          </div>
        )}

        {/* NIGHT PHASE */}
        {state.phase === "night" && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-3xl border border-[#FF304D]/45 bg-[#1B0C29]/95 p-4 shadow-xl">
              <h3 className="font-display text-base font-black text-[#FDA4AF]">
                🌙 Night Action
              </h3>
              {!isAlive || isSpectator ? (
                <p className="mt-2 text-xs text-[#C7D2FE]">
                  The village sleeps while night creatures prowl...
                </p>
              ) : state.hasActedTonight ? (
                <p className="mt-2 rounded-2xl bg-black/35 p-3 text-xs font-bold text-[#19E58B]">
                  Night action locked in! Waiting for dawn...
                </p>
              ) : isWolf ? (
                state.config.variant === "one_night" ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs text-[#E0E7FF]">
                      One Night Wolf: Peek one center card or skip!
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {([0, 1, 2] as const).map((idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => sendAction({ type: "night_wolf_center", centerIndex: idx })}
                          className="rounded-xl border border-[#FF304D]/50 bg-[#3B0D24] py-2 text-xs font-bold text-white"
                        >
                          Center #{idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs text-[#FDA4AF]">Choose a villager to hunt tonight:</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {state.aliveIds
                        .filter((id) => !state.knownWolfIds.includes(id))
                        .map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => sendAction({ type: "night_wolf_kill", targetId: pid }, "chip")}
                            className="rounded-xl border border-[#FF304D]/45 bg-[#330A20] px-3 py-2 text-xs font-bold text-white hover:border-[#FFD43B]"
                          >
                            🐺 {playerMap.get(pid)?.name ?? pid}
                          </button>
                        ))}
                    </div>
                    {state.myRole === "alpha_wolf" && !state.alphaScanUsed && (
                      <div className="border-t border-white/10 pt-2">
                        <p className="mb-1 text-[11px] font-bold text-[#FFD43B]">
                          Alpha Wolf 1-Time Exact Role Scan:
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {state.aliveIds
                            .filter((id) => !state.knownWolfIds.includes(id))
                            .map((pid) => (
                              <button
                                key={pid}
                                type="button"
                                onClick={() => sendAction({ type: "night_alpha_scan", targetId: pid })}
                                className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-[#E0E7FF]"
                              >
                                Scan {playerMap.get(pid)?.name ?? pid}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              ) : state.myRole === "seer" ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-[#C7D2FE]">Investigate one player&apos;s true nature:</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {state.aliveIds
                      .filter((id) => id !== viewerId)
                      .map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => sendAction({ type: "night_seer_player", targetId: pid })}
                          className="rounded-xl border border-[#818CF8]/45 bg-[#1F1B52] px-3 py-2 text-xs font-bold text-white"
                        >
                          🔮 {playerMap.get(pid)?.name ?? pid}
                        </button>
                      ))}
                  </div>
                  {state.config.variant === "one_night" && (
                    <button
                      type="button"
                      onClick={() => sendAction({ type: "night_seer_center", indices: [0, 1] })}
                      className="w-full rounded-xl bg-[#312E81] py-2 text-xs font-bold text-[#E0E7FF]"
                    >
                      Or Inspect Center Cards #1 &amp; #2
                    </button>
                  )}
                </div>
              ) : state.myRole === "doctor" || state.myRole === "bodyguard" ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-[#6EE7B7]">Choose a player to protect tonight:</p>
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
                                  ? "night_doctor_protect"
                                  : "night_bodyguard_protect",
                              targetId: pid
                            })
                          }
                          className="rounded-xl border border-[#19E58B]/45 bg-[#0C352C] px-3 py-2 text-xs font-bold text-white"
                        >
                          <Shield className="mr-1 inline h-3 w-3" />
                          {pid === viewerId ? "Yourself" : (playerMap.get(pid)?.name ?? pid)}
                        </button>
                      ))}
                  </div>
                </div>
              ) : state.myRole === "witch" ? (
                state.config.variant === "one_night" ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs text-[#E0E7FF]">Pick center card &amp; swap with a player:</p>
                    <div className="flex gap-1.5">
                      {([0, 1, 2] as const).map((idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setWitchSwapCenter(idx)}
                          className={`flex-1 rounded-lg py-1 text-xs font-bold ${
                            witchSwapCenter === idx ? "bg-[#942EFF] text-white" : "bg-white/10"
                          }`}
                        >
                          Center #{idx + 1}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {state.playerOrder.map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          onClick={() =>
                            sendAction({
                              type: "night_witch_swap",
                              centerIndex: witchSwapCenter,
                              targetId: pid
                            })
                          }
                          className="rounded-xl border border-[#BD83FF]/40 bg-[#2C1450] py-2 text-xs font-bold text-white"
                        >
                          Swap {playerMap.get(pid)?.name ?? pid}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={state.witchHealUsed}
                        onClick={() => sendAction({ type: "night_witch_heal" })}
                        className="flex-1 rounded-xl bg-[#19E58B]/25 py-2 text-xs font-black text-[#6EE7B7] disabled:opacity-40"
                      >
                        🧪 Heal Potion {state.witchHealUsed ? "(Used)" : ""}
                      </button>
                      <button
                        type="button"
                        onClick={() => sendAction({ type: "skip_night" })}
                        className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white"
                      >
                        Skip
                      </button>
                    </div>
                    {!state.witchPoisonUsed && (
                      <div className="grid grid-cols-2 gap-1.5">
                        {state.aliveIds
                          .filter((id) => id !== viewerId)
                          .map((pid) => (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => sendAction({ type: "night_witch_poison", targetId: pid })}
                              className="rounded-xl border border-[#FF304D]/45 bg-[#330A20] py-1.5 text-xs font-bold text-[#FDA4AF]"
                            >
                              ☠️ Poison {playerMap.get(pid)?.name ?? pid}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                )
              ) : state.myRole === "cupid" && !state.cupidDone ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-[#FBCFE8]">
                    Select 2 Lovers ({cupidPicks.length}/2):
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {state.aliveIds.map((pid) => {
                      const active = cupidPicks.includes(pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() =>
                            setCupidPicks((prev) =>
                              prev.includes(pid)
                                ? prev.filter((x) => x !== pid)
                                : prev.length < 2
                                  ? [...prev, pid]
                                  : [prev[1]!, pid]
                            )
                          }
                          className={`rounded-xl border py-2 text-xs font-bold ${
                            active
                              ? "border-[#F472B6] bg-[#701A5C] text-white"
                              : "border-white/15 bg-black/30 text-[#E0E7FF]"
                          }`}
                        >
                          <Heart className="mr-1 inline h-3 w-3" />
                          {playerMap.get(pid)?.name ?? pid}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={cupidPicks.length !== 2}
                    onClick={() =>
                      sendAction({ type: "night_cupid_link", targets: [cupidPicks[0]!, cupidPicks[1]!] })
                    }
                    className="gm-create-btn w-full rounded-xl py-2 text-xs font-extrabold disabled:opacity-45"
                  >
                    Link Lovers 💘
                  </button>
                </div>
              ) : state.myRole === "hunter" ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-[#FCD34D]">
                    Mark a target to take down if you are eliminated:
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {state.aliveIds
                      .filter((id) => id !== viewerId)
                      .map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => sendAction({ type: "set_hunter_target", targetId: pid })}
                          className={`rounded-xl border py-1.5 text-xs font-bold ${
                            state.myHunterTargetId === pid
                              ? "border-[#FFD43B] bg-[#581C87] text-white"
                              : "border-white/15 bg-black/30 text-[#E0E7FF]"
                          }`}
                        >
                          🏹 {playerMap.get(pid)?.name ?? pid}
                        </button>
                      ))}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#C7D2FE]">
                  You have no night ability — rest quietly until sunrise.
                </p>
              )}
            </div>

            {/* Wolf Pack Private Night Chat (wolves only) or Chronicle */}
            {isWolf ? (
              <div className="flex flex-col rounded-3xl border border-[#FF304D]/45 bg-[#24091B]/95 p-4">
                <p className="mb-2 text-xs font-black uppercase tracking-wider text-[#FF4D6D]">
                  🐺 Secret Wolf Pack Chat
                </p>
                <div className="max-h-40 flex-1 space-y-1 overflow-y-auto rounded-2xl bg-black/30 p-2.5 text-xs">
                  {state.wolfChat.length === 0 ? (
                    <p className="text-[#FDA4AF]/70">Coordinate your night hunt privately...</p>
                  ) : (
                    state.wolfChat.map((m) => (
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
                      if (!wolfChatText.trim()) return;
                      sendAction({ type: "send_wolf_chat", text: wolfChatText.trim() });
                      setWolfChatText("");
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      value={wolfChatText}
                      maxLength={140}
                      onChange={(e) => setWolfChatText(e.target.value)}
                      placeholder="Whisper to pack..."
                      className="flex-1 rounded-xl border border-[#FF304D]/40 bg-black/40 px-3 py-2 text-xs text-white outline-none"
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
              <div className="rounded-3xl border border-[#818CF8]/30 bg-[#131438]/90 p-4">
                <p className="mb-2 text-xs font-black uppercase tracking-wider text-[#A5B4FC]">
                  Village Chronicle
                </p>
                <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
                  {state.chronicle.length === 0 ? (
                    <p className="text-[#C7D2FE]/70">The first night is underway...</p>
                  ) : (
                    [...state.chronicle].reverse().map((c) => (
                      <div key={c.id} className="rounded-xl bg-black/30 px-3 py-2 text-[#E0E7FF]">
                        {c.text}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MORNING ANNOUNCEMENT */}
        {state.phase === "morning" && (
          <div className="mx-auto w-full max-w-md rounded-3xl border border-[#FFD43B]/45 bg-[#1B1848]/95 p-5 text-center shadow-2xl">
            <Sun className="mx-auto h-10 w-10 text-[#FFD43B]" />
            <h3 className="mt-2 font-display text-xl font-black text-white">
              Morning Announcement
            </h3>
            <p className="mt-2 text-sm font-bold text-[#E0E7FF]">
              {state.chronicle[state.chronicle.length - 1]?.text ?? "A new day begins."}
            </p>
            <button
              type="button"
              onClick={() => sendAction({ type: "start_discussion" })}
              className="gm-create-btn mt-4 w-full rounded-2xl py-2.5 text-sm font-extrabold"
            >
              Start Day Discussion →
            </button>
          </div>
        )}

        {(state.phase === "day_discussion" || state.phase === "day_voting") && (
          <DeductionReactionBar
            game="werewolf"
            candidates={state.aliveIds
              .filter((id) => id !== viewerId)
              .map((id) => ({ id, name: playerMap.get(id)?.name ?? id }))}
            canSendChat={isAlive}
            send={send}
            onSendChat={
              state.phase === "day_discussion" && isAlive
                ? (text) => sendAction({ type: "send_day_chat", text }, "tile")
                : undefined
            }
          />
        )}

        {/* DAY DISCUSSION */}
        {state.phase === "day_discussion" && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-3xl border border-[#818CF8]/30 bg-[#181743]/90 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  Village Chronicle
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
                {[...state.chronicle].reverse().map((c) => (
                  <div key={c.id} className="rounded-xl bg-black/30 px-3 py-2 text-[#E0E7FF]">
                    {c.text}
                  </div>
                ))}
              </div>
              {meHost && (
                <button
                  type="button"
                  onClick={() => sendAction({ type: "force_start_vote" })}
                  className="mt-3 w-full rounded-xl border border-[#FFD43B]/45 bg-[#2A235E] py-2 text-xs font-extrabold text-[#FFD43B]"
                >
                  Host: Open Village Vote Now
                </button>
              )}
            </div>

            <div className="flex flex-col rounded-3xl border border-[#818CF8]/30 bg-[#141338]/90 p-4">
              <h3 className="mb-2 font-display text-base font-bold text-white">
                Village Square Chat
              </h3>
              <div className="max-h-48 flex-1 space-y-1.5 overflow-y-auto rounded-2xl bg-black/25 p-2.5 text-xs">
                {state.dayChat.length === 0 ? (
                  <p className="py-6 text-center text-[#C7D2FE]/65">
                    Share alibis and suspect claims...
                  </p>
                ) : (
                  state.dayChat.map((m) => (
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
                    if (!dayChatText.trim()) return;
                    sendAction({ type: "send_day_chat", text: dayChatText.trim() });
                    setDayChatText("");
                  }}
                  className="mt-2.5 flex gap-2"
                >
                  <input
                    value={dayChatText}
                    maxLength={140}
                    onChange={(e) => setDayChatText(e.target.value)}
                    placeholder="Defend or accuse..."
                    className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#6366F1] px-3 py-2 text-xs font-black text-white"
                  >
                    Send
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* DAY VOTING */}
        {state.phase === "day_voting" && (
          <div className="rounded-3xl border border-[#FFD43B]/45 bg-[#1B1848]/95 p-4 shadow-2xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-black text-white">
                  Vote to Banish a Suspect
                </h3>
                <p className="text-xs text-[#C7D2FE]">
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
                      : "border-white/20 bg-white/5 text-[#E0E7FF]"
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
                        ? "border-[#FFD43B] bg-[#4338CA]/55 ring-2 ring-[#FFD43B]/60"
                        : isSelf
                          ? "border-white/10 bg-black/25 opacity-55"
                          : "border-white/15 bg-black/35 hover:border-[#818CF8]"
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
                      <span className="mt-1 rounded-full bg-[#FF304D]/30 px-2 py-0.5 text-[10px] font-bold text-[#FFD43B]">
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
                <span>Confirm Banish Vote</span>
              </button>
            )}
          </div>
        )}

        {/* PRIVATE GHOST / SPECTATOR LOUNGE (Eliminated & Spectators Only) */}
        {(!isAlive || isSpectator) && state.phase !== "role_reveal" && state.phase !== "finished" && (
          <div className="rounded-3xl border border-[#A5B4FC]/35 bg-[#101233]/90 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#A5B4FC]">
              <Ghost className="h-3.5 w-3.5" />
              <span>Ghost &amp; Spectator Lounge (Hidden from living players)</span>
            </p>
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-2xl bg-black/30 p-2.5 text-xs">
              {state.ghostChat.length === 0 ? (
                <p className="text-[#C7D2FE]/65">
                  Chat privately with eliminated players &amp; spectators...
                </p>
              ) : (
                state.ghostChat.map((m) => (
                  <div key={m.id}>
                    <span className="font-bold text-[#A5B4FC]">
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
                if (!ghostChatText.trim()) return;
                sendAction({ type: "send_ghost_chat", text: ghostChatText.trim() });
                setGhostChatText("");
              }}
              className="mt-2 flex gap-2"
            >
              <input
                value={ghostChatText}
                maxLength={140}
                onChange={(e) => setGhostChatText(e.target.value)}
                placeholder="Whisper in ghost lounge..."
                className="flex-1 rounded-xl border border-[#818CF8]/35 bg-black/40 px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#4F46E5] px-3 py-2 text-xs font-black text-white"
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
          state.winningTeam === "villagers"
            ? "Villagers Win!"
            : state.winningTeam === "lovers"
              ? "Lovers Win!"
              : "Werewolves Win!"
        }
        subtitle={state.endReason ?? "The moon fades."}
        extraContent={(() => {
          const badges = computeDeductionBadges({ game: "werewolf", state });
          return (
            <div className="max-h-44 space-y-1 overflow-y-auto text-left text-xs">
              {state.playerOrder.map((id) => {
                const r = state.revealedFinalRoles?.[id] ?? "villager";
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
                    <span className="shrink-0 font-extrabold text-[#C7D2FE]">
                      {WEREWOLF_ROLE_META[r].emoji} {WEREWOLF_ROLE_META[r].title}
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
