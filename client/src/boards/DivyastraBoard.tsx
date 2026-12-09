import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Flame, Minus, Plus, Shield, Sparkles, Wind, Zap } from "lucide-react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import { DIVYA_ASTRA_LIST, DIVYA_ASTRAS } from "@shared/games/divyastra/astras";
import type { DivyaAstraId, DivyastraPublicState } from "@shared/games/divyastra/types";
import type { VoiceChatController } from "../hooks/useVoiceChat";
import { playSound, triggerHaptic } from "../utils/sound";
import type { BoardThemeId } from "../utils/boardThemes";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { TurnTimer } from "../components/gameplay/shared/TurnTimer";
import { PixiArenaStage } from "./divyastra/PixiArenaStage";
import { playDivyaBowRelease } from "./divyastra/divyaAudio";

interface DivyastraBoardProps {
  state: DivyastraPublicState;
  players: Player[];
  viewerId: string;
  viewerAvatarUrl: string;
  boardThemeId?: BoardThemeId;
  turnDeadline?: number | null;
  turnTimerSeconds?: number;
  voice?: VoiceChatController;
  voicePeerIds?: string[];
  voiceMutedIds?: string[];
  sendGameAction: (action: Record<string, unknown>) => void;
  send: (msg: ClientMessage) => void;
}

function AstraGlyph({ id, className = "h-4 w-4" }: { id: DivyaAstraId; className?: string }) {
  switch (id) {
    case "agneyastra":
      return <Flame className={`${className} text-orange-400 drop-shadow-[0_0_6px_rgba(249,115,22,0.8)]`} />;
    case "varunastra":
      return (
        <svg viewBox="0 0 24 24" className={`${className} text-cyan-300 drop-shadow-[0_0_6px_rgba(34,211,238,0.8)]`} fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 2.5C8 8 5.5 11.5 5.5 15a6.5 6.5 0 0 0 13 0c0-3.5-2.5-7-6.5-12.5Z" fill="rgba(34,211,238,0.22)" />
          <path d="M8.5 15.5a3.5 3.5 0 0 0 3.5 3" strokeLinecap="round" />
        </svg>
      );
    case "indrastra":
      return <Zap className={`${className} text-indigo-300 drop-shadow-[0_0_6px_rgba(129,140,248,0.85)]`} />;
    case "vayavyastra":
      return <Wind className={`${className} text-emerald-300 drop-shadow-[0_0_6px_rgba(52,211,153,0.8)]`} />;
    case "parvatastra":
      return (
        <svg viewBox="0 0 24 24" className={`${className} text-amber-400 drop-shadow-[0_0_6px_rgba(245,158,11,0.8)]`} fill="none" stroke="currentColor" strokeWidth="2.1">
          <path d="M3 19 9.5 6l4.5 7 3-4.5L21 19H3Z" fill="rgba(245,158,11,0.24)" strokeLinejoin="round" />
        </svg>
      );
    case "bhaumastra":
      return (
        <svg viewBox="0 0 24 24" className={`${className} text-yellow-400 drop-shadow-[0_0_6px_rgba(250,204,21,0.8)]`} fill="none" stroke="currentColor" strokeWidth="2.1">
          <polygon points="12,3 20,9 16,20 8,20 4,9" fill="rgba(250,204,21,0.22)" strokeLinejoin="round" />
        </svg>
      );
    case "brahmastra":
      return <Sparkles className={`${className} text-yellow-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.95)]`} />;
    case "brahmadanda":
      return <Shield className={`${className} text-emerald-400 drop-shadow-[0_0_8px_rgba(16,185,129,0.9)]`} />;
    default:
      return (
        <svg viewBox="0 0 24 24" className={`${className} text-sky-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.85)]`} fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 20 19 5M13 5h6v6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 14v6h6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function DivyastraBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  turnDeadline = null,
  sendGameAction,
  send
}: DivyastraBoardProps) {
  const [p1Id, p2Id] = state.turnOrder;
  const p1 = players.find((p) => p.id === p1Id);
  const p2 = players.find((p) => p.id === p2Id);
  const c1 = state.chariots[p1Id];
  const c2 = state.chariots[p2Id];
  const meChariot = state.chariots[viewerId];
  const activeId = state.turnOrder[state.turnIndex];
  const myTurn = state.phase === "aiming" && activeId === viewerId;
  const isHost = Boolean(players.find((p) => p.id === viewerId)?.isHost);

  const [localAngle, setLocalAngle] = useState<number>(meChariot?.angle ?? 45);
  const [localPower, setLocalPower] = useState<number>(meChariot?.power ?? 68);
  const [selectedAstra, setSelectedAstra] = useState<DivyaAstraId>(
    state.selectedAstraByPlayer[viewerId] ?? "basic_arrow"
  );
  const [showAstraDrawer, setShowAstraDrawer] = useState(false);
  const [completedShotSeq, setCompletedShotSeq] = useState<number>(state.shotSeq);

  const aimSyncRef = useRef<number | null>(null);
  const soundOutcomeRef = useRef<boolean>(false);

  // Sync incoming default angle when viewer turn starts
  useEffect(() => {
    if (meChariot) {
      setLocalAngle(meChariot.angle);
      setLocalPower(meChariot.power);
    }
  }, [state.turnIndex, state.currentRound, viewerId]);

  const queueAimSync = (angle: number, power: number, astra?: DivyaAstraId) => {
    if (!myTurn) return;
    if (aimSyncRef.current) window.clearTimeout(aimSyncRef.current);
    aimSyncRef.current = window.setTimeout(() => {
      sendGameAction({ type: "aim", angle, power, ...(astra ? { astra } : {}) });
    }, 85);
  };

  const adjustAngle = (next: number) => {
    const clamped = Math.max(8, Math.min(172, Math.round(next)));
    setLocalAngle(clamped);
    queueAimSync(clamped, localPower, selectedAstra);
  };

  const adjustPower = (next: number) => {
    const clamped = Math.max(15, Math.min(100, Math.round(next)));
    setLocalPower(clamped);
    queueAimSync(localAngle, clamped, selectedAstra);
  };

  const handleSelectAstra = (id: DivyaAstraId) => {
    const def = DIVYA_ASTRAS[id];
    if (!meChariot || meChariot.tapasya < def.tapasyaCost) return;
    playSound("select");
    setSelectedAstra(id);
    setShowAstraDrawer(false);
    queueAimSync(localAngle, localPower, id);
  };

  const handleRelease = () => {
    if (!myTurn || !meChariot) return;
    const def = DIVYA_ASTRAS[selectedAstra];
    const usedAstra: DivyaAstraId = meChariot.tapasya >= def.tapasyaCost ? selectedAstra : "basic_arrow";
    playDivyaBowRelease(usedAstra);
    triggerHaptic(18);
    sendGameAction({
      type: "fire",
      angle: localAngle,
      power: localPower,
      astra: usedAstra
    });
  };

  // Fallback to auto-select basic_arrow if Tapasya dropped below active Astra cost
  useEffect(() => {
    if (!meChariot) return;
    const def = DIVYA_ASTRAS[selectedAstra];
    if (meChariot.tapasya < def.tapasyaCost) {
      setSelectedAstra("basic_arrow");
    }
  }, [meChariot?.tapasya, selectedAstra]);

  const replayFinished = !state.lastShotReplay || completedShotSeq >= state.shotSeq;
  const showMatchOverModal = state.phase === "match_over" && replayFinished;

  useEffect(() => {
    if (showMatchOverModal && !soundOutcomeRef.current) {
      soundOutcomeRef.current = true;
      const iWon = state.winnerIds.includes(viewerId);
      playSound(iWon ? "win" : "loss");
    } else if (!showMatchOverModal) {
      soundOutcomeRef.current = false;
    }
  }, [showMatchOverModal, state.winnerIds, viewerId]);

  const winnerName = useMemo(() => {
    if (state.winnerIds.length > 1) return "Cosmic Stalemate";
    const winId = state.winnerIds[0];
    return players.find((p) => p.id === winId)?.name ?? null;
  }, [state.winnerIds, players]);

  const winnerAvatarUrl = useMemo(() => {
    const winId = state.winnerIds[0];
    if (!winId) return null;
    return resolvePlayerAvatarUrl(winId, viewerId, viewerAvatarUrl, players);
  }, [state.winnerIds, viewerId, viewerAvatarUrl, players]);

  const activeAstraDef = DIVYA_ASTRAS[selectedAstra];
  const p1Avatar = resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players);
  const p2Avatar = resolvePlayerAvatarUrl(p2Id, viewerId, viewerAvatarUrl, players);
  const windDir = state.wind > 0 ? "→" : state.wind < 0 ? "←" : "•";
  const latestBanner =
    state.lastShotReplay && state.lastShotReplay.seq > completedShotSeq
      ? state.lastShotReplay.statusBanner
      : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#09061a]">
      {/* Full-bleed PixiJS 5-layer WebGL Stage */}
      <div className="relative min-h-0 flex-1">
        <PixiArenaStage
          state={state}
          viewerId={viewerId}
          myTurn={myTurn}
          localAngle={localAngle}
          localPower={localPower}
          selectedAstra={selectedAstra}
          onDragAim={(a, p) => {
            setLocalAngle(a);
            setLocalPower(p);
            queueAimSync(a, p, selectedAstra);
          }}
          onReplayComplete={(seq) => {
            setCompletedShotSeq((prev) => Math.max(prev, seq));
          }}
        />

        {/* Top Slim Obsidian Glass Matchup Overlay */}
        <div className="pointer-events-none absolute inset-x-0 top-1.5 z-20 flex items-start justify-between gap-2 px-2.5 sm:px-4">
          {/* Player 1 Pod */}
          <div
            className={`pointer-events-auto flex w-[142px] items-center gap-2 rounded-2xl border bg-[#0E0722]/75 px-2.5 py-1.5 backdrop-blur-md sm:w-[190px] ${
              activeId === p1Id
                ? "border-[#FFD43B] shadow-[0_0_16px_rgba(253,224,71,0.3)]"
                : "border-white/15"
            }`}
          >
            <img
              src={p1Avatar}
              alt={p1?.name ?? "Archer 1"}
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-[#38BDF8]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[10px] font-black text-white">
                <span className="truncate">{p1?.name ?? "Player 1"}</span>
                <span className="text-[#34D399]">{c1?.hp ?? 0}</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, c1?.hp ?? 0))}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[9px] font-bold text-[#E9D5FF]">
                <span>TP {c1?.tapasya ?? 0}%</span>
                {c1 && c1.brahmadandaTurns > 0 && <span className="text-[#34D399]">🛡️ WARD</span>}
                {c1 && c1.burnTurns > 0 && <span className="text-orange-400">🔥</span>}
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#9333EA] to-[#D8B4FE] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, c1?.tapasya ?? 0))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Center Environment Pill */}
          <div className="pointer-events-auto flex flex-col items-center gap-1">
            <div className="flex items-center gap-2 rounded-full border border-amber-300/35 bg-[#120829]/82 px-3 py-1 text-[10.5px] font-black text-white shadow-lg backdrop-blur-md sm:text-xs">
              <span className="text-[#FFD43B]">
                R{Math.min(state.currentRound, state.config.rounds)}/{state.config.rounds}
              </span>
              <span className="opacity-40">•</span>
              <span className="flex items-center gap-1 text-[#7DD3FC]">
                <Wind className="h-3 w-3" />
                {Math.abs(state.wind)} {windDir}
              </span>
              {state.steamTurns > 0 && (
                <>
                  <span className="opacity-40">•</span>
                  <span className="text-slate-200">🌫️ STEAM</span>
                </>
              )}
              <TurnTimer
                turnDeadline={turnDeadline}
                pausedRemainingMs={null}
                isPlaying={state.phase === "aiming"}
              />
            </div>

            {latestBanner && (
              <div className="rounded-full border border-[#FFD43B]/60 bg-[#230D40]/92 px-3 py-0.5 text-[10.5px] font-extrabold text-[#FFD43B] shadow-xl">
                {latestBanner}
              </div>
            )}
          </div>

          {/* Player 2 Pod */}
          <div
            className={`pointer-events-auto flex w-[142px] items-center gap-2 rounded-2xl border bg-[#0E0722]/75 px-2.5 py-1.5 backdrop-blur-md sm:w-[190px] ${
              activeId === p2Id
                ? "border-[#FFD43B] shadow-[0_0_16px_rgba(253,224,71,0.3)]"
                : "border-white/15"
            }`}
          >
            <div className="min-w-0 flex-1 text-right">
              <div className="flex items-center justify-between text-[10px] font-black text-white">
                <span className="text-[#FB7185]">{c2?.hp ?? 0}</span>
                <span className="truncate">{p2?.name ?? "Rival"}</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="ml-auto h-full bg-gradient-to-l from-[#EF4444] to-[#FB7185] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, c2?.hp ?? 0))}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[9px] font-bold text-[#E9D5FF]">
                {c2 && c2.brahmadandaTurns > 0 && <span className="text-[#34D399]">🛡️ WARD</span>}
                {c2 && c2.burnTurns > 0 && <span className="text-orange-400">🔥</span>}
                <span className="ml-auto">TP {c2?.tapasya ?? 0}%</span>
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="ml-auto h-full bg-gradient-to-l from-[#9333EA] to-[#D8B4FE] transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, c2?.tapasya ?? 0))}%` }}
                />
              </div>
            </div>
            <img
              src={p2Avatar}
              alt={p2?.name ?? "Rival"}
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-[#FB7185]"
            />
          </div>
        </div>
      </div>

      {/* Slim Obsidian Glass Control Dock */}
      <div className="relative z-30 border-t border-white/15 bg-[#0B061B]/82 px-2.5 py-2 shadow-[0_-12px_32px_rgba(0,0,0,0.68)] backdrop-blur-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/45 to-transparent"
        />
        {showAstraDrawer && (
          <div className="mb-2 grid grid-cols-3 gap-1.5 rounded-2xl border border-white/15 bg-[#12082A]/95 p-2 shadow-2xl backdrop-blur-md sm:grid-cols-5">
            {DIVYA_ASTRA_LIST.map((a) => {
              const unlocked = (meChariot?.tapasya ?? 0) >= a.tapasyaCost;
              const active = selectedAstra === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={!myTurn || !unlocked}
                  onClick={() => handleSelectAstra(a.id)}
                  className={`flex items-start gap-2 rounded-xl border p-1.5 text-left transition ${
                    active
                      ? "border-[#FFD43B] bg-[#34145B] shadow-[0_0_14px_rgba(250,204,21,0.3)]"
                      : unlocked
                        ? "border-white/15 bg-black/40 hover:border-white/40"
                        : "border-white/5 bg-black/20 opacity-45"
                  }`}
                >
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5">
                    <AstraGlyph id={a.id} className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1 text-[10px] font-black">
                      <span style={{ color: a.color }} className="truncate">
                        {a.name}
                      </span>
                      <span className="shrink-0 rounded bg-white/10 px-1 text-[9px] text-[#E9D5FF]">
                        {a.tapasyaCost} TP
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[9px] text-[#D8C9EA]/80">{a.shortDesc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          {/* Left: Chariot Steps + Stance */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-black/35 px-2 py-1">
              <button
                type="button"
                disabled={!myTurn || state.stepsRemaining <= 0}
                onClick={() => sendGameAction({ type: "move", dir: -1 })}
                className="rounded-lg bg-white/10 p-1 text-white active:scale-95 disabled:opacity-35"
                title="Step Left"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-1 text-[10px] font-black text-[#E9D5FF]">
                STEPS {state.stepsRemaining}/3
              </span>
              <button
                type="button"
                disabled={!myTurn || state.stepsRemaining <= 0}
                onClick={() => sendGameAction({ type: "move", dir: 1 })}
                className="rounded-lg bg-white/10 p-1 text-white active:scale-95 disabled:opacity-35"
                title="Step Right"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={!myTurn}
              onClick={() =>
                sendGameAction({
                  type: "set_stance",
                  stance: meChariot?.stance === "brace" ? "normal" : "brace"
                })
              }
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[10px] font-black transition active:scale-95 ${
                meChariot?.stance === "brace"
                  ? "border-[#10B981] bg-[#10B981]/20 text-[#6EE7B7]"
                  : "border-white/15 bg-black/35 text-[#D8C9EA]"
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>{meChariot?.stance === "brace" ? "BRACED" : "STANCE"}</span>
            </button>
          </div>

          {/* Center: Angle + Draw Power Sliders */}
          <div className="flex min-w-[230px] flex-1 items-center gap-3">
            <div className="flex flex-1 flex-col">
              <div className="flex items-center justify-between text-[10px] font-extrabold text-[#7DD3FC]">
                <span>ANGLE</span>
                <span>{localAngle}°</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!myTurn}
                  onClick={() => adjustAngle(localAngle - 1)}
                  className="rounded bg-white/10 p-0.5 text-white disabled:opacity-40"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="range"
                  min={8}
                  max={172}
                  disabled={!myTurn}
                  value={localAngle}
                  onChange={(e) => adjustAngle(Number(e.target.value))}
                  className="h-1.5 w-full accent-[#38BDF8]"
                />
                <button
                  type="button"
                  disabled={!myTurn}
                  onClick={() => adjustAngle(localAngle + 1)}
                  className="rounded bg-white/10 p-0.5 text-white disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="flex flex-1 flex-col">
              <div className="flex items-center justify-between text-[10px] font-extrabold text-[#FFD43B]">
                <span>DRAW POWER</span>
                <span>{localPower}%</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!myTurn}
                  onClick={() => adjustPower(localPower - 2)}
                  className="rounded bg-white/10 p-0.5 text-white disabled:opacity-40"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="range"
                  min={15}
                  max={100}
                  disabled={!myTurn}
                  value={localPower}
                  onChange={(e) => adjustPower(Number(e.target.value))}
                  className="h-1.5 w-full accent-[#FACC15]"
                />
                <button
                  type="button"
                  disabled={!myTurn}
                  onClick={() => adjustPower(localPower + 2)}
                  className="rounded bg-white/10 p-0.5 text-white disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Astra Picker + RELEASE! */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!myTurn}
              onClick={() => setShowAstraDrawer((v) => !v)}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#170B33]/90 px-2.5 py-1.5 text-left text-[10.5px] font-black text-white shadow-lg backdrop-blur-md transition hover:border-amber-300/50 active:scale-95 disabled:opacity-45"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10">
                <AstraGlyph id={selectedAstra} className="h-3.5 w-3.5" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="max-w-[96px] truncate text-[10.5px] font-black">
                  {activeAstraDef.name}
                </span>
                <span className="text-[8.5px] font-bold text-[#D8B4FE]">
                  {activeAstraDef.tapasyaCost} TP · {activeAstraDef.badge}
                </span>
              </span>
            </button>

            <button
              type="button"
              disabled={!myTurn}
              onClick={handleRelease}
              className="rounded-xl bg-gradient-to-r from-[#FF9E24] via-[#FFD43B] to-[#F59E0B] px-4 py-2 text-xs font-black tracking-wide text-[#170B2B] shadow-[0_0_18px_rgba(250,204,21,0.45)] transition active:scale-95 disabled:opacity-40"
            >
              {myTurn ? "RELEASE!" : "RIVAL TURN"}
            </button>
          </div>
        </div>
      </div>

      <GameResultModal
        open={showMatchOverModal}
        title={
          state.winnerIds.includes(viewerId)
            ? "Cosmic Victory!"
            : state.winnerIds.length > 1
              ? "Celestial Draw"
              : "Chariot Shattered"
        }
        winnerName={winnerName}
        winnerAvatarUrl={winnerAvatarUrl}
        subtitle={state.matchEndReason ?? "Divyastra Duel Completed"}
        isHost={isHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
