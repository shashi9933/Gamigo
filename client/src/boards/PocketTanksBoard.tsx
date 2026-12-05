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
  MAX_MOVES_PER_MATCH,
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
  skyMid: string;
  skyBottom: string;
  ridgeFar: string;
  terrainTop: string;
  terrainMid: string;
  terrainBottom: string;
  terrainCrust: string;
  terrainStroke: string;
  p1Tank: string;
  p2Tank: string;
}

const ARENA_PALETTES: Record<BoardThemeId, ArenaPalette> = {
  "cyber-cyan": {
    skyTop: "#030A18",
    skyMid: "#081C38",
    skyBottom: "#10325A",
    ridgeFar: "#0B2444",
    terrainTop: "#1E3A5F",
    terrainMid: "#11243E",
    terrainBottom: "#060D1A",
    terrainCrust: "#0284C7",
    terrainStroke: "#38BDF8",
    p1Tank: "#38BDF8",
    p2Tank: "#FB7185"
  },
  "violet-lounge": {
    skyTop: "#0D061E",
    skyMid: "#1F0D42",
    skyBottom: "#351666",
    ridgeFar: "#25104B",
    terrainTop: "#442275",
    terrainMid: "#261248",
    terrainBottom: "#0C0519",
    terrainCrust: "#9333EA",
    terrainStroke: "#C084FC",
    p1Tank: "#A78BFA",
    p2Tank: "#FDE047"
  },
  "emerald-jade": {
    skyTop: "#02110D",
    skyMid: "#062A20",
    skyBottom: "#0D4735",
    ridgeFar: "#073427",
    terrainTop: "#166534",
    terrainMid: "#0B3B21",
    terrainBottom: "#03120B",
    terrainCrust: "#10B981",
    terrainStroke: "#6EE7B7",
    p1Tank: "#34D399",
    p2Tank: "#FB923C"
  },
  "sunset-rose": {
    skyTop: "#1B0714",
    skyMid: "#431227",
    skyBottom: "#73203A",
    ridgeFar: "#381022",
    terrainTop: "#5D233D",
    terrainMid: "#361224",
    terrainBottom: "#13050C",
    terrainCrust: "#E11D48",
    terrainStroke: "#FDA4AF",
    p1Tank: "#FBBF24",
    p2Tank: "#38BDF8"
  },
  "sky-dream": {
    skyTop: "#091A32",
    skyMid: "#143763",
    skyBottom: "#245C96",
    ridgeFar: "#153D6E",
    terrainTop: "#28618E",
    terrainMid: "#183C5B",
    terrainBottom: "#071422",
    terrainCrust: "#0EA5E9",
    terrainStroke: "#BAE6FD",
    p1Tank: "#FDE047",
    p2Tank: "#FB7185"
  },
  "frosted-pearl": {
    skyTop: "#0F172A",
    skyMid: "#1E293B",
    skyBottom: "#334155",
    ridgeFar: "#243044",
    terrainTop: "#475569",
    terrainMid: "#2B3544",
    terrainBottom: "#090E1A",
    terrainCrust: "#94A3B8",
    terrainStroke: "#F1F5F9",
    p1Tank: "#38BDF8",
    p2Tank: "#F43F5E"
  }
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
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

interface FlashOrb {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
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
  weaponId?: PocketWeaponId;
  startX?: number;
  startY?: number;
  points: ProjectileTracePoint[];
  timedImpacts: TimedImpactEvent[];
  firedImpacts: Set<number>;
  tankXs: Record<string, number>;
  particles: Particle[];
  shockwaves: Shockwave[];
  flashes: FlashOrb[];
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
    state.myArsenal?.[0] ?? null
  );
  const [isDraggingAim, setIsDraggingAim] = useState(false);
  const [isPlayingShot, setIsPlayingShot] = useState(false);
  const [replayingHighlight, setReplayingHighlight] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayTerrainRef = useRef<number[]>([...state.terrain]);
  const displayTankXRef = useRef<Record<string, number>>({ ...state.tankX });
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
    flashes: [],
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
    const arsenal = state.myArsenal ?? [];
    if (selectedWeapon && arsenal.includes(selectedWeapon)) return selectedWeapon;
    return arsenal[0] ?? null;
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
      gravityMultiplier: replay.gravityMultiplier ?? 1,
      multiplier: replay.multiplier,
      startX: replay.startX,
      startY: replay.startY,
      recordTrace: true
    });

    const maxPointStep = sim.points[sim.points.length - 1]?.step ?? 0;
    const maxImpactStep =
      sim.timedImpacts[sim.timedImpacts.length - 1]?.step ?? 0;
    const maxStep = Math.max(maxPointStep, maxImpactStep) + 42;

    playSound("dice_roll");
    triggerHaptic(10);
    setIsPlayingShot(true);

    animRef.current = {
      active: true,
      step: 0,
      maxStep,
      shake: 0,
      weaponId: replay.weaponId,
      startX: replay.startX,
      startY: replay.startY,
      points: sim.points,
      timedImpacts: sim.timedImpacts,
      firedImpacts: new Set(),
      tankXs: { ...replay.tankXsBefore },
      particles: [],
      shockwaves: [],
      flashes: [],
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

  // Keyboard Movement & Aim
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
        setAngle((a) => Math.min(180, a + 1));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setAngle((a) => Math.max(0, a - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMyTurn, state.phase, state.movesRemaining, viewerId, sendGameAction]);

  const pushThrottledAim = (nextAngle: number, nextPower: number) => {
    if (!isMyTurn || state.phase !== "aim") return;
    const now = Date.now();
    if (now - lastAimSentAtRef.current < 160) return;
    lastAimSentAtRef.current = now;
    sendGameAction({ type: "AIM", angle: nextAngle, power: nextPower });
  };

  // 60fps Canvas Render Loop
  useEffect(() => {
    let rafId = 0;

    const renderFrame = (timeMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const { state: s, viewerId: vid, angle: curAngle, power: curPower, selectedWeapon: selW, palette: pal } =
            latestRef.current;
          const anim = animRef.current;
          const terr = displayTerrainRef.current;

          // Smooth tank position interpolation + tread dust
          s.playerOrder.forEach((pid) => {
            const targetX = anim.active
              ? (anim.tankXs[pid] ?? s.tankX[pid] ?? 120)
              : (s.tankX[pid] ?? 120);
            const prevX = displayTankXRef.current[pid] ?? targetX;
            const delta = targetX - prevX;
            if (Math.abs(delta) > 0.35) {
              const stepX = prevX + delta * 0.14;
              displayTankXRef.current[pid] = stepX;
              if (Math.random() < 0.45) {
                const gy = terr[Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(stepX)))] ?? 320;
                anim.particles.push({
                  x: stepX - Math.sign(delta) * 14,
                  y: gy - 2,
                  vx: -Math.sign(delta) * (0.4 + Math.random() * 1.1),
                  vy: -0.4 - Math.random() * 0.9,
                  gravity: 0.03,
                  life: 18,
                  maxLife: 18,
                  color: "rgba(203, 213, 225, 0.55)",
                  size: 2.5 + Math.random() * 2.5
                });
              }
            } else {
              displayTankXRef.current[pid] = targetX;
            }
          });

          // Weighty 1.35x shot replay stepping
          if (anim.active) {
            anim.step += 1.4;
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
                    const lift = ratio * (imp.mode === "mud" ? Math.round((imp.heightDelta ?? 38) * 0.62) : (imp.heightDelta ?? 48));
                    terr[x] = Math.max(76, Math.round((terr[x] ?? 320) - lift));
                  }
                }
                anim.shake = Math.min(11, anim.shake + (imp.radius > 34 ? 8.5 : 4.5));
                anim.flashes.push({
                  x: imp.x,
                  y: imp.y,
                  radius: imp.radius * 0.9,
                  life: 12,
                  maxLife: 12,
                  color: imp.mode === "mud" ? "#92400E" : imp.mode === "dirt" ? "#FBBF24" : "#FFFBEB"
                });
                anim.shockwaves.push({
                  x: imp.x,
                  y: imp.y,
                  radius: 6,
                  maxRadius: imp.radius * 1.65,
                  color: imp.color,
                  alpha: 1
                });
                // Fireball embers / Mud globs
                const emberCount = imp.mode === "dirt" || imp.mode === "mud" ? 18 : 26;
                for (let k = 0; k < emberCount; k++) {
                  const a = (Math.PI * 2 * k) / emberCount + Math.random() * 0.35;
                  const spd = 1.6 + Math.random() * 5.2;
                  anim.particles.push({
                    x: imp.x,
                    y: imp.y,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd - 1.8,
                    gravity: 0.14,
                    life: 30 + Math.floor(Math.random() * 14),
                    maxLife: 44,
                    color:
                      imp.mode === "mud"
                        ? k % 2 === 0 ? "#78350F" : "#451A03"
                        : imp.mode === "dirt"
                          ? k % 2 === 0 ? "#D97706" : "#92400E"
                          : k % 3 === 0 ? "#FFFBEB" : k % 2 === 0 ? imp.color : "#EF4444",
                    size: (imp.mode === "mud" ? 3.2 : 2.4) + Math.random() * 3.4
                  });
                }
                // Rising dark smoke clouds
                for (let sm = 0; sm < 7; sm++) {
                  anim.particles.push({
                    x: imp.x + (Math.random() - 0.5) * 18,
                    y: imp.y + (Math.random() - 0.5) * 10,
                    vx: (Math.random() - 0.5) * 0.9,
                    vy: -0.6 - Math.random() * 0.9,
                    gravity: -0.01,
                    life: 40,
                    maxLife: 40,
                    color: "rgba(30, 41, 59, 0.65)",
                    size: 6 + Math.random() * 7
                  });
                }

                const totalHit = Object.values(imp.damageByPlayer).reduce((a, b) => a + b, 0);
                if (totalHit > 0) {
                  anim.floats.push({
                    x: imp.x,
                    y: imp.y - 22,
                    text: `+${totalHit} DMG!`,
                    life: 52,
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
              setIsPlayingShot(false);
              setReplayingHighlight(false);
              displayTerrainRef.current = [...s.terrain];
            }
          }

          ctx.save();
          if (anim.shake > 0.2) {
            const sx = (Math.random() - 0.5) * anim.shake;
            const sy = (Math.random() - 0.5) * anim.shake;
            ctx.translate(sx, sy);
            anim.shake *= 0.86;
          } else {
            anim.shake = 0;
          }

          // 1. Sky Gradient + Subtle Stars + Far Mountain Parallax
          const sky = ctx.createLinearGradient(0, 0, 0, POCKET_TERRAIN_HEIGHT);
          sky.addColorStop(0, pal.skyTop);
          sky.addColorStop(0.55, pal.skyMid);
          sky.addColorStop(1, pal.skyBottom);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, POCKET_TERRAIN_WIDTH, POCKET_TERRAIN_HEIGHT);

          // Twinkling stars
          for (let i = 0; i < 28; i++) {
            const sx = (i * 113 + 31) % POCKET_TERRAIN_WIDTH;
            const sy = (i * 59 + 19) % 190;
            const twinkle = 0.25 + 0.45 * Math.sin(timeMs * 0.002 + i * 1.7);
            ctx.fillStyle = `rgba(255,255,255,${twinkle.toFixed(2)})`;
            ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1.4, i % 4 === 0 ? 2 : 1.4);
          }

          // Distant Silhouette Ridge Layer
          ctx.beginPath();
          ctx.moveTo(0, POCKET_TERRAIN_HEIGHT);
          for (let x = 0; x <= POCKET_TERRAIN_WIDTH; x += 20) {
            const t = x / POCKET_TERRAIN_WIDTH;
            const ry = 230 + Math.sin(t * 7.2) * 38 + Math.cos(t * 14.5) * 18;
            ctx.lineTo(x, ry);
          }
          ctx.lineTo(POCKET_TERRAIN_WIDTH, POCKET_TERRAIN_HEIGHT);
          ctx.closePath();
          ctx.fillStyle = pal.ridgeFar;
          ctx.globalAlpha = 0.55;
          ctx.fill();
          ctx.globalAlpha = 1;

          // 2. Layered Foreground Terrain Strata
          const terrGrad = ctx.createLinearGradient(0, 120, 0, POCKET_TERRAIN_HEIGHT);
          terrGrad.addColorStop(0, pal.terrainTop);
          terrGrad.addColorStop(0.45, pal.terrainMid);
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

          // Crust ribbon under top edge (9px thick depth band)
          ctx.beginPath();
          for (let x = 0; x < POCKET_TERRAIN_WIDTH; x += 2) {
            const y = (terr[x] ?? 320) + 4;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = pal.terrainCrust;
          ctx.lineWidth = 7;
          ctx.globalAlpha = 0.48;
          ctx.stroke();
          ctx.globalAlpha = 1;

          // Top neon rim highlight
          ctx.beginPath();
          for (let x = 0; x < POCKET_TERRAIN_WIDTH; x += 2) {
            const y = terr[x] ?? 320;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = pal.terrainStroke;
          ctx.lineWidth = 2.6;
          ctx.stroke();

          // 2b. Sticky Mud Zones on Terrain
          for (const mud of s.mudZones ?? []) {
            const mMin = Math.max(0, Math.round(mud.x - mud.radius));
            const mMax = Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(mud.x + mud.radius));
            ctx.beginPath();
            for (let mx = mMin; mx <= mMax; mx += 2) {
              const my = (terr[mx] ?? 320) + 1;
              if (mx === mMin) ctx.moveTo(mx, my);
              else ctx.lineTo(mx, my);
            }
            ctx.strokeStyle = "#78350F";
            ctx.lineWidth = 9;
            ctx.lineCap = "round";
            ctx.stroke();
            ctx.strokeStyle = "#B45309";
            ctx.lineWidth = 3;
            ctx.stroke();
          }

          // 3. Pulsing Spider Mines
          for (const mine of s.mines ?? []) {
            const my = terr[Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(mine.x)))] ?? mine.y;
            const pulse = 4 + Math.sin(timeMs * 0.008) * 1.4;
            ctx.fillStyle = "rgba(232, 121, 249, 0.25)";
            ctx.beginPath();
            ctx.arc(mine.x, my - 4, pulse + 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#E879F9";
            ctx.beginPath();
            ctx.arc(mine.x, my - 4, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#FDF4FF";
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }

          // 4. Protractor Reticle + Tapered Trajectory Spline (replaces flat dots)
          if (s.phase === "aim" && s.currentTurnId === vid && !anim.active) {
            const myX = displayTankXRef.current[vid] ?? s.tankX[vid] ?? 120;
            const myY = (terr[Math.round(myX)] ?? 320) - 12;
            const rad = (curAngle * Math.PI) / 180;
            const weapColor = selW ? (POCKET_WEAPONS[selW]?.color ?? "#38BDF8") : "#38BDF8";

            // Tactical semicircular protractor dial
            ctx.save();
            ctx.translate(myX, myY);
            ctx.beginPath();
            ctx.arc(0, 0, 44, Math.PI, 0);
            ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);

            for (const degMark of [0, 30, 60, 90, 120, 150, 180]) {
              const mr = (degMark * Math.PI) / 180;
              ctx.beginPath();
              ctx.moveTo(Math.cos(mr) * 39, -Math.sin(mr) * 39);
              ctx.lineTo(Math.cos(mr) * 46, -Math.sin(mr) * 46);
              ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
              ctx.lineWidth = 1.4;
              ctx.stroke();
            }

            // Aim ray vector + power ring
            const rayLen = 28 + (curPower / 100) * 30;
            ctx.beginPath();
            ctx.moveTo(Math.cos(rad) * 18, -Math.sin(rad) * 18);
            ctx.lineTo(Math.cos(rad) * rayLen, -Math.sin(rad) * rayLen);
            ctx.strokeStyle = weapColor;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.75;
            ctx.stroke();
            ctx.restore();

            // Tapered smooth trajectory spline (first 32% of arc)
            const isSniper = selW === "sniper";
            const isLaser = selW === "laser_beam";
            const modeG = s.config?.mode === "moon_low_g" ? 0.52 : 1;
            const spd = isSniper ? curPower * 6.0 : isLaser ? 880 : curPower * 5.25;
            const wScale = isSniper || isLaser ? 0 : 1.1;
            const gScale = (isSniper ? 0.62 : isLaser ? 0 : 1) * modeG;
            const windNum = s.wind ?? ((s.windDirection ?? 0) * 10);
            let px = myX + Math.cos(rad) * 20;
            let py = myY - Math.sin(rad) * 20;
            let vx = Math.cos(rad) * spd;
            let vy = -Math.sin(rad) * spd;

            const arcPts: { x: number; y: number }[] = [{ x: px, y: py }];
            const maxPreviewSteps = isLaser ? 18 : 28;
            for (let step = 1; step <= maxPreviewSteps; step++) {
              vx += windNum * wScale * DT;
              vy += GRAVITY * gScale * DT;
              px += vx * DT;
              py += vy * DT;
              if (px >= 0 && px < POCKET_TERRAIN_WIDTH && py >= 0 && py < POCKET_TERRAIN_HEIGHT) {
                arcPts.push({ x: px, y: py });
              }
            }

            if (arcPts.length > 1) {
              for (let i = 1; i < arcPts.length; i++) {
                const alpha = (1 - i / arcPts.length) * 0.78;
                ctx.beginPath();
                ctx.moveTo(arcPts[i - 1]!.x, arcPts[i - 1]!.y);
                ctx.lineTo(arcPts[i]!.x, arcPts[i]!.y);
                ctx.strokeStyle = weapColor;
                ctx.globalAlpha = alpha;
                ctx.lineWidth = Math.max(1.2, 3.2 - (i / arcPts.length) * 2);
                ctx.lineCap = "round";
                ctx.stroke();
              }
              const tip = arcPts[arcPts.length - 1]!;
              ctx.globalAlpha = 0.8;
              ctx.strokeStyle = weapColor;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(tip.x, tip.y, 5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.globalAlpha = 1;
            }
          }

          // 5. Detailed Slope-Tilted Tanks + Suspension Wheels + Wind Flag
          s.playerOrder.forEach((pid, idx) => {
            const tx = anim.active
              ? (anim.tankXs[pid] ?? s.tankX[pid] ?? 120)
              : (displayTankXRef.current[pid] ?? s.tankX[pid] ?? 120);
            const rx = Math.max(8, Math.min(POCKET_TERRAIN_WIDTH - 9, Math.round(tx)));
            const ty = terr[rx] ?? 320;
            const slopeAngle = Math.atan2(
              (terr[Math.min(POCKET_TERRAIN_WIDTH - 1, rx + 8)] ?? ty) -
                (terr[Math.max(0, rx - 8)] ?? ty),
              16
            ) * 0.65;

            const bodyColor = idx === 0 ? pal.p1Tank : pal.p2Tank;
            const isTurn = s.phase === "aim" && s.currentTurnId === pid;
            const drawAngle =
              pid === vid && s.phase === "aim"
                ? curAngle
                : (s.liveAngles?.[pid] ?? (idx === 0 ? 45 : 135));
            const barrelRad = (drawAngle * Math.PI) / 180;

            ctx.save();
            ctx.translate(tx, ty);

            // Turn Spotlight Aura
            if (isTurn) {
              const pulseR = 26 + Math.sin(timeMs * 0.005) * 3;
              ctx.beginPath();
              ctx.arc(0, -10, pulseR, 0, Math.PI * 2);
              ctx.strokeStyle = "rgba(253, 224, 71, 0.5)";
              ctx.lineWidth = 1.8;
              ctx.stroke();
            }

            // Wind Pennant Flag
            ctx.strokeStyle = "#94A3B8";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-13, -15);
            ctx.lineTo(-13, -34);
            ctx.stroke();
            if ((s.windDirection ?? 0) !== 0) {
              const wave = Math.sin(timeMs * 0.012 + idx) * 1.8;
              ctx.fillStyle = "#FDE047";
              ctx.beginPath();
              ctx.moveTo(-13, -34);
              ctx.lineTo(-13 + (s.windDirection ?? 1) * 12, -30 + wave);
              ctx.lineTo(-13, -25);
              ctx.closePath();
              ctx.fill();
            }

            // Barrel stays true to world angle
            const bx2 = Math.cos(barrelRad) * 26;
            const by2 = -12 - Math.sin(barrelRad) * 26;
            ctx.beginPath();
            ctx.moveTo(0, -12);
            ctx.lineTo(bx2, by2);
            ctx.strokeStyle = "#E2E8F0";
            ctx.lineWidth = 5.5;
            ctx.lineCap = "round";
            ctx.stroke();
            // Muzzle tip cap
            ctx.beginPath();
            ctx.arc(bx2, by2, 3, 0, Math.PI * 2);
            ctx.fillStyle = bodyColor;
            ctx.fill();

            // Slope-tilted Hull & Treads
            ctx.rotate(slopeAngle);
            // Treads casing
            ctx.fillStyle = "#0F172A";
            ctx.strokeStyle = bodyColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-19, -7, 38, 9, 4.5);
            ctx.fill();
            ctx.stroke();

            // 4 Bogie wheels
            for (const wx of [-12, -4, 4, 12]) {
              ctx.beginPath();
              ctx.arc(wx, -2.5, 2.3, 0, Math.PI * 2);
              ctx.fillStyle = "#CBD5E1";
              ctx.fill();
            }

            // Armored Hull & Cupola Dome
            ctx.fillStyle = bodyColor;
            ctx.beginPath();
            ctx.roundRect(-15, -15, 30, 9, 4);
            ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.28)";
            ctx.fillRect(-11, -13.5, 22, 2.2);

            ctx.fillStyle = bodyColor;
            ctx.beginPath();
            ctx.arc(0, -15, 8.5, Math.PI, 0);
            ctx.fill();

            ctx.restore();

            if (s.muddiedPlayers?.[pid] || s.buriedPlayers?.[pid]) {
              ctx.save();
              ctx.font = "900 10px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.fillStyle = s.muddiedPlayers?.[pid] ? "#F59E0B" : "#FBBF24";
              ctx.fillText(
                s.muddiedPlayers?.[pid] ? "MUDDY (-20%)" : "BURIED",
                tx,
                ty - 42
              );
              ctx.restore();
            }
          });

          // 6. Active Projectiles: Rocket Fire Plume, Laser Beam & Ribbon Exhaust Trail
          if (anim.active) {
            const visiblePts = anim.points.filter(
              (pt) => pt.step <= anim.step && pt.step >= anim.step - 38
            );
            if (anim.weaponId === "laser_beam" && anim.points.length > 0 && anim.step < 24) {
              const lastPt = anim.points[anim.points.length - 1]!;
              ctx.save();
              ctx.strokeStyle = "#EC4899";
              ctx.globalAlpha = Math.max(0.25, 1 - anim.step / 24);
              ctx.lineWidth = 8;
              ctx.beginPath();
              ctx.moveTo(anim.startX ?? lastPt.x, anim.startY ?? lastPt.y);
              ctx.lineTo(lastPt.x, lastPt.y);
              ctx.stroke();
              ctx.strokeStyle = "#FDF2F8";
              ctx.lineWidth = 2.5;
              ctx.stroke();
              ctx.restore();
            }
            if (visiblePts.length >= 2) {
              for (let i = 1; i < visiblePts.length; i++) {
                const pPrev = visiblePts[i - 1]!;
                const pCur = visiblePts[i]!;
                const progress = i / visiblePts.length;
                ctx.beginPath();
                ctx.moveTo(pPrev.x, pPrev.y);
                ctx.lineTo(pCur.x, pCur.y);
                ctx.strokeStyle = i > visiblePts.length - 5 ? "#FB923C" : pCur.color;
                ctx.globalAlpha = Math.min(0.95, progress * 0.92);
                ctx.lineWidth = Math.max(2, progress * 6);
                ctx.lineCap = "round";
                ctx.stroke();
              }
            }
            if (visiblePts.length >= 1) {
              const head = visiblePts[visiblePts.length - 1]!;
              const neck = visiblePts[Math.max(0, visiblePts.length - 2)]!;
              const heading = Math.atan2(head.y - neck.y, head.x - neck.x);

              // Continuous fiery ember trail sparks behind flying shell
              if (anim.points.some((p) => p.step > anim.step)) {
                anim.particles.push({
                  x: head.x - Math.cos(heading) * 6,
                  y: head.y - Math.sin(heading) * 6,
                  vx: (Math.random() - 0.5) * 1.1,
                  vy: -0.2 + Math.random() * 0.7,
                  gravity: 0.04,
                  life: 14,
                  maxLife: 14,
                  color: Math.random() < 0.5 ? "#F97316" : "#FDE047",
                  size: 2.2 + Math.random() * 2.2
                });
              }

              ctx.save();
              ctx.globalAlpha = 1;
              ctx.translate(head.x, head.y);
              ctx.rotate(heading);
              // Fiery flame aura
              ctx.fillStyle = "#F97316";
              ctx.globalAlpha = 0.55;
              ctx.beginPath();
              ctx.arc(-4, 0, 9.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = head.color;
              ctx.globalAlpha = 0.4;
              ctx.beginPath();
              ctx.arc(0, 0, 11, 0, Math.PI * 2);
              ctx.fill();
              // Warhead teardrop + flame tail
              ctx.globalAlpha = 1;
              ctx.fillStyle = "#FFFBEB";
              ctx.beginPath();
              ctx.ellipse(0, 0, 6.5, 3.6, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            ctx.globalAlpha = 1;
          }

          // 7. Flash Orbs, Shockwaves, Particles & Damage Floating Badges
          anim.flashes = anim.flashes.filter((fl) => fl.life > 0);
          for (const fl of anim.flashes) {
            fl.life -= 1;
            const t = fl.life / fl.maxLife;
            ctx.save();
            ctx.globalAlpha = t * 0.9;
            ctx.fillStyle = fl.color;
            ctx.beginPath();
            ctx.arc(fl.x, fl.y, fl.radius * (1.2 - t * 0.4), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          anim.shockwaves = anim.shockwaves.filter((sw) => sw.alpha > 0.05);
          for (const sw of anim.shockwaves) {
            sw.radius += (sw.maxRadius - sw.radius) * 0.2;
            sw.alpha *= 0.89;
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
            p.vy += p.gravity;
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
            f.y -= 0.65;
            f.life -= 1;
            ctx.globalAlpha = Math.min(1, f.life / 18);
            ctx.font = "900 18px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.strokeStyle = "#0F172A";
            ctx.lineWidth = 4;
            ctx.strokeText(f.text, f.x, f.y);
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
    const tx = displayTankXRef.current[viewerId] ?? state.tankX[viewerId] ?? 120;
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
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-x-hidden overflow-y-auto bg-[#040814]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-1.5 px-2 py-1.5 sm:px-4">
        {/* Compact Command HUD Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-400/20 bg-slate-950/85 px-3 py-1.5 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            {state.playerOrder.map((pid, idx) => {
              const pl = players.find((p) => p.id === pid);
              const isTurn = state.currentTurnId === pid && state.phase !== "match_over";
              return (
                <div
                  key={pid}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 transition ${
                    isTurn
                      ? "border-amber-400 bg-slate-800/95 shadow-[0_0_12px_rgba(251,191,36,0.25)]"
                      : "border-white/10 bg-slate-900/75"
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
                    <p className="text-[11px] font-black text-white">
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
            <div className="rounded-xl border border-cyan-400/35 bg-cyan-950/60 px-3 py-1 text-center">
              <p className="text-[9px] font-black uppercase tracking-wider text-cyan-300">
                {state.config?.mode === "moon_low_g"
                  ? "🌙 Low-G"
                  : state.config?.mode === "heavy_metal"
                    ? "💥 Heavy"
                    : state.config?.mode === "sniper_duel"
                      ? "🎯 Sniper"
                      : state.config?.mode === "chaos_all_in"
                        ? "⚡ All-In"
                        : "🚀 Classic"}{" "}
                · V{state.volleyNumber}/{state.totalVolleys}
                {isFinal2x ? " · 2×" : ""}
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

        {/* Status / Event Ticker */}
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-1 text-center text-[11px] font-bold text-cyan-200">
          <span>{state.lastEvent}</span>
          {isBuried && (
            <span className="rounded-lg bg-amber-500/25 px-2 py-0.5 text-[10px] font-black text-amber-300">
              ⚠ BURIED (-20% power · Drive or Dig!)
            </span>
          )}
          {isFinal2x && (
            <span className="rounded-lg bg-rose-500/25 px-2 py-0.5 text-[10px] font-black text-rose-300">
              ⚡ FINAL VOLLEY 2× DAMAGE!
            </span>
          )}
        </div>

        {/* Battlefield Canvas */}
        <div className="relative overflow-hidden rounded-2xl border border-cyan-400/30 bg-slate-950 shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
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
            className="block aspect-[800/450] max-h-[42vh] sm:max-h-[46vh] w-full touch-none select-none object-contain"
          />

          {/* Weapon Draft Overlay */}
          {state.phase === "draft" && (
            <div className="absolute inset-0 flex flex-col justify-center bg-slate-950/90 p-3 backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-black text-amber-300">
                  {isMyTurn
                    ? `${state.config.draftMode === "snake" ? "Snake" : "Alternating"} Draft: Pick Weapon (${(state.myArsenal ?? []).length}/${state.totalVolleys})`
                    : "Opponent is drafting a weapon..."}
                </h3>
                <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300">
                  {state.draftPool.length} left
                </span>
              </div>
              <div className="grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
                {(state.draftPool ?? []).map((wId) => {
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
                          ? "cursor-pointer border-cyan-400/50 bg-slate-800/95 hover:border-amber-300 active:scale-95"
                          : "cursor-default border-slate-700 bg-slate-900/80 opacity-60"
                      }`}
                    >
                      <PocketWeaponIcon weaponId={wId} className="mt-0.5 h-8 w-8 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-black text-white">{w.name}</span>
                          <span
                            style={{ backgroundColor: w.color }}
                            className="shrink-0 rounded px-1.5 py-0.5 text-[8.5px] font-black text-slate-950"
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

        {/* Tactical Command Cockpit */}
        {state.phase === "aim" && (
          <div className="flex flex-col gap-2 rounded-2xl border border-cyan-400/20 bg-slate-950/90 p-2.5 shadow-2xl backdrop-blur">
            {/* Arsenal Belt */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {(state.myArsenal ?? []).map((wId, idx) => {
                const w = POCKET_WEAPONS[wId];
                if (!w) return null;
                const selected = activeWeaponId === wId && (state.myArsenal ?? []).indexOf(wId) === idx;
                return (
                  <button
                    key={`${wId}-${idx}`}
                    type="button"
                    onClick={() => setSelectedWeapon(wId)}
                    className={`flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition ${
                      selected
                        ? "border-amber-300 bg-slate-800/95 ring-2 ring-amber-400/60"
                        : "border-slate-700/80 bg-slate-900/85 hover:border-slate-500"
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

            {/* 3-Pod Controls — compact grid so FIRE! stays visible on every screen */}
            <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3 md:items-center">
              {/* Angle Pod */}
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-900/90 px-2 py-1">
                <span className="w-12 text-[10px] font-black text-cyan-300">
                  ANG {angle}°
                </span>
                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => {
                    const next = Math.min(180, angle + 1);
                    setAngle(next);
                    pushThrottledAim(next, power);
                  }}
                  className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-black text-white active:scale-95"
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
                  className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-black text-white active:scale-95"
                >
                  ▶
                </button>
              </div>

              {/* Power Pod */}
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-900/90 px-2 py-1">
                <span className="w-12 text-[10px] font-black text-amber-300">
                  PWR {power}%
                </span>
                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => {
                    const next = Math.max(10, power - 2);
                    setPower(next);
                    pushThrottledAim(angle, next);
                  }}
                  className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-black text-white active:scale-95"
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
                  className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-black text-white active:scale-95"
                >
                  +
                </button>
              </div>

              {/* Smooth Tread Drive + Fire Pod */}
              <div className="col-span-2 flex items-center gap-1.5 md:col-span-1">
                <button
                  type="button"
                  disabled={!isMyTurn || isPlayingShot || myMovesLeft <= 0}
                  onClick={() => {
                    triggerHaptic(6);
                    sendGameAction({ type: "MOVE", direction: -1 });
                  }}
                  title="Drive tank left (or press A / Left Arrow)"
                  className="rounded-xl border border-emerald-400/40 bg-emerald-950/85 px-2.5 py-1.5 text-xs font-black text-emerald-200 transition active:scale-95 disabled:opacity-35"
                >
                  ◀ Drive
                </button>
                <span className="min-w-[40px] text-center text-[10px] font-black text-emerald-300">
                  ⛽ {myMovesLeft}/{MAX_MOVES_PER_MATCH}
                </span>
                <button
                  type="button"
                  disabled={!isMyTurn || isPlayingShot || myMovesLeft <= 0}
                  onClick={() => {
                    triggerHaptic(6);
                    sendGameAction({ type: "MOVE", direction: 1 });
                  }}
                  title="Drive tank right (or press D / Right Arrow)"
                  className="rounded-xl border border-emerald-400/40 bg-emerald-950/85 px-2.5 py-1.5 text-xs font-black text-emerald-200 transition active:scale-95 disabled:opacity-35"
                >
                  Drive ▶
                </button>
                <button
                  type="button"
                  disabled={!isMyTurn || isPlayingShot || !activeWeaponId}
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
                  className="flex-1 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 py-1.5 text-sm font-black uppercase tracking-wider text-slate-950 shadow-[0_0_16px_rgba(249,115,22,0.45)] transition active:scale-95 disabled:opacity-40"
                >
                  {isPlayingShot ? "🔥 FIRING..." : "🔥 FIRE!"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Post-Match Highlights */}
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
        open={state.phase === "match_over" && !isPlayingShot && !replayingHighlight}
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
