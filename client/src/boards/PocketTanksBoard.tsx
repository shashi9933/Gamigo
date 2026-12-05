import { useEffect, useMemo, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import {
  DT,
  GRAVITY,
  POCKET_WEAPONS,
  simulateWeaponShot,
  type ProjectileTracePoint,
  type TimedImpactEvent
} from "@shared/games/pocket-tanks/physics";
import {
  POCKET_TERRAIN_HEIGHT,
  POCKET_TERRAIN_WIDTH,
  type PocketShotReplay,
  type PocketTanksPublicState,
  type PocketWeaponId
} from "@shared/games/pocket-tanks/types";
import { useVoiceSpeakingIds, type VoiceChatController } from "../hooks/useVoiceChat";
import { getBoardTheme, type BoardThemeId } from "../utils/boardThemes";
import { playSound, triggerHaptic } from "../utils/sound";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { TurnTimer } from "../components/gameplay/shared/TurnTimer";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { PocketWeaponIcon } from "./PocketTanksWeaponIcon";

interface PocketTanksBoardProps {
  state: PocketTanksPublicState;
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

interface ArenaPalette {
  skyTop: string;
  skyBottom: string;
  terrainTop: string;
  terrainBottom: string;
  terrainStroke: string;
  p1Tank: string;
  p2Tank: string;
}

const ARENA_PALETTES: Record<BoardThemeId, ArenaPalette> = {
  "cyber-cyan": {
    skyTop: "#061529",
    skyBottom: "#0E294B",
    terrainTop: "#1E3A5F",
    terrainBottom: "#09111F",
    terrainStroke: "#38BDF8",
    p1Tank: "#38BDF8",
    p2Tank: "#F43F5E"
  },
  "violet-lounge": {
    skyTop: "#140A29",
    skyBottom: "#2A124E",
    terrainTop: "#3B1E66",
    terrainBottom: "#100621",
    terrainStroke: "#C084FC",
    p1Tank: "#A78BFA",
    p2Tank: "#FDE047"
  },
  "emerald-jade": {
    skyTop: "#041B15",
    skyBottom: "#0B3B2E",
    terrainTop: "#14532D",
    terrainBottom: "#03120D",
    terrainStroke: "#34D399",
    p1Tank: "#34D399",
    p2Tank: "#FB923C"
  },
  "sunset-rose": {
    skyTop: "#270A1D",
    skyBottom: "#5B1830",
    terrainTop: "#4C1D35",
    terrainBottom: "#16060D",
    terrainStroke: "#FB7185",
    p1Tank: "#FBBF24",
    p2Tank: "#38BDF8"
  },
  "sky-dream": {
    skyTop: "#0C2340",
    skyBottom: "#1D4E89",
    terrainTop: "#275D8A",
    terrainBottom: "#09182C",
    terrainStroke: "#7DD3FC",
    p1Tank: "#FDE047",
    p2Tank: "#FB7185"
  },
  "frosted-pearl": {
    skyTop: "#1E293B",
    skyBottom: "#334155",
    terrainTop: "#475569",
    terrainBottom: "#0F172A",
    terrainStroke: "#E2E8F0",
    p1Tank: "#38BDF8",
    p2Tank: "#F43F5E"
  }
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

interface AnimPlayback {
  active: boolean;
  step: number;
  maxStep: number;
  shake: number;
  points: ProjectileTracePoint[];
  timedImpacts: TimedImpactEvent[];
  firedImpacts: Set<number>;
  tankXs: Record<string, number>;
  particles: Particle[];
  shockwaves: Shockwave[];
  floats: FloatText[];
}

export function PocketTanksBoard({
  state,
  players,
  viewerId,
  viewerAvatarUrl,
  boardThemeId = "cyber-cyan",
  turnDeadline = null,
  voice,
  voicePeerIds = [],
  voiceMutedIds = [],
  sendGameAction,
  send
}: PocketTanksBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const palette = ARENA_PALETTES[boardThemeId] ?? ARENA_PALETTES["cyber-cyan"];

  const [angle, setAngle] = useState<number>(state.myLastAngle ?? 45);
  const [power, setPower] = useState<number>(state.myLastPower ?? 64);
  const [selectedWeapon, setSelectedWeapon] = useState<PocketWeaponId | null>(
    state.myArsenal[0] ?? null
  );
  const [isDraggingAim, setIsDraggingAim] = useState(false);
  const [replayingHighlight, setReplayingHighlight] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayTerrainRef = useRef<number[]>([...state.terrain]);
  const lastSeenSeqRef = useRef<number>(state.lastShotReplay?.seq ?? 0);
  const lastAimSentAtRef = useRef<number>(0);

  const animRef = useRef<AnimPlayback>({
    active: false,
    step: 0,
    maxStep: 0,
    shake: 0,
    points: [],
    timedImpacts: [],
    firedImpacts: new Set(),
    tankXs: { ...state.tankX },
    particles: [],
    shockwaves: [],
    floats: []
  });

  const latestRef = useRef({
    state,
    viewerId,
    angle,
    power,
    selectedWeapon,
    palette
  });
  latestRef.current = { state, viewerId, angle, power, selectedWeapon, palette };

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.currentTurnId === viewerId;
  const activeWeaponId: PocketWeaponId | null = useMemo(() => {
    if (selectedWeapon && state.myArsenal.includes(selectedWeapon)) return selectedWeapon;
    return state.myArsenal[0] ?? null;
  }, [selectedWeapon, state.myArsenal]);

  useEffect(() => {
    setAngle(state.myLastAngle);
    setPower(state.myLastPower);
  }, [state.playerOrder.join("|")]);

  const startReplayAnimation = (replay: PocketShotReplay, baseTerrain: number[]) => {
    displayTerrainRef.current = [...baseTerrain];
    const sim = simulateWeaponShot({
      terrain: baseTerrain,
      tankX: replay.tankXsBefore,
      shooterId: replay.shooterId,
      weaponId: replay.weaponId,
      angle: replay.angle,
      power: replay.power,
      wind: replay.wind,
      wallMode: replay.wallMode,
      multiplier: replay.multiplier,
      startX: replay.startX,
      startY: replay.startY,
      recordTrace: true
    });

    const maxPointStep = sim.points[sim.points.length - 1]?.step ?? 0;
    const maxImpactStep =
      sim.timedImpacts[sim.timedImpacts.length - 1]?.step ?? 0;
    const maxStep = Math.max(maxPointStep, maxImpactStep) + 36;

    playSound("dice_roll");
    triggerHaptic(10);

    animRef.current = {
      active: true,
      step: 0,
      maxStep,
      shake: 0,
      points: sim.points,
      timedImpacts: sim.timedImpacts,
      firedImpacts: new Set(),
      tankXs: { ...replay.tankXsBefore },
      particles: [],
      shockwaves: [],
      floats: []
    };
  };

  useEffect(() => {
    const replay = state.lastShotReplay;
    if (!replay || replay.seq <= lastSeenSeqRef.current) {
      if (!animRef.current.active) {
        displayTerrainRef.current = [...state.terrain];
      }
      return;
    }

    lastSeenSeqRef.current = replay.seq;
    startReplayAnimation(replay, displayTerrainRef.current);
  }, [state.lastShotReplay, state.terrain]);

  useEffect(() => {
    if (state.phase === "match_over") {
      playSound("win");
      triggerHaptic([15, 25, 20]);
    }
  }, [state.phase]);

  // Keyboard Tank Movement & Aiming (A/D or Left/Right move, Up/Down adjust angle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isMyTurn || state.phase !== "aim") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        if ((state.movesRemaining?.[viewerId] ?? 0) > 0) {
          e.preventDefault();
          triggerHaptic(6);
          sendGameAction({ type: "MOVE", direction: -1 });
        }
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        if ((state.movesRemaining?.[viewerId] ?? 0) > 0) {
          e.preventDefault();
          triggerHaptic(6);
          sendGameAction({ type: "MOVE", direction: 1 });
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setAngle((a) => Math.min(180, a + 2));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setAngle((a) => Math.max(0, a - 2));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMyTurn, state.phase, state.movesRemaining, viewerId, sendGameAction]);

  const pushThrottledAim = (nextAngle: number, nextPower: number) => {
    if (!isMyTurn || state.phase !== "aim") return;
    const now = Date.now();
    if (now - lastAimSentAtRef.current < 180) return;
    lastAimSentAtRef.current = now;
    sendGameAction({ type: "AIM", angle: nextAngle, power: nextPower });
  };

  // 60fps requestAnimationFrame Canvas Loop
  useEffect(() => {
    let rafId = 0;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const { state: s, viewerId: vid, angle: curAngle, power: curPower, selectedWeapon: selW, palette: pal } =
            latestRef.current;
          const anim = animRef.current;
          const terr = displayTerrainRef.current;

          if (anim.active) {
            anim.step += 2.25;
            anim.timedImpacts.forEach((evt, idx) => {
              if (!anim.firedImpacts.has(idx) && anim.step >= evt.step) {
                anim.firedImpacts.add(idx);
                const imp = evt.impact;
                const minX = Math.max(0, Math.floor(imp.x - imp.radius));
                const maxX = Math.min(POCKET_TERRAIN_WIDTH - 1, Math.ceil(imp.x + imp.radius));
                for (let x = minX; x <= maxX; x++) {
                  const dx = x - imp.x;
                  const ratio = 1 - (dx * dx) / (imp.radius * imp.radius);
                  if (ratio <= 0) continue;
                  if (imp.mode === "crater") {
                    const depth = Math.sqrt(ratio) * imp.radius * 0.92;
                    terr[x] = Math.min(POCKET_TERRAIN_HEIGHT - 12, Math.round((terr[x] ?? 320) + depth));
                  } else {
                    const lift = ratio * (imp.heightDelta ?? 48);
                    terr[x] = Math.max(76, Math.round((terr[x] ?? 320) - lift));
                  }
                }
                anim.shake = Math.min(9, anim.shake + (imp.radius > 34 ? 7 : 4));
                anim.shockwaves.push({
                  x: imp.x,
                  y: imp.y,
                  radius: 4,
                  maxRadius: imp.radius * 1.45,
                  color: imp.color,
                  alpha: 1
                });
                const burstCount = imp.mode === "dirt" ? 12 : 18;
                for (let k = 0; k < burstCount; k++) {
                  const a = (Math.PI * 2 * k) / burstCount + Math.random() * 0.3;
                  const spd = 1.4 + Math.random() * 4.4;
                  anim.particles.push({
                    x: imp.x,
                    y: imp.y,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd - 1.5,
                    life: 28,
                    maxLife: 28,
                    color: imp.mode === "dirt" ? "#D97706" : k % 2 === 0 ? imp.color : "#FFFBEB",
                    size: 2.5 + Math.random() * 3
                  });
                }
                const totalHit = Object.values(imp.damageByPlayer).reduce((a, b) => a + b, 0);
                if (totalHit > 0) {
                  anim.floats.push({
                    x: imp.x,
                    y: imp.y - 18,
                    text: `+${totalHit} DMG!`,
                    life: 44,
                    color: "#FDE047"
                  });
                  playSound("gavel");
                  triggerHaptic([40, 30, 80]);
                } else {
                  playSound("wood_tap");
                }
              }
            });

            if (anim.step >= anim.maxStep) {
              anim.active = false;
              setReplayingHighlight(false);
              displayTerrainRef.current = [...s.terrain];
            }
          }

          ctx.save();
          if (anim.shake > 0.2) {
            const sx = (Math.random() - 0.5) * anim.shake;
            const sy = (Math.random() - 0.5) * anim.shake;
            ctx.translate(sx, sy);
            anim.shake *= 0.85;
          } else {
            anim.shake = 0;
          }

          // 1. Sky
          const sky = ctx.createLinearGradient(0, 0, 0, POCKET_TERRAIN_HEIGHT);
          sky.addColorStop(0, pal.skyTop);
          sky.addColorStop(1, pal.skyBottom);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, POCKET_TERRAIN_WIDTH, POCKET_TERRAIN_HEIGHT);

          // 2. Wind Dust
          const windVal = s.wind ?? s.windDirection * 12;
          ctx.fillStyle = "rgba(255,255,255,0.16)";
          for (let i = 0; i < 18; i++) {
            const sx = (i * 97 + Math.floor(windVal * 3)) % POCKET_TERRAIN_WIDTH;
            const sy = (i * 53) % 190;
            ctx.fillRect((sx + POCKET_TERRAIN_WIDTH) % POCKET_TERRAIN_WIDTH, sy, 2, 2);
          }

          // 3. Terrain
          const terrGrad = ctx.createLinearGradient(0, 120, 0, POCKET_TERRAIN_HEIGHT);
          terrGrad.addColorStop(0, pal.terrainTop);
          terrGrad.addColorStop(1, pal.terrainBottom);
          ctx.beginPath();
          ctx.moveTo(0, POCKET_TERRAIN_HEIGHT);
          for (let x = 0; x < POCKET_TERRAIN_WIDTH; x += 2) {
            ctx.lineTo(x, terr[x] ?? 320);
          }
          ctx.lineTo(POCKET_TERRAIN_WIDTH, POCKET_TERRAIN_HEIGHT);
          ctx.closePath();
          ctx.fillStyle = terrGrad;
          ctx.fill();

          ctx.beginPath();
          for (let x = 0; x < POCKET_TERRAIN_WIDTH; x += 2) {
            const y = terr[x] ?? 320;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = pal.terrainStroke;
          ctx.lineWidth = 3;
          ctx.stroke();

          // 4. Planted Spider Mines
          for (const mine of s.mines ?? []) {
            const my = terr[Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(mine.x)))] ?? mine.y;
            ctx.fillStyle = "#E879F9";
            ctx.beginPath();
            ctx.arc(mine.x, my - 3, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#FDF4FF";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          // 5. Dotted Aim Arc (first 25% of flight path)
          if (s.phase === "aim" && s.currentTurnId === vid && !anim.active) {
            const myX = s.tankX[vid] ?? 120;
            const myY = (terr[Math.round(myX)] ?? 320) - 12;
            const rad = (curAngle * Math.PI) / 180;
            const isSniper = selW === "sniper";
            const isLaser = selW === "laser_beam";
            const spd = isSniper ? curPower * 6.0 : isLaser ? 880 : curPower * 5.25;
            const wScale = isSniper || isLaser ? 0 : 1.1;
            const gScale = isSniper ? 0.62 : isLaser ? 0 : 1;
            const windNum = s.wind ?? ((s.windDirection ?? 0) * 10);
            let px = myX + Math.cos(rad) * 18;
            let py = myY - Math.sin(rad) * 18;
            let vx = Math.cos(rad) * spd;
            let vy = -Math.sin(rad) * spd;
            ctx.fillStyle = "rgba(253, 224, 71, 0.72)";
            for (let step = 1; step <= 26; step++) {
              vx += windNum * wScale * DT;
              vy += GRAVITY * gScale * DT;
              px += vx * DT;
              py += vy * DT;
              if (step % 2 === 0 && px >= 0 && px < POCKET_TERRAIN_WIDTH && py < POCKET_TERRAIN_HEIGHT) {
                ctx.beginPath();
                ctx.arc(px, py, Math.max(1.8, 3.6 - step * 0.06), 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          // 6. Tanks + Live Barrel + Wind Flag
          s.playerOrder.forEach((pid, idx) => {
            const tx = anim.active ? (anim.tankXs[pid] ?? s.tankX[pid] ?? 120) : (s.tankX[pid] ?? 120);
            const ty = terr[Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(tx)))] ?? 320;
            const bodyColor = idx === 0 ? pal.p1Tank : pal.p2Tank;
            const isTurn = s.phase === "aim" && s.currentTurnId === pid;
            const drawAngle =
              pid === vid && s.phase === "aim"
                ? curAngle
                : (s.liveAngles?.[pid] ?? (idx === 0 ? 45 : 135));
            const barrelRad = (drawAngle * Math.PI) / 180;

            ctx.save();
            ctx.translate(tx, ty);

            if (isTurn) {
              ctx.beginPath();
              ctx.arc(0, -10, 26, 0, Math.PI * 2);
              ctx.strokeStyle = "rgba(253, 224, 71, 0.45)";
              ctx.lineWidth = 2;
              ctx.stroke();
            }

            // Wind Flag mast on tank rear
            ctx.strokeStyle = "#CBD5E1";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-14, -14);
            ctx.lineTo(-14, -30);
            ctx.stroke();
            if (s.windDirection !== 0) {
              ctx.fillStyle = "#FDE047";
              ctx.beginPath();
              ctx.moveTo(-14, -30);
              ctx.lineTo(-14 + s.windDirection * 11, -26);
              ctx.lineTo(-14, -22);
              ctx.closePath();
              ctx.fill();
            }

            // Barrel
            ctx.beginPath();
            ctx.moveTo(0, -12);
            ctx.lineTo(Math.cos(barrelRad) * 24, -12 - Math.sin(barrelRad) * 24);
            ctx.strokeStyle = "#F8FAFC";
            ctx.lineWidth = 5;
            ctx.lineCap = "round";
            ctx.stroke();

            // Hull & Turret
            ctx.fillStyle = bodyColor;
            ctx.beginPath();
            ctx.roundRect(-14, -14, 28, 10, 4);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(0, -14, 8, Math.PI, 0);
            ctx.fill();

            // Treads
            ctx.fillStyle = "#0F172A";
            ctx.strokeStyle = bodyColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-18, -6, 36, 8, 4);
            ctx.fill();
            ctx.stroke();

            ctx.restore();
          });

          // 7. Active Shot Trail
          if (anim.active) {
            const visiblePts = anim.points.filter((pt) => pt.step <= anim.step && pt.step >= anim.step - 24);
            for (const pt of visiblePts) {
              const fade = 1 - (anim.step - pt.step) / 24;
              ctx.globalAlpha = Math.max(0.15, fade);
              ctx.fillStyle = pt.color;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, fade > 0.85 ? 4.5 : 2.6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          }

          // 8. Shockwaves, Particles, Damage Numbers
          anim.shockwaves = anim.shockwaves.filter((sw) => sw.alpha > 0.05);
          for (const sw of anim.shockwaves) {
            sw.radius += (sw.maxRadius - sw.radius) * 0.22;
            sw.alpha *= 0.88;
            ctx.save();
            ctx.globalAlpha = sw.alpha;
            ctx.strokeStyle = sw.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          anim.particles = anim.particles.filter((p) => p.life > 0);
          for (const p of anim.particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.14;
            p.life -= 1;
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          anim.floats = anim.floats.filter((f) => f.life > 0);
          for (const f of anim.floats) {
            f.y -= 0.7;
            f.life -= 1;
            ctx.globalAlpha = Math.min(1, f.life / 16);
            ctx.font = "900 16px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = f.color;
            ctx.fillText(f.text, f.x, f.y);
          }
          ctx.globalAlpha = 1;
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const updateAimFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || state.phase !== "aim" || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * POCKET_TERRAIN_WIDTH;
    const cy = ((e.clientY - rect.top) / rect.height) * POCKET_TERRAIN_HEIGHT;
    const tx = state.tankX[viewerId] ?? 120;
    const ty = (displayTerrainRef.current[Math.round(tx)] ?? 320) - 12;
    const dx = cx - tx;
    const dy = ty - cy;
    let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    if (deg < 0) deg = dx >= 0 ? 5 : 175;
    const clampedDeg = Math.max(5, Math.min(175, deg));
    const dist = Math.hypot(dx, dy);
    const nextPower = Math.max(15, Math.min(100, Math.round((dist / 260) * 100)));
    setAngle(clampedDeg);
    setPower(nextPower);
    pushThrottledAim(clampedDeg, nextPower);
  };

  const winnerId = state.winnerIds.length === 1 ? state.winnerIds[0]! : null;
  const winnerPlayer = winnerId ? players.find((p) => p.id === winnerId) : null;
  const myMovesLeft = state.movesRemaining?.[viewerId] ?? 0;
  const isBuried = Boolean(state.buriedPlayers?.[viewerId]);
  const isFinal2x =
    Boolean(state.config?.suddenDeath2x) &&
    state.phase === "aim" &&
    state.volleyNumber >= state.totalVolleys;

  const myFeats = state.featsByPlayer?.[viewerId] ?? [];
  const myShots = state.shotsTaken?.[viewerId] ?? 0;
  const myHits = state.hitsLanded?.[viewerId] ?? 0;
  const accuracyPct = myShots > 0 ? Math.round((myHits / myShots) * 100) : 0;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#060E1E]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-2 px-2.5 py-1.5 sm:px-4">
        {/* Top Scoreboard, Wind & Timer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-900/90 px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            {state.playerOrder.map((pid, idx) => {
              const pl = players.find((p) => p.id === pid);
              const isTurn = state.currentTurnId === pid && state.phase !== "match_over";
              return (
                <div
                  key={pid}
                  className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 ${
                    isTurn
                      ? "border-amber-400 bg-slate-800"
                      : "border-white/15 bg-slate-950/70"
                  }`}
                >
                  <GamePlayerAvatar
                    name={pid === viewerId ? "You" : pl?.name ?? `P${idx + 1}`}
                    avatarUrl={resolvePlayerAvatarUrl(pid, viewerId, viewerAvatarUrl, players)}
                    isActive={isTurn}
                    isWinner={state.winnerIds.includes(pid)}
                    isSpeaking={voiceSpeakingIds.includes(pid)}
                    voiceState={resolveAvatarVoiceState(pid, voicePeerIds, voiceMutedIds)}
                    size="sm"
                  />
                  <div className="leading-tight">
                    <p className="text-[10px] font-black text-white">
                      {pid === viewerId ? "You" : pl?.name ?? `P${idx + 1}`}
                    </p>
                    <p className="text-[10px] font-black text-amber-300">
                      {state.scores[pid] ?? 0} pts · {state.arsenalCounts[pid] ?? 0} shells
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-cyan-400/35 bg-cyan-950/70 px-2.5 py-1 text-center">
              <p className="text-[9px] font-bold uppercase text-cyan-300">
                Volley {state.volleyNumber}/{state.totalVolleys}
                {isFinal2x ? " · ⚡ 2×" : ""}
              </p>
              <p className="text-[11px] font-black text-white">
                {state.wind === null
                  ? `Wind: ${state.windDirection > 0 ? "Flag →" : state.windDirection < 0 ? "← Flag" : "Calm"}`
                  : state.wind === 0
                    ? "Wind: Calm"
                    : state.wind > 0
                      ? `Wind: ${state.wind} →`
                      : `Wind: ← ${Math.abs(state.wind)}`}
              </p>
            </div>
            <TurnTimer
              turnDeadline={turnDeadline}
              pausedRemainingMs={null}
              isPlaying={state.phase !== "match_over"}
            />
          </div>
        </div>

        {/* Status / Buried / Sudden Death Badges */}
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-900/75 px-3 py-1.5 text-center text-xs font-bold text-cyan-200">
          <span>{state.lastEvent}</span>
          {isBuried && (
            <span className="rounded-lg bg-amber-500/25 px-2 py-0.5 text-[10px] font-black text-amber-300">
              ⚠ BURIED (-20% power · Move or Dig!)
            </span>
          )}
          {isFinal2x && (
            <span className="rounded-lg bg-rose-500/25 px-2 py-0.5 text-[10px] font-black text-rose-300">
              ⚡ FINAL VOLLEY 2× DAMAGE!
            </span>
          )}
        </div>

        {/* Battlefield Canvas */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-cyan-400/30 bg-slate-950 shadow-2xl">
          <canvas
            ref={canvasRef}
            width={POCKET_TERRAIN_WIDTH}
            height={POCKET_TERRAIN_HEIGHT}
            onPointerDown={(e) => {
              if (!isMyTurn || state.phase !== "aim") return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setIsDraggingAim(true);
              updateAimFromPointer(e);
            }}
            onPointerMove={(e) => {
              if (isDraggingAim) updateAimFromPointer(e);
            }}
            onPointerUp={() => setIsDraggingAim(false)}
            className="block aspect-[800/450] w-full touch-none select-none"
          />

          {/* Snake Draft Overlay */}
          {state.phase === "draft" && (
            <div className="absolute inset-0 flex flex-col justify-center bg-slate-950/88 p-3 backdrop-blur-sm">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-black text-amber-300">
                  {isMyTurn
                    ? `Snake Draft: Pick Weapon (${state.myArsenal.length}/${state.totalVolleys})`
                    : "Opponent is drafting a weapon..."}
                </h3>
                <span className="text-[11px] font-bold text-slate-300">
                  {state.draftPool.length} remaining
                </span>
              </div>
              <div className="grid max-h-[260px] grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
                {state.draftPool.map((wId) => {
                  const w = POCKET_WEAPONS[wId];
                  if (!w) return null;
                  return (
                    <button
                      key={wId}
                      type="button"
                      disabled={!isMyTurn}
                      onClick={() => {
                        triggerHaptic(10);
                        playSound("tile");
                        sendGameAction({ type: "pick_weapon", weaponId: wId });
                      }}
                      className={`flex items-start gap-2.5 rounded-xl border p-2 text-left transition ${
                        isMyTurn
                          ? "cursor-pointer border-cyan-400/60 bg-slate-800/95 hover:border-amber-300 active:scale-95"
                          : "cursor-default border-slate-700 bg-slate-900/80 opacity-65"
                      }`}
                    >
                      <PocketWeaponIcon weaponId={wId} className="mt-0.5 h-8 w-8 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-black text-white">{w.name}</span>
                          <span
                            style={{ backgroundColor: w.color }}
                            className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black text-slate-950"
                          >
                            {w.badge}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] leading-tight text-slate-300">
                          {w.shortDesc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        {state.phase === "aim" && (
          <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-slate-900/90 p-2.5">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {state.myArsenal.map((wId, idx) => {
                const w = POCKET_WEAPONS[wId];
                if (!w) return null;
                const selected = activeWeaponId === wId && state.myArsenal.indexOf(wId) === idx;
                return (
                  <button
                    key={`${wId}-${idx}`}
                    type="button"
                    onClick={() => setSelectedWeapon(wId)}
                    className={`flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition ${
                      selected
                        ? "border-amber-300 bg-slate-800 ring-2 ring-amber-400/60"
                        : "border-slate-700 bg-slate-950/80"
                    }`}
                  >
                    <PocketWeaponIcon weaponId={wId} className="h-7 w-7 shrink-0" />
                    <div>
                      <p className="text-[11px] font-black text-white">{w.name}</p>
                      <p className="text-[9px] font-bold text-slate-400">
                        DMG {w.damage} · {w.badge}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:items-center">
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/80 px-2.5 py-1.5">
                <span className="w-12 text-[10px] font-black text-cyan-300">
                  {angle}°
                </span>
                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => {
                    const next = Math.min(180, angle + 1);
                    setAngle(next);
                    pushThrottledAim(next, power);
                  }}
                  className="rounded bg-slate-800 px-2 py-0.5 text-xs font-black text-white"
                >
                  ◀
                </button>
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={angle}
                  disabled={!isMyTurn}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setAngle(next);
                    pushThrottledAim(next, power);
                  }}
                  className="flex-1 accent-cyan-400"
                />
                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => {
                    const next = Math.max(0, angle - 1);
                    setAngle(next);
                    pushThrottledAim(next, power);
                  }}
                  className="rounded bg-slate-800 px-2 py-0.5 text-xs font-black text-white"
                >
                  ▶
                </button>
              </div>

              <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/80 px-2.5 py-1.5">
                <span className="w-12 text-[10px] font-black text-amber-300">
                  {power}%
                </span>
                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => {
                    const next = Math.max(10, power - 2);
                    setPower(next);
                    pushThrottledAim(angle, next);
                  }}
                  className="rounded bg-slate-800 px-2 py-0.5 text-xs font-black text-white"
                >
                  −
                </button>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={power}
                  disabled={!isMyTurn}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setPower(next);
                    pushThrottledAim(angle, next);
                  }}
                  className="flex-1 accent-amber-400"
                />
                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => {
                    const next = Math.min(100, power + 2);
                    setPower(next);
                    pushThrottledAim(angle, next);
                  }}
                  className="rounded bg-slate-800 px-2 py-0.5 text-xs font-black text-white"
                >
                  +
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!isMyTurn || myMovesLeft <= 0}
                  onClick={() => {
                    triggerHaptic(6);
                    sendGameAction({ type: "MOVE", direction: -1 });
                  }}
                  title="Drive tank left (or press A / Left Arrow)"
                  className="rounded-xl border border-emerald-400/40 bg-emerald-950/80 px-2.5 py-2 text-xs font-black text-emerald-200 transition active:scale-95 disabled:opacity-35"
                >
                  ◀ Drive
                </button>
                <span className="min-w-[38px] text-center text-[10px] font-black text-emerald-300">
                  ⛽ {myMovesLeft}/6
                </span>
                <button
                  type="button"
                  disabled={!isMyTurn || myMovesLeft <= 0}
                  onClick={() => {
                    triggerHaptic(6);
                    sendGameAction({ type: "MOVE", direction: 1 });
                  }}
                  title="Drive tank right (or press D / Right Arrow)"
                  className="rounded-xl border border-emerald-400/40 bg-emerald-950/80 px-2.5 py-2 text-xs font-black text-emerald-200 transition active:scale-95 disabled:opacity-35"
                >
                  Drive ▶
                </button>
                <button
                  type="button"
                  disabled={!isMyTurn || !activeWeaponId}
                  onClick={() => {
                    if (!activeWeaponId) return;
                    triggerHaptic(15);
                    sendGameAction({
                      type: "FIRE",
                      weaponId: activeWeaponId,
                      angle,
                      power
                    });
                  }}
                  className="flex-1 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 py-2 text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg active:scale-95 disabled:opacity-40"
                >
                  FIRE!
                </button>
              </div>
            </div>
            <p className="text-center text-[10px] font-bold text-slate-400">
              Drag sky to aim · Use ◀ Drive ▶ or Arrow/A-D keys ({myMovesLeft} fuel) · Walls: {(state.config?.wallMode ?? "open").toUpperCase()}
            </p>
          </div>
        )}

        {/* Match Summary Strip + Replay Best Shot */}
        {state.phase === "match_over" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-slate-900/90 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-cyan-500/20 px-2 py-0.5 text-[11px] font-black text-cyan-300">
                Accuracy: {accuracyPct}%
              </span>
              {myFeats.map((feat) => (
                <span
                  key={feat}
                  className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-[11px] font-black text-amber-300"
                >
                  {feat}
                </span>
              ))}
            </div>
            {state.bestShotReplay && state.bestShotReplay.terrainBefore && (
              <button
                type="button"
                disabled={replayingHighlight}
                onClick={() => {
                  setReplayingHighlight(true);
                  startReplayAnimation(
                    state.bestShotReplay!,
                    state.bestShotReplay!.terrainBefore!
                  );
                }}
                className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 disabled:opacity-50"
              >
                {replayingHighlight ? "Replaying..." : "🎬 Replay Best Shot"}
              </button>
            )}
          </div>
        )}
      </div>

      <GameResultModal
        open={state.phase === "match_over" && !replayingHighlight}
        title="Tank Blitz Commander!"
        winnerName={
          winnerPlayer ? (winnerPlayer.id === viewerId ? "You" : winnerPlayer.name) : "Draw"
        }
        winnerAvatarUrl={
          winnerId
            ? resolvePlayerAvatarUrl(winnerId, viewerId, viewerAvatarUrl, players)
            : null
        }
        subtitle={`${state.lastEvent}${myFeats.length > 0 ? ` · Badges: ${myFeats.join(" ")}` : ""}`}
        isHost={isHost}
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
