import { useEffect, useMemo, useRef, useState } from "react";
import type { Player } from "@shared/engine";
import type { ClientMessage } from "@shared/protocol";
import {
  DT,
  GRAVITY,
  POCKET_WEAPONS,
  simulateWeaponShot,
  type ProjectileTracePoint,
  type TimedImpactEvent,
  type TimedSpecialCue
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
import {
  playWeaponImpactSound,
  playWeaponLaunchSound,
  playWeaponSpecialCue
} from "../utils/tankSounds";
import { ArenaBackground } from "../components/gameplay/shared/ArenaBackground";
import {
  GamePlayerAvatar,
  resolveAvatarVoiceState
} from "../components/gameplay/shared/GamePlayerAvatar";
import { GameResultModal } from "../components/gameplay/shared/GameResultModal";
import { TurnTimer } from "../components/gameplay/shared/TurnTimer";
import { resolvePlayerAvatarUrl } from "../components/gameplay/shared/avatarMap";
import { PocketWeaponIcon } from "./PocketTanksWeaponIcon";
import {
  drawBiomeBackdropExtras,
  drawBiomeBasinLiquid,
  drawBiomeSurfaceProps,
  resolveTerrainBiome,
  type TerrainBiomeTheme
} from "./tankTerrainBiomes";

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
    skyTop: "#1E1B4B",
    skyMid: "#5B21B6",
    skyBottom: "#F97316",
    ridgeFar: "#312E81",
    terrainTop: "#9A3412",
    terrainMid: "#581C0C",
    terrainBottom: "#1E1B4B",
    terrainCrust: "#22C55E",
    terrainStroke: "#4ADE80",
    p1Tank: "#38BDF8",
    p2Tank: "#F43F5E"
  },
  "violet-lounge": {
    skyTop: "#0D061E",
    skyMid: "#3B0764",
    skyBottom: "#C026D3",
    ridgeFar: "#25104B",
    terrainTop: "#581C87",
    terrainMid: "#2E1065",
    terrainBottom: "#0C0519",
    terrainCrust: "#A855F7",
    terrainStroke: "#E879F9",
    p1Tank: "#38BDF8",
    p2Tank: "#FDE047"
  },
  "emerald-jade": {
    skyTop: "#022C22",
    skyMid: "#065F46",
    skyBottom: "#10B981",
    ridgeFar: "#064E3B",
    terrainTop: "#14532D",
    terrainMid: "#052E16",
    terrainBottom: "#02110B",
    terrainCrust: "#22C55E",
    terrainStroke: "#86EFAC",
    p1Tank: "#34D399",
    p2Tank: "#FB923C"
  },
  "sunset-rose": {
    skyTop: "#1E071B",
    skyMid: "#831843",
    skyBottom: "#F97316",
    ridgeFar: "#4C0519",
    terrainTop: "#7F1D1D",
    terrainMid: "#450A0A",
    terrainBottom: "#18050A",
    terrainCrust: "#FB7185",
    terrainStroke: "#FDA4AF",
    p1Tank: "#FBBF24",
    p2Tank: "#38BDF8"
  },
  "sky-dream": {
    skyTop: "#0C4A6E",
    skyMid: "#0284C7",
    skyBottom: "#7DD3FC",
    ridgeFar: "#075985",
    terrainTop: "#78350F",
    terrainMid: "#451A03",
    terrainBottom: "#1C1917",
    terrainCrust: "#22C55E",
    terrainStroke: "#86EFAC",
    p1Tank: "#FDE047",
    p2Tank: "#FB7185"
  },
  "frosted-pearl": {
    skyTop: "#0F172A",
    skyMid: "#1E293B",
    skyBottom: "#475569",
    ridgeFar: "#334155",
    terrainTop: "#334155",
    terrainMid: "#1E293B",
    terrainBottom: "#090E1A",
    terrainCrust: "#38BDF8",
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

interface MushroomCloud {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  scale: number;
  color: string;
}

interface AnimPlayback {
  active: boolean;
  step: number;
  impactEndStep: number;
  maxStep: number;
  shake: number;
  shooterId?: string;
  weaponId?: PocketWeaponId;
  summaryText?: string;
  summaryColor?: string;
  startX?: number;
  startY?: number;
  points: ProjectileTracePoint[];
  timedImpacts: TimedImpactEvent[];
  timedCues: TimedSpecialCue[];
  firedImpacts: Set<number>;
  firedCues: Set<number>;
  tankXs: Record<string, number>;
  tankXsAfter: Record<string, number>;
  particles: Particle[];
  shockwaves: Shockwave[];
  flashes: FlashOrb[];
  floats: FloatText[];
  mushrooms: MushroomCloud[];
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
  const biome = resolveTerrainBiome(state.config);
  const palette: ArenaPalette & { biome: TerrainBiomeTheme } = {
    ...(ARENA_PALETTES[boardThemeId] ?? ARENA_PALETTES["cyber-cyan"]),
    skyTop: biome.skyTop,
    skyMid: biome.skyMid,
    skyBottom: biome.skyBottom,
    ridgeFar: biome.ridgeFar,
    terrainTop: biome.terrainTop,
    terrainMid: biome.terrainMid,
    terrainBottom: biome.terrainBottom,
    terrainCrust: biome.terrainCrust,
    terrainStroke: biome.terrainStroke,
    p1Tank: biome.p1Tank,
    p2Tank: biome.p2Tank,
    biome
  };

  const [angle, setAngle] = useState<number>(state.myLastAngle ?? 45);
  const [power, setPower] = useState<number>(state.myLastPower ?? 64);
  const [selectedWeapon, setSelectedWeapon] = useState<PocketWeaponId | null>(
    state.myArsenal?.[0] ?? null
  );
  const [isDraggingAim, setIsDraggingAim] = useState(false);
  const [isPlayingShot, setIsPlayingShot] = useState(false);
  const [showWeaponDrawer, setShowWeaponDrawer] = useState(false);
  const [replayingHighlight, setReplayingHighlight] = useState(false);
  const replayingHighlightRef = useRef<boolean>(false);
  const lastMineBlastSeqRef = useRef<number>(state.lastMineBlast?.seq ?? 0);
  const lastMoveSoundAtRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);
  const matchOverSoundPlayedRef = useRef<boolean>(state.phase === "match_over");
  const [showAimHud, setShowAimHud] = useState(true);
  const aimHudTimerRef = useRef<number | null>(null);

  const pulseAimHud = () => {
    setShowAimHud(true);
    if (aimHudTimerRef.current !== null) {
      window.clearTimeout(aimHudTimerRef.current);
    }
    aimHudTimerRef.current = window.setTimeout(() => {
      setShowAimHud(false);
      aimHudTimerRef.current = null;
    }, 2000);
  };

  useEffect(() => {
    return () => {
      if (aimHudTimerRef.current !== null) {
        window.clearTimeout(aimHudTimerRef.current);
      }
    };
  }, []);

  const arenaContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef({
    w: POCKET_TERRAIN_WIDTH,
    h: POCKET_TERRAIN_HEIGHT,
    dpr: 1,
    scaleX: 1,
    scaleY: 1,
    offsetX: 0,
    offsetY: 0
  });
  const displayTerrainRef = useRef<number[]>([...state.terrain]);
  const displayTankXRef = useRef<Record<string, number>>({ ...state.tankX });
  const wheelPhaseRef = useRef<Record<string, number>>({});
  const lastServerTankXRef = useRef<Record<string, number>>({ ...state.tankX });
  const lastSeenSeqRef = useRef<number>(state.lastShotReplay?.seq ?? 0);
  const prevPhaseRef = useRef<PocketTanksPublicState["phase"]>(state.phase);
  const lastAimSentAtRef = useRef<number>(0);
  const lastSliderHapticAtRef = useRef<number>(0);

  const animRef = useRef<AnimPlayback>({
    active: false,
    step: 0,
    impactEndStep: 0,
    maxStep: 0,
    shake: 0,
    points: [],
    timedImpacts: [],
    timedCues: [],
    firedImpacts: new Set(),
    firedCues: new Set(),
    tankXs: { ...state.tankX },
    tankXsAfter: { ...state.tankX },
    particles: [],
    shockwaves: [],
    flashes: [],
    floats: [],
    mushrooms: []
  });

  const [shotOutcomeBanner, setShotOutcomeBanner] = useState<{
    text: string;
    color: string;
  } | null>(null);

  const latestRef = useRef({
    state,
    viewerId,
    angle,
    power,
    selectedWeapon,
    palette,
    showAimHud
  });
  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.currentTurnId === viewerId;
  const activeWeaponId: PocketWeaponId | null = useMemo(() => {
    const arsenal = state.myArsenal ?? [];
    if (selectedWeapon && arsenal.includes(selectedWeapon)) return selectedWeapon;
    return arsenal[0] ?? null;
  }, [selectedWeapon, state.myArsenal]);
  latestRef.current = {
    state,
    viewerId,
    angle,
    power,
    selectedWeapon: activeWeaponId,
    palette,
    showAimHud
  };

  useEffect(() => {
    setAngle(state.myLastAngle);
    setPower(state.myLastPower);
  }, [state.playerOrder.join("|")]);

  useEffect(() => {
    pulseAimHud();
  }, [state.lastEvent, state.volleyNumber, state.currentTurnId]);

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
    const impactEndStep = Math.max(maxPointStep, maxImpactStep);
    // Crisp ~0.83s post-impact aftermath hold (under 1.5s limit) before switching turn controls
    const maxStep = impactEndStep + 62;

    const wName = POCKET_WEAPONS[replay.weaponId]?.name ?? "Shell";
    const summaryText =
      replay.buryBonus > 0
        ? `⛏️ ${wName}: BURIED RIVAL (+${replay.buryBonus})`
        : replay.lastHitTotalDamage > 0
          ? `💥 ${wName}: +${replay.lastHitTotalDamage} DMG!`
          : replay.selfDamage > 0
            ? `💣 ${wName}: Self-Hit (-${replay.selfDamage})`
            : `💨 ${wName} Missed`;
    const summaryColor =
      replay.lastHitTotalDamage > 0 || replay.buryBonus > 0
        ? "#FDE047"
        : replay.selfDamage > 0
          ? "#FB7185"
          : "#CBD5E1";

    playWeaponLaunchSound(replay.weaponId);
    triggerHaptic(12);
    setShowWeaponDrawer(false);
    setShotOutcomeBanner(null);
    setIsPlayingShot(true);

    // Muzzle blast particles on launch
    const launchRad = (replay.angle * Math.PI) / 180;
    const muzzleX = replay.startX + Math.cos(launchRad) * 28;
    const muzzleY = replay.startY - Math.sin(launchRad) * 28;
    const launchParticles: Particle[] = [];
    for (let m = 0; m < 10; m++) {
      const spread = (Math.random() - 0.5) * 0.65;
      const spd = 1.6 + Math.random() * 2.8;
      launchParticles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(launchRad + spread) * spd,
        vy: -Math.sin(launchRad + spread) * spd,
        gravity: 0.03,
        life: 16 + Math.floor(Math.random() * 8),
        maxLife: 24,
        color: m < 4 ? "#FEF08A" : m < 7 ? "#F97316" : "rgba(148,163,184,0.65)",
        size: m < 4 ? 3.2 : 4.2
      });
    }

    animRef.current = {
      active: true,
      step: 0,
      impactEndStep,
      maxStep,
      shake: 3.2,
      shooterId: replay.shooterId,
      weaponId: replay.weaponId,
      summaryText,
      summaryColor,
      startX: replay.startX,
      startY: replay.startY,
      points: sim.points,
      timedImpacts: sim.timedImpacts,
      timedCues: sim.timedCues ?? [],
      firedImpacts: new Set(),
      firedCues: new Set(),
      tankXs: { ...replay.tankXsBefore },
      tankXsAfter: { ...(replay.tankXsAfter ?? sim.tankXAfter) },
      particles: launchParticles,
      shockwaves: [],
      flashes: [
        {
          x: muzzleX,
          y: muzzleY,
          radius: 15,
          life: 8,
          maxLife: 8,
          color: POCKET_WEAPONS[replay.weaponId]?.color ?? "#FEF08A"
        }
      ],
      floats: [],
      mushrooms: []
    };
  };

  useEffect(() => {
    const replay = state.lastShotReplay;
    const isFreshRematch =
      !replay &&
      (lastSeenSeqRef.current > 0 ||
        (prevPhaseRef.current === "match_over" && state.phase !== "match_over"));
    prevPhaseRef.current = state.phase;

    if (!replay) {
      if (isFreshRematch) {
        // Fresh match / Rematch: reset replay cursor & animation state completely
        lastSeenSeqRef.current = 0;
        animRef.current.active = false;
        animRef.current.particles = [];
        animRef.current.shockwaves = [];
        animRef.current.flashes = [];
        animRef.current.floats = [];
        animRef.current.mushrooms = [];
        displayTankXRef.current = { ...state.tankX };
        lastServerTankXRef.current = { ...state.tankX };
        setShotOutcomeBanner(null);
        setIsPlayingShot(false);
        setReplayingHighlight(false);
        setShowWeaponDrawer(false);
        setAngle(state.myLastAngle ?? 45);
        setPower(state.myLastPower ?? 64);
        setSelectedWeapon(state.myArsenal?.[0] ?? null);
      }
      if (!animRef.current.active) {
        displayTerrainRef.current = [...state.terrain];
      }
      return;
    }
    if (replay.seq === lastSeenSeqRef.current) {
      if (!animRef.current.active) {
        displayTerrainRef.current = [...state.terrain];
      }
      return;
    }

    lastSeenSeqRef.current = replay.seq;
    startReplayAnimation(replay, replay.terrainBefore ?? displayTerrainRef.current);
  }, [state.lastShotReplay, state.terrain, state.phase]);

  useEffect(() => {
    if (state.phase === "match_over") {
      if (!matchOverSoundPlayedRef.current) {
        matchOverSoundPlayedRef.current = true;
        const won = state.winnerIds.includes(viewerId);
        const draw = state.winnerIds.length !== 1;
        playSound(won ? "win" : draw ? "draw" : "loss");
        triggerHaptic([15, 25, 20]);
      }
      return;
    }
    matchOverSoundPlayedRef.current = false;
    // Detect tank movement outside blast replays (human or bot MOVE)
    if (!animRef.current.active) {
      let anyMoved = false;
      for (const pid of state.playerOrder) {
        const nextX = state.tankX[pid];
        const prevX = lastServerTankXRef.current[pid];
        if (nextX !== undefined && prevX !== undefined && Math.abs(nextX - prevX) > 1) {
          anyMoved = true;
        }
        if (nextX !== undefined) {
          lastServerTankXRef.current[pid] = nextX;
        }
      }
      if (anyMoved && Date.now() - lastMoveSoundAtRef.current > 240) {
        playSound("tank_move");
      }
    } else {
      lastServerTankXRef.current = { ...state.tankX };
    }
  }, [state.phase, state.tankX, state.playerOrder, state.winnerIds, viewerId]);

  useEffect(() => {
    const blast = state.lastMineBlast;
    if (!blast || blast.seq <= lastMineBlastSeqRef.current) return;
    lastMineBlastSeqRef.current = blast.seq;
    playWeaponImpactSound("spider_mine", "crater", true, blast.radius);
    triggerHaptic([35, 25, 65]);
    const anim = animRef.current;
    anim.shake = Math.min(14, anim.shake + 7.5);
    anim.flashes.push({
      x: blast.x,
      y: blast.y,
      radius: blast.radius * 1.25,
      life: 16,
      maxLife: 16,
      color: "#E879F9"
    });
    anim.shockwaves.push({
      x: blast.x,
      y: blast.y,
      radius: 4,
      maxRadius: blast.radius * 1.85,
      color: "#E879F9",
      alpha: 0.95
    });
    anim.floats.push({
      x: blast.x,
      y: blast.y - 24,
      text: `+${blast.damage} MINE!`,
      life: 58,
      color: "#F0ABFC"
    });
    for (let k = 0; k < 20; k++) {
      const a = (Math.PI * 2 * k) / 20 + Math.random() * 0.3;
      const spd = 1.5 + Math.random() * 4.2;
      anim.particles.push({
        x: blast.x,
        y: blast.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 2,
        gravity: 0.13,
        life: 30,
        maxLife: 30,
        color: k % 2 === 0 ? "#E879F9" : "#FDE047",
        size: 2.8 + Math.random() * 2.4
      });
    }
  }, [state.lastMineBlast]);

  // Keyboard Movement & Aim
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isMyTurn || isPlayingShot || state.phase !== "aim") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        if ((state.movesRemaining?.[viewerId] ?? 0) > 0) {
          e.preventDefault();
          lastMoveSoundAtRef.current = Date.now();
          playSound("tank_move");
          triggerHaptic(6);
          sendGameAction({ type: "MOVE", direction: -1 });
        }
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        if ((state.movesRemaining?.[viewerId] ?? 0) > 0) {
          e.preventDefault();
          lastMoveSoundAtRef.current = Date.now();
          playSound("tank_move");
          triggerHaptic(6);
          sendGameAction({ type: "MOVE", direction: 1 });
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setAngle((a) => {
          const next = Math.min(180, a + 1);
          pulseAimHud();
          pushThrottledAim(next, latestRef.current.power);
          return next;
        });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setAngle((a) => {
          const next = Math.max(0, a - 1);
          pulseAimHud();
          pushThrottledAim(next, latestRef.current.power);
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMyTurn, isPlayingShot, state.phase, state.movesRemaining, viewerId, sendGameAction]);

  const pushThrottledAim = (nextAngle: number, nextPower: number) => {
    if (!isMyTurn || state.phase !== "aim") return;
    const now = Date.now();
    if (now - lastAimSentAtRef.current < 160) return;
    lastAimSentAtRef.current = now;
    sendGameAction({ type: "AIM", angle: nextAngle, power: nextPower });
  };

  // Responsive ResizeObserver + DPR Canvas Backing Buffer
  useEffect(() => {
    const container = arenaContainerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const syncCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(180, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const nextBufW = Math.round(w * dpr);
      const nextBufH = Math.round(h * dpr);
      if (canvas.width !== nextBufW || canvas.height !== nextBufH) {
        canvas.width = nextBufW;
        canvas.height = nextBufH;
      }

      const scaleW = w / POCKET_TERRAIN_WIDTH;
      const scaleH = h / POCKET_TERRAIN_HEIGHT;
      let scaleX = scaleW;
      let scaleY = scaleW;
      let offsetX = 0;
      let offsetY = 0;

      if (scaleW <= scaleH) {
        // Portrait or tall container: anchor battlefield ground cleanly to bottom edge, expand sky above
        scaleX = scaleW;
        scaleY = scaleW;
        offsetX = 0;
        offsetY = h - POCKET_TERRAIN_HEIGHT * scaleY;
      } else {
        // Wide landscape container: restore FULL 0..450 sky height AND span full edge-to-edge width
        scaleX = scaleW;
        scaleY = scaleH;
        offsetX = 0;
        offsetY = 0;
      }

      viewportRef.current = { w, h, dpr, scaleX, scaleY, offsetX, offsetY };
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(container);
    window.addEventListener("resize", syncCanvasSize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncCanvasSize);
    };
  }, []);

  // 60fps Canvas Render Loop
  useEffect(() => {
    let rafId = 0;

    const renderFrame = (timeMs: number) => {
      const rawDt = lastFrameTimeRef.current ? timeMs - lastFrameTimeRef.current : 16.667;
      lastFrameTimeRef.current = timeMs;
      const dt60 = Math.min(2.4, Math.max(0.25, rawDt / 16.667));
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const { state: s, viewerId: vid, angle: curAngle, power: curPower, selectedWeapon: selW, palette: pal, showAimHud: aimHudVisible } =
            latestRef.current;
          const anim = animRef.current;
          const terr = displayTerrainRef.current;

          // Smooth tank drive interpolation + spinning wheel phase + exhaust + dirt kick
          const movingDeltas: Record<string, number> = {};
          s.playerOrder.forEach((pid) => {
            const targetX = anim.active
              ? (anim.tankXs[pid] ?? s.tankX[pid] ?? 120)
              : (s.tankX[pid] ?? 120);
            const prevX = displayTankXRef.current[pid] ?? targetX;
            const delta = targetX - prevX;
            if (Math.abs(delta) > 0.35) {
              const speed = Math.min(2.6, Math.max(0.95, Math.abs(delta) * 0.16));
              const moveStep = Math.sign(delta) * Math.min(Math.abs(delta), speed);
              const stepX = prevX + moveStep;
              displayTankXRef.current[pid] = stepX;
              movingDeltas[pid] = moveStep;
              wheelPhaseRef.current[pid] = (wheelPhaseRef.current[pid] ?? 0) + moveStep * 0.34;
              const gy = terr[Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(stepX)))] ?? 320;
              // Rear tread dirt kickup
              if (Math.random() < 0.72) {
                anim.particles.push({
                  x: stepX - Math.sign(moveStep) * 18,
                  y: gy - 1,
                  vx: -Math.sign(moveStep) * (0.6 + Math.random() * 1.5),
                  vy: -0.7 - Math.random() * 1.2,
                  gravity: 0.08,
                  life: 22,
                  maxLife: 22,
                  color: Math.random() < 0.5 ? pal.terrainTop : "rgba(226, 232, 240, 0.7)",
                  size: 2.2 + Math.random() * 2.4
                });
              }
              // Diesel exhaust smoke puff
              if (Math.random() < 0.55) {
                anim.particles.push({
                  x: stepX - Math.sign(moveStep) * 14,
                  y: gy - 20,
                  vx: -Math.sign(moveStep) * (0.3 + Math.random() * 0.5),
                  vy: -0.8 - Math.random() * 0.6,
                  gravity: -0.015,
                  life: 26,
                  maxLife: 26,
                  color: "rgba(100, 116, 139, 0.55)",
                  size: 3.4 + Math.random() * 3.0
                });
              }
            } else {
              displayTankXRef.current[pid] = targetX;
              movingDeltas[pid] = 0;
            }
          });

          // Smooth shot replay stepping + <= 0.85s post-impact aftermath hold
          if (anim.active) {
            const prevStep = anim.step;
            anim.step += 1.25 * dt60;

            // Mid-flight special weapon cues (splits, bounces, burrows, drills, hops, mines)
            anim.timedCues.forEach((cEvt, idx) => {
              if (!anim.firedCues.has(idx) && anim.step >= cEvt.step) {
                anim.firedCues.add(idx);
                playWeaponSpecialCue(cEvt.cue);
                if (cEvt.cue === "bounce" || cEvt.cue === "hopper") {
                  anim.shockwaves.push({
                    x: cEvt.x,
                    y: cEvt.y,
                    radius: 4,
                    maxRadius: 24,
                    color: cEvt.color ?? "#34D399",
                    alpha: 0.9
                  });
                } else if (cEvt.cue === "split") {
                  anim.flashes.push({
                    x: cEvt.x,
                    y: cEvt.y,
                    radius: 22,
                    life: 10,
                    maxLife: 10,
                    color: cEvt.color ?? "#FDE047"
                  });
                } else if (cEvt.cue === "freeze" || cEvt.cue === "vortex" || cEvt.cue === "sonic" || cEvt.cue === "lightning") {
                  anim.shockwaves.push({
                    x: cEvt.x,
                    y: cEvt.y,
                    radius: 6,
                    maxRadius: cEvt.cue === "lightning" ? 50 : 38,
                    color: cEvt.color ?? "#38BDF8",
                    alpha: 0.95
                  });
                  anim.flashes.push({
                    x: cEvt.x,
                    y: cEvt.y,
                    radius: 26,
                    life: 14,
                    maxLife: 14,
                    color: cEvt.color ?? "#E0F2FE"
                  });
                } else if (cEvt.cue === "burrow" || cEvt.cue === "drill") {
                  for (let d = 0; d < 12; d++) {
                    anim.particles.push({
                      x: cEvt.x + (Math.random() - 0.5) * 10,
                      y: cEvt.y,
                      vx: (Math.random() - 0.5) * 3.2,
                      vy: -1.6 - Math.random() * 2.6,
                      gravity: 0.14,
                      life: 24,
                      maxLife: 24,
                      color: d % 2 === 0 ? pal.terrainTop : "#FBBF24",
                      size: 2.5 + Math.random() * 2.5
                    });
                  }
                }
              }
            });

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
                anim.shake = Math.min(14, anim.shake + (imp.radius > 44 ? 12 : imp.radius > 30 ? 7.5 : 4.2));
                if (imp.mode === "crater" && Object.keys(anim.tankXsAfter).length > 0) {
                  anim.tankXs = { ...anim.tankXsAfter };
                }
                anim.flashes.push({
                  x: imp.x,
                  y: imp.y,
                  radius: imp.radius * 1.05,
                  life: 14,
                  maxLife: 14,
                  color:
                    imp.mode === "mud"
                      ? "#92400E"
                      : imp.mode === "dirt"
                        ? "#FBBF24"
                        : anim.weaponId === "mega_nuke"
                          ? "#FFFFFF"
                          : anim.weaponId === "acid_rain"
                            ? "#BEF264"
                            : "#FFFBEB"
                });
                anim.shockwaves.push({
                  x: imp.x,
                  y: imp.y,
                  radius: 6,
                  maxRadius: imp.radius * (anim.weaponId === "mega_nuke" || anim.weaponId === "thermobaric" ? 2.1 : 1.75),
                  color: imp.color,
                  alpha: 1
                });
                if (anim.weaponId === "mega_nuke" || anim.weaponId === "thermobaric" || anim.weaponId === "big_bertha") {
                  anim.shockwaves.push({
                    x: imp.x,
                    y: imp.y,
                    radius: 2,
                    maxRadius: imp.radius * 1.35,
                    color: "#FFFBEB",
                    alpha: 0.95
                  });
                  anim.mushrooms.push({
                    x: imp.x,
                    y: imp.y,
                    life: 96,
                    maxLife: 96,
                    scale: Math.max(0.85, imp.radius / 42),
                    color: imp.color
                  });
                }
                // Fireball embers / Mud globs / Acid spray / Electric sparks
                const emberCount = imp.mode === "dirt" || imp.mode === "mud" ? 22 : imp.radius > 40 ? 38 : 26;
                for (let k = 0; k < emberCount; k++) {
                  const a = (Math.PI * 2 * k) / emberCount + Math.random() * 0.35;
                  const spd = 1.6 + Math.random() * (imp.radius > 40 ? 6.6 : 5.0);
                  anim.particles.push({
                    x: imp.x,
                    y: imp.y,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd - 2.0,
                    gravity: anim.weaponId === "plasma_orb" || anim.weaponId === "laser_beam" ? 0.04 : 0.14,
                    life: 32 + Math.floor(Math.random() * 16),
                    maxLife: 48,
                    color:
                      imp.mode === "mud"
                        ? k % 2 === 0 ? "#78350F" : "#451A03"
                        : imp.mode === "dirt"
                          ? k % 2 === 0 ? "#D97706" : "#92400E"
                          : anim.weaponId === "acid_rain"
                            ? k % 2 === 0 ? "#84CC16" : "#ECFCCB"
                            : k % 3 === 0 ? "#FFFBEB" : k % 2 === 0 ? imp.color : "#EF4444",
                    size: (imp.mode === "mud" ? 3.4 : 2.5) + Math.random() * 3.4
                  });
                }
                // Rising dark smoke clouds
                for (let sm = 0; sm < 9; sm++) {
                  anim.particles.push({
                    x: imp.x + (Math.random() - 0.5) * imp.radius * 0.65,
                    y: imp.y + (Math.random() - 0.5) * 10,
                    vx: (Math.random() - 0.5) * 0.9,
                    vy: -0.65 - Math.random() * 1.0,
                    gravity: -0.012,
                    life: 46,
                    maxLife: 46,
                    color: anim.weaponId === "acid_rain" ? "rgba(132, 204, 22, 0.5)" : "rgba(30, 41, 59, 0.7)",
                    size: 6 + Math.random() * 8
                  });
                }

                const totalHit = Object.values(imp.damageByPlayer).reduce((a, b) => a + b, 0);
                playWeaponImpactSound(anim.weaponId, imp.mode, totalHit > 0, imp.radius);
                if (totalHit > 0) {
                  anim.floats.push({
                    x: imp.x,
                    y: imp.y - 24,
                    text: `+${totalHit} DMG!`,
                    life: 64,
                    color: "#FDE047"
                  });
                  triggerHaptic([40, 30, 80]);
                } else {
                  triggerHaptic(18);
                }
              }
            });

            if (prevStep < anim.impactEndStep && anim.step >= anim.impactEndStep && anim.summaryText) {
              setShotOutcomeBanner({
                text: anim.summaryText,
                color: anim.summaryColor ?? "#F8FAFC"
              });
            }

            if (anim.step >= anim.maxStep) {
              anim.active = false;
              setIsPlayingShot(false);
              replayingHighlightRef.current = false;
              setReplayingHighlight(false);
              setShotOutcomeBanner(null);
              displayTerrainRef.current = [...s.terrain];
              if (s.phase === "aim" && s.currentTurnId === vid) {
                playSound("turn");
              }
            }
          }

          const vp = viewportRef.current;
          const activeBiome = (pal as typeof pal & { biome?: TerrainBiomeTheme }).biome ?? resolveTerrainBiome(s.config);
          ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);

          // 1. Full-Bleed Sky Gradient across ENTIRE CSS viewport (ZERO black letterboxing)
          const sky = ctx.createLinearGradient(0, 0, 0, vp.h);
          sky.addColorStop(0, pal.skyTop);
          sky.addColorStop(0.55, pal.skyMid);
          sky.addColorStop(1, pal.skyBottom);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, vp.w, vp.h);

          // Stars for Lunar/Lava skies or soft clouds for Classic/Desert/Ice skies
          if (activeBiome.showStars) {
            for (let i = 0; i < 42; i++) {
              const sx = ((i * 173 + 31) % 997) / 997 * vp.w;
              const sy = ((i * 79 + 19) % 421) / 421 * (vp.h * 0.56);
              const twinkle = 0.25 + 0.5 * Math.sin(timeMs * 0.002 + i * 1.7);
              ctx.fillStyle = `rgba(255,255,255,${twinkle.toFixed(2)})`;
              ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1.4, i % 4 === 0 ? 2 : 1.4);
            }
          } else if (activeBiome.showClouds) {
            ctx.save();
            ctx.fillStyle = activeBiome.cloudTint;
            for (let c = 0; c < 5; c++) {
              const cxRaw = ((c * 210 + timeMs * 0.012) % (vp.w + 180)) - 90;
              const cyCloud = vp.h * (0.14 + (c % 3) * 0.07);
              ctx.beginPath();
              ctx.ellipse(cxRaw, cyCloud, 56, 14, 0, 0, Math.PI * 2);
              ctx.ellipse(cxRaw - 26, cyCloud + 4, 34, 10, 0, 0, Math.PI * 2);
              ctx.ellipse(cxRaw + 28, cyCloud + 3, 38, 11, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Distant Silhouette Ridge Layer full width
          ctx.beginPath();
          ctx.moveTo(0, vp.h);
          for (let x = 0; x <= vp.w; x += 24) {
            const t = x / Math.max(1, vp.w);
            const baseRidgeY = vp.offsetY + 230 * vp.scaleY;
            const ry = baseRidgeY + Math.sin(t * 7.2) * 36 * vp.scaleY + Math.cos(t * 14.5) * 16 * vp.scaleY;
            ctx.lineTo(x, ry);
          }
          ctx.lineTo(vp.w, vp.h);
          ctx.closePath();
          ctx.fillStyle = pal.ridgeFar;
          ctx.globalAlpha = 0.55;
          ctx.fill();
          ctx.globalAlpha = 1;

          // World coordinate transform (full width + full sky; shake applied cleanly inside world space)
          ctx.save();
          ctx.translate(vp.offsetX, vp.offsetY);
          ctx.scale(vp.scaleX, vp.scaleY);

          if (anim.shake > 0.2) {
            const sx = (Math.random() - 0.5) * anim.shake;
            const sy = (Math.random() - 0.5) * anim.shake;
            ctx.translate(sx, sy);
            anim.shake *= 0.86;
          } else {
            anim.shake = 0;
          }

          // Warm Glowing Sun/Moon Orb positioned comfortably inside full sky
          const worldLeft = -vp.offsetX / vp.scaleX;
          const worldRight = (vp.w - vp.offsetX) / vp.scaleX;
          const worldBottom = (vp.h - vp.offsetY) / vp.scaleY;
          const spriteAspectFix = vp.scaleY / Math.max(0.01, vp.scaleX);
          const moonX = activeBiome.id === "desert_dunes"
            ? POCKET_TERRAIN_WIDTH * 0.62
            : Math.min(worldRight - 72, POCKET_TERRAIN_WIDTH - 150);
          const moonY = activeBiome.id === "desert_dunes"
            ? 132
            : Math.max(54, Math.min(92, -vp.offsetY / vp.scaleY + 76));

          ctx.save();
          ctx.translate(moonX, moonY);
          ctx.scale(spriteAspectFix, 1);
          const orbGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, activeBiome.id === "desert_dunes" ? 64 : 48);
          orbGrad.addColorStop(0, activeBiome.orbCore);
          orbGrad.addColorStop(0.45, activeBiome.orbOuter);
          orbGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = orbGrad;
          ctx.beginPath();
          ctx.arc(0, 0, activeBiome.id === "desert_dunes" ? 64 : 48, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = activeBiome.orbCore;
          ctx.beginPath();
          ctx.arc(0, 0, activeBiome.id === "desert_dunes" ? 28 : 21, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          drawBiomeBackdropExtras(
            ctx,
            activeBiome,
            vp.w,
            vp.h,
            worldRight,
            spriteAspectFix,
            timeMs
          );

          const sampleExtendedTerrainY = (wx: number): number => {
            if (wx < 0) {
              return (terr[0] ?? 320) + Math.sin(wx * 0.018) * 14;
            }
            if (wx >= POCKET_TERRAIN_WIDTH) {
              return (
                (terr[POCKET_TERRAIN_WIDTH - 1] ?? 320) +
                Math.sin((wx - POCKET_TERRAIN_WIDTH) * 0.018) * 14
              );
            }
            return terr[Math.round(wx)] ?? 320;
          };

          // 2. Full-Width Layered Foreground Terrain Strata (extends seamlessly edge-to-edge)
          const terrGrad = ctx.createLinearGradient(0, 120, 0, worldBottom);
          terrGrad.addColorStop(0, pal.terrainTop);
          terrGrad.addColorStop(0.45, pal.terrainMid);
          terrGrad.addColorStop(1, pal.terrainBottom);
          ctx.beginPath();
          ctx.moveTo(worldLeft, worldBottom + 10);
          for (let wx = Math.floor(worldLeft); wx <= Math.ceil(worldRight); wx += 3) {
            ctx.lineTo(wx, sampleExtendedTerrainY(wx));
          }
          ctx.lineTo(worldRight, worldBottom + 10);
          ctx.closePath();
          ctx.fillStyle = terrGrad;
          ctx.fill();

          // Crust ribbon under top edge (9px thick depth band)
          ctx.beginPath();
          let startedCrust = false;
          for (let wx = Math.floor(worldLeft); wx <= Math.ceil(worldRight); wx += 3) {
            const y = sampleExtendedTerrainY(wx) + 4;
            if (!startedCrust) {
              ctx.moveTo(wx, y);
              startedCrust = true;
            } else {
              ctx.lineTo(wx, y);
            }
          }
          ctx.strokeStyle = pal.terrainCrust;
          ctx.lineWidth = 7;
          ctx.globalAlpha = 0.48;
          ctx.stroke();
          ctx.globalAlpha = 1;

          // Top neon rim highlight
          ctx.beginPath();
          let startedRim = false;
          for (let wx = Math.floor(worldLeft); wx <= Math.ceil(worldRight); wx += 3) {
            const y = sampleExtendedTerrainY(wx);
            if (!startedRim) {
              ctx.moveTo(wx, y);
              startedRim = true;
            } else {
              ctx.lineTo(wx, y);
            }
          }
          ctx.strokeStyle = pal.terrainStroke;
          ctx.lineWidth = 2.6;
          ctx.stroke();

          // 2a. Valley Water / Lava Basin & Biome Surface Foliage / Cacti / Pines / Spikes
          drawBiomeBasinLiquid(ctx, activeBiome, terr, 358, timeMs);
          drawBiomeSurfaceProps(
            ctx,
            activeBiome,
            terr,
            s.playerOrder.map((pid) => s.tankX[pid] ?? 0),
            [],
            358,
            s.wind ?? (s.windDirection ?? 0) * 10,
            timeMs
          );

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
            const isRail = selW === "railgun";
            const isSonic = selW === "sonic_boom";
            const isPhantom = selW === "phantom_shell";
            const modeG = activeBiome.isLowG ? 0.54 : 1;
            const spd = isRail
              ? 1180
              : isLaser
                ? 1080
                : isSniper
                  ? curPower * 7.3
                  : isSonic
                    ? curPower * 6.9
                    : isPhantom
                      ? curPower * 6.5
                      : curPower * 6.3;
            const wScale =
              isSniper || isLaser || isRail || selW === "plasma_orb" || isPhantom
                ? 0
                : isSonic
                  ? 0.25
                  : 1.1;
            const gScale =
              (isLaser
                ? 0
                : isRail
                  ? 0.06
                  : isSonic
                    ? 0.45
                    : isSniper
                      ? 0.62
                      : selW === "plasma_orb" || isPhantom
                        ? 0.82
                        : 1) * modeG;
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
              ctx.save();
              ctx.setLineDash([6, 6]);
              ctx.beginPath();
              ctx.moveTo(arcPts[0]!.x, arcPts[0]!.y);
              for (let i = 1; i < arcPts.length; i++) {
                ctx.lineTo(arcPts[i]!.x, arcPts[i]!.y);
              }
              ctx.strokeStyle = "#FFFFFF";
              ctx.globalAlpha = 0.88;
              ctx.lineWidth = 2.4;
              ctx.lineCap = "round";
              ctx.stroke();
              ctx.setLineDash([]);
              const tip = arcPts[arcPts.length - 1]!;
              ctx.globalAlpha = 0.9;
              ctx.strokeStyle = weapColor;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(tip.x, tip.y, 5.5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            // Floating Angle | Power | Weapon pill (auto-hides after 2s)
            if (aimHudVisible) {
              ctx.save();
              const wLabel = selW && POCKET_WEAPONS[selW] ? ` · ${POCKET_WEAPONS[selW].name}` : "";
              const pillText = `${curAngle}°  |  ${curPower}%${wLabel}`;
              ctx.font = "900 11.5px system-ui, sans-serif";
              const tw = ctx.measureText(pillText).width + 18;
              const pxBox = Math.max(8, Math.min(POCKET_TERRAIN_WIDTH - tw - 8, myX - tw / 2));
              const pyBox = Math.max(8, myY - 62);
              ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
              ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.roundRect(pxBox, pyBox, tw, 22, 11);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#F8FAFC";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(pillText, pxBox + tw / 2, pyBox + 11.5);
              ctx.restore();
            }
          }

          // 5. Detailed Slope-Tilted Tanks + Suspension Wheels + Recoil + Animated Treads
          s.playerOrder.forEach((pid, idx) => {
            const tx = anim.active
              ? (anim.tankXs[pid] ?? s.tankX[pid] ?? 120)
              : (displayTankXRef.current[pid] ?? s.tankX[pid] ?? 120);
            const rx = Math.max(8, Math.min(POCKET_TERRAIN_WIDTH - 9, Math.round(tx)));
            const isTankBuried = Boolean(s.buriedPlayers?.[pid]);
            const isTankMuddy = Boolean(s.muddiedPlayers?.[pid]);
            const burySink = isTankBuried ? 6 : isTankMuddy ? 3 : 0;
            const moveDelta = movingDeltas[pid] ?? 0;
            const isMoving = Math.abs(moveDelta) > 0.05;
            const wPhase = wheelPhaseRef.current[pid] ?? 0;
            const suspBob = isMoving ? Math.abs(Math.sin(wPhase * 1.4)) * -1.4 : 0;
            const drivePitch = isMoving ? -Math.sign(moveDelta) * 0.045 : 0;
            const recoilDist =
              anim.active && anim.shooterId === pid && anim.step < 14
                ? Math.sin((anim.step / 14) * Math.PI) * 5.2
                : 0;
            const ty = (terr[rx] ?? 320) + burySink + suspBob;
            const slopeAngle = Math.atan2(
              (terr[Math.min(POCKET_TERRAIN_WIDTH - 1, rx + 8)] ?? ty) -
                (terr[Math.max(0, rx - 8)] ?? ty),
              16
            ) * 0.65;

            const bodyColor = idx === 0 ? pal.p1Tank : pal.p2Tank;
            const isTurn = s.phase === "aim" && s.currentTurnId === pid && !anim.active;
            const drawAngle =
              pid === vid && s.phase === "aim" && !anim.active
                ? curAngle
                : (s.liveAngles?.[pid] ?? (idx === 0 ? 45 : 135));
            const barrelRad = (drawAngle * Math.PI) / 180;

            ctx.save();
            ctx.translate(tx, ty);

            // Barrel stays true to world angle (un-skewed so barrel matches trajectory spline)
            const barrelReach = Math.max(16, 29 - recoilDist);
            const bx1 = Math.cos(barrelRad) * -recoilDist * 0.45;
            const by1 = -14 + Math.sin(barrelRad) * recoilDist * 0.45;
            const bx2 = Math.cos(barrelRad) * barrelReach;
            const by2 = -14 - Math.sin(barrelRad) * barrelReach;
            ctx.beginPath();
            ctx.moveTo(bx1, by1);
            ctx.lineTo(bx2, by2);
            ctx.strokeStyle = "#E2E8F0";
            ctx.lineWidth = 6.2;
            ctx.lineCap = "round";
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(bx2, by2, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = bodyColor;
            ctx.fill();

            // Bold 1.22x tank scale for strong battlefield presence
            ctx.scale(spriteAspectFix * 1.22, 1.22);

            // Turn Spotlight Aura
            if (isTurn) {
              const pulseR = 26 + Math.sin(timeMs * 0.005) * 3;
              ctx.beginPath();
              ctx.arc(0, -10, pulseR, 0, Math.PI * 2);
              ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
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

            // Slope-tilted + suspension-rocked Hull & Animated Treads
            ctx.rotate(slopeAngle + drivePitch);
            // Treads casing
            ctx.fillStyle = "#0F172A";
            ctx.strokeStyle = bodyColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-19, -7, 38, 9, 4.5);
            ctx.fill();
            ctx.stroke();

            // Crawling track cleats
            ctx.save();
            ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
            ctx.lineWidth = 1.3;
            ctx.setLineDash([2.5, 3.5]);
            ctx.lineDashOffset = -wPhase * 4.5;
            ctx.beginPath();
            ctx.roundRect(-17.5, -5.8, 35, 6.6, 3.3);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            // 4 Rotating Bogie wheels with spinning spokes
            for (const wx of [-12, -4, 4, 12]) {
              ctx.save();
              ctx.translate(wx, -2.5);
              ctx.rotate(wPhase);
              ctx.beginPath();
              ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
              ctx.fillStyle = "#CBD5E1";
              ctx.fill();
              ctx.strokeStyle = "#334155";
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(-2, 0);
              ctx.lineTo(2, 0);
              ctx.moveTo(0, -2);
              ctx.lineTo(0, 2);
              ctx.stroke();
              ctx.restore();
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

            // Render actual mud/dirt burial mound OVER tank treads & lower hull when buried or mired
            if (isTankBuried || isTankMuddy) {
              ctx.save();
              ctx.fillStyle = isTankMuddy ? "#78350F" : "#92400E";
              ctx.beginPath();
              ctx.arc(tx, ty + 1, 21, Math.PI, 0);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = isTankMuddy ? "#B45309" : "#D97706";
              ctx.lineWidth = 2;
              ctx.stroke();
              for (const cx of [-11, -3, 6, 13]) {
                ctx.fillStyle = isTankMuddy ? "#451A03" : "#78350F";
                ctx.beginPath();
                ctx.arc(tx + cx, ty - 4 - (Math.abs(cx) % 3), 2.5, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.font = "900 10px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.fillStyle = isTankMuddy ? "#F59E0B" : "#FBBF24";
              ctx.fillText(
                isTankMuddy ? "MUD BURIED (-20%)" : "BURIED (-20%)",
                tx,
                ty - 42
              );
              ctx.restore();
            }
          });

          // 6. Active Projectiles: Per-Shell Grouping + Unique Weapon Animations for all 50 Weapons
          if (anim.active) {
            // Sky Beam FX (Sky Laser + Orbital Ion Cannon + Railgun + Tesla Lightning)
            if (
              (anim.weaponId === "laser_beam" ||
                anim.weaponId === "ion_cannon" ||
                anim.weaponId === "railgun" ||
                anim.weaponId === "lightning_rod") &&
              anim.points.length > 0 &&
              anim.step <= anim.impactEndStep + 18
            ) {
              const lastPt = anim.points[anim.points.length - 1]!;
              ctx.save();
              const pulse = 1 + Math.sin(timeMs * 0.05) * 0.25;
              const beamSpan = Math.max(18, anim.impactEndStep + 18);
              const fade = Math.max(0.14, 1 - anim.step / beamSpan);
              if (anim.weaponId === "ion_cannon") {
                const impX = anim.timedImpacts[0]?.impact.x ?? lastPt.x;
                const impY = anim.timedImpacts[0]?.impact.y ?? lastPt.y;
                ctx.globalAlpha = fade * 0.45;
                ctx.strokeStyle = "#0EA5E9";
                ctx.lineWidth = 28 * pulse;
                ctx.beginPath();
                ctx.moveTo(impX, 0);
                ctx.lineTo(impX, impY);
                ctx.stroke();
                ctx.globalAlpha = fade;
                ctx.strokeStyle = "#38BDF8";
                ctx.lineWidth = 14 * pulse;
                ctx.stroke();
                ctx.strokeStyle = "#FFFFFF";
                ctx.lineWidth = 4.5;
                ctx.stroke();
                ctx.strokeStyle = "#BAE6FD";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(impX, impY, 22 * pulse, 0, Math.PI * 2);
                ctx.stroke();
              } else if (anim.weaponId === "lightning_rod" && anim.step >= anim.impactEndStep - 4) {
                for (const impEvt of anim.timedImpacts) {
                  const lx = impEvt.impact.x;
                  const ly = impEvt.impact.y;
                  ctx.globalAlpha = fade;
                  ctx.strokeStyle = "#A5F3FC";
                  ctx.lineWidth = 5 * pulse;
                  ctx.beginPath();
                  ctx.moveTo(lx - 10, 0);
                  ctx.lineTo(lx + 14, ly * 0.35);
                  ctx.lineTo(lx - 12, ly * 0.68);
                  ctx.lineTo(lx, ly);
                  ctx.stroke();
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 2;
                  ctx.stroke();
                }
              } else if (anim.weaponId === "railgun") {
                ctx.globalAlpha = fade * 0.45;
                ctx.strokeStyle = "#22D3EE";
                ctx.lineWidth = 13 * pulse;
                ctx.beginPath();
                ctx.moveTo(anim.startX ?? lastPt.x, anim.startY ?? lastPt.y);
                ctx.lineTo(lastPt.x, lastPt.y);
                ctx.stroke();
                ctx.globalAlpha = fade;
                ctx.strokeStyle = "#ECFEFF";
                ctx.lineWidth = 2.8;
                ctx.stroke();
              } else {
                ctx.globalAlpha = fade * 0.45;
                ctx.strokeStyle = "#EC4899";
                ctx.lineWidth = 14 * pulse;
                ctx.beginPath();
                ctx.moveTo(anim.startX ?? lastPt.x, anim.startY ?? lastPt.y);
                ctx.lineTo(lastPt.x, lastPt.y);
                ctx.stroke();
                ctx.globalAlpha = fade;
                ctx.strokeStyle = "#F472B6";
                ctx.lineWidth = 7;
                ctx.stroke();
                ctx.strokeStyle = "#FDF2F8";
                ctx.lineWidth = 2.4;
                ctx.stroke();
              }
              ctx.restore();
            }

            // Group active trace points per individual shellId so multi-shot/airburst/meteor weapons animate ALL warheads distinctly
            const byShell = new Map<number, ProjectileTracePoint[]>();
            for (const pt of anim.points) {
              if (pt.step > anim.step) continue;
              const sid = pt.shellId ?? 0;
              let list = byShell.get(sid);
              if (!list) {
                list = [];
                byShell.set(sid, list);
              }
              list.push(pt);
            }

            for (const [, allShellPts] of byShell.entries()) {
              const lastShellStep = allShellPts[allShellPts.length - 1]?.step ?? 0;
              // Skip drawing shells that finished long ago (except faint fading tail)
              if (anim.step - lastShellStep > 24) continue;
              const trailPts = allShellPts.filter((p) => p.step >= anim.step - 34);
              if (trailPts.length >= 2) {
                for (let i = 1; i < trailPts.length; i++) {
                  const pPrev = trailPts[i - 1]!;
                  const pCur = trailPts[i]!;
                  const progress = i / trailPts.length;
                  ctx.beginPath();
                  ctx.moveTo(pPrev.x, pPrev.y);
                  ctx.lineTo(pCur.x, pCur.y);
                  ctx.strokeStyle =
                    anim.weaponId === "sniper"
                      ? "#DDD6FE"
                      : anim.weaponId === "plasma_orb"
                        ? "#7DD3FC"
                        : anim.weaponId === "acid_rain"
                          ? "#BEF264"
                          : i > trailPts.length - 4
                            ? "#FB923C"
                            : pCur.color;
                  ctx.globalAlpha = Math.min(0.95, progress * 0.92);
                  ctx.lineWidth =
                    anim.weaponId === "big_bertha" || anim.weaponId === "mega_nuke" || anim.weaponId === "thermobaric"
                      ? Math.max(3, progress * 8.5)
                      : anim.weaponId === "sniper"
                        ? Math.max(1.5, progress * 3.5)
                        : Math.max(2, progress * 5.8);
                  ctx.lineCap = "round";
                  ctx.stroke();
                }
              }

              // Draw individual warhead if still in flight
              const stillFlying = anim.step - lastShellStep <= 3.2;
              if (stillFlying && trailPts.length >= 1) {
                const head = trailPts[trailPts.length - 1]!;
                const neck = trailPts[Math.max(0, trailPts.length - 2)]!;
                const heading = Math.atan2(head.y - neck.y, head.x - neck.x);
                const wId = anim.weaponId;

                // Weapon-tail particles
                if (Math.random() < 0.7) {
                  anim.particles.push({
                    x: head.x - Math.cos(heading) * 5,
                    y: head.y - Math.sin(heading) * 5,
                    vx: (Math.random() - 0.5) * 1.1,
                    vy: -0.2 + Math.random() * 0.7,
                    gravity: wId === "plasma_orb" ? 0 : 0.04,
                    life: 14,
                    maxLife: 14,
                    color:
                      wId === "mud_splash" || wId === "mud_geyser" || wId === "mud_tsunami"
                        ? "#78350F"
                        : wId === "acid_rain"
                          ? "#84CC16"
                          : wId === "plasma_orb"
                            ? "#38BDF8"
                            : Math.random() < 0.5
                              ? "#F97316"
                              : head.color,
                    size: wId === "mega_nuke" || wId === "big_bertha" ? 3.5 : 2.2
                  });
                }

                ctx.save();
                ctx.globalAlpha = 1;
                ctx.translate(head.x, head.y);
                ctx.rotate(heading);

                if (wId === "plasma_orb") {
                  // Crackling electric plasma sphere with orbiting tendrils
                  const r = 9 + Math.sin(timeMs * 0.03) * 1.6;
                  ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
                  ctx.beginPath();
                  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = "#38BDF8";
                  ctx.beginPath();
                  ctx.arc(0, 0, r, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = "#FFFFFF";
                  ctx.beginPath();
                  ctx.arc(0, 0, 4, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.strokeStyle = "#E0F2FE";
                  ctx.lineWidth = 1.6;
                  for (let a = 0; a < 3; a++) {
                    const ang = timeMs * 0.02 + a * 2.1;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(ang) * 4, Math.sin(ang) * 4);
                    ctx.lineTo(Math.cos(ang + 0.5) * 13, Math.sin(ang + 0.5) * 13);
                    ctx.stroke();
                  }
                } else if (wId === "roller" || wId === "sawblade") {
                  // Spinning toothed saw-wheel rolling downhill
                  ctx.rotate(-heading + timeMs * (wId === "sawblade" ? 0.04 : 0.025));
                  ctx.fillStyle = "#0F172A";
                  ctx.strokeStyle = wId === "sawblade" ? "#E2E8F0" : "#2DD4BF";
                  ctx.lineWidth = 2.4;
                  ctx.beginPath();
                  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  for (let sp = 0; sp < 4; sp++) {
                    ctx.rotate(Math.PI / 4);
                    ctx.fillStyle = wId === "sawblade" ? "#F8FAFC" : "#99F6E4";
                    ctx.fillRect(-1.2, -9.5, 2.4, 19);
                  }
                } else if (wId === "black_hole" || wId === "solar_flare") {
                  const isVoid = wId === "black_hole";
                  ctx.fillStyle = isVoid ? "#020617" : "#FDE047";
                  ctx.strokeStyle = isVoid ? "#C084FC" : "#FFFFFF";
                  ctx.lineWidth = 2.2;
                  ctx.beginPath();
                  ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                } else if (wId === "phantom_shell") {
                  ctx.globalAlpha = 0.72;
                  ctx.fillStyle = "#C4B5FD";
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 1.6;
                  ctx.beginPath();
                  ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                } else if (wId === "frost_bite") {
                  ctx.fillStyle = "#67E8F9";
                  ctx.strokeStyle = "#ECFEFF";
                  ctx.lineWidth = 1.8;
                  ctx.beginPath();
                  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                } else if (wId === "sniper") {
                  // Supersonic dart + Mach shock cone
                  ctx.strokeStyle = "rgba(167, 139, 250, 0.85)";
                  ctx.lineWidth = 1.6;
                  ctx.beginPath();
                  ctx.moveTo(-11, -6);
                  ctx.lineTo(7, 0);
                  ctx.lineTo(-11, 6);
                  ctx.stroke();
                  ctx.fillStyle = "#F5F3FF";
                  ctx.beginPath();
                  ctx.moveTo(8, 0);
                  ctx.lineTo(-6, -2.6);
                  ctx.lineTo(-6, 2.6);
                  ctx.closePath();
                  ctx.fill();
                } else if (wId === "big_bertha" || wId === "mega_nuke" || wId === "thermobaric") {
                  // Massive finned heavy warhead
                  const isNuke = wId === "mega_nuke";
                  ctx.fillStyle = isNuke ? "#FACC15" : wId === "thermobaric" ? "#EF4444" : "#F97316";
                  ctx.globalAlpha = 0.45;
                  ctx.beginPath();
                  ctx.arc(-5, 0, 14, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.globalAlpha = 1;
                  ctx.fillStyle = isNuke ? "#1E293B" : "#0F172A";
                  ctx.strokeStyle = head.color;
                  ctx.lineWidth = 2.2;
                  ctx.beginPath();
                  ctx.ellipse(0, 0, 10, 5.8, 0, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.fillStyle = isNuke ? "#FACC15" : "#FFFBEB";
                  ctx.fillRect(-3, -4.5, 3, 9);
                } else if (wId === "heat_seeker") {
                  // Crimson homing missile + rotating target lock reticle
                  ctx.fillStyle = "#F43F5E";
                  ctx.beginPath();
                  ctx.moveTo(8, 0);
                  ctx.lineTo(-6, -3.5);
                  ctx.lineTo(-4, 0);
                  ctx.lineTo(-6, 3.5);
                  ctx.closePath();
                  ctx.fill();
                  ctx.rotate(-heading + timeMs * 0.012);
                  ctx.strokeStyle = "#FDE047";
                  ctx.lineWidth = 1.5;
                  ctx.strokeRect(-9, -9, 18, 18);
                } else if (wId === "bouncer" || wId === "hopper") {
                  // Bouncy glowing emerald kinetic orb / frog pod
                  ctx.fillStyle = wId === "bouncer" ? "rgba(52, 211, 153, 0.4)" : "rgba(74, 222, 128, 0.4)";
                  ctx.beginPath();
                  ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = head.color;
                  ctx.beginPath();
                  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 1.5;
                  ctx.stroke();
                } else if (wId === "dirt_mover" || wId === "dirt_ball" || wId === "mud_splash" || wId === "mud_geyser" || wId === "mud_tsunami") {
                  // Spinning clod of earth / dripping mud glob
                  ctx.rotate(timeMs * 0.02);
                  ctx.fillStyle = head.color;
                  ctx.beginPath();
                  ctx.arc(0, 0, wId === "dirt_ball" || wId === "mud_tsunami" ? 8 : 6, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = "rgba(0,0,0,0.35)";
                  ctx.beginPath();
                  ctx.arc(-2, -2, 2.3, 0, Math.PI * 2);
                  ctx.fill();
                } else if (wId === "sand_worm" || wId === "digger" || wId === "jackhammer") {
                  // Spinning drill head / burrowing worm head
                  ctx.fillStyle = head.color;
                  ctx.beginPath();
                  ctx.moveTo(9, 0);
                  ctx.lineTo(-6, -5);
                  ctx.lineTo(-6, 5);
                  ctx.closePath();
                  ctx.fill();
                  ctx.strokeStyle = "#FFFBEB";
                  ctx.lineWidth = 1.6;
                  ctx.beginPath();
                  ctx.moveTo(-2, -4);
                  ctx.lineTo(4, 3);
                  ctx.stroke();
                } else if (wId === "acid_rain") {
                  // Neon-green corrosive acid droplet
                  ctx.fillStyle = "rgba(132, 204, 22, 0.45)";
                  ctx.beginPath();
                  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = "#BEF264";
                  ctx.beginPath();
                  ctx.ellipse(0, 0, 5.5, 3.6, 0, 0, Math.PI * 2);
                  ctx.fill();
                } else {
                  // Fiery tracer warhead (standard, 3x/5x, cluster, pineapple, napalm, meteor, air strike, spider mine, quake)
                  ctx.fillStyle = "#F97316";
                  ctx.globalAlpha = 0.55;
                  ctx.beginPath();
                  ctx.arc(-4, 0, 9.5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = head.color;
                  ctx.globalAlpha = 0.42;
                  ctx.beginPath();
                  ctx.arc(0, 0, 11, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.globalAlpha = 1;
                  ctx.fillStyle = "#FFFBEB";
                  ctx.beginPath();
                  ctx.ellipse(0, 0, 6.8, 3.6, 0, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
              }
            }
            ctx.globalAlpha = 1;
          }

          // 7. Mushroom Clouds, Flash Orbs, Shockwaves, Particles & Damage Floating Badges
          anim.mushrooms = anim.mushrooms.filter((mc) => mc.life > 0);
          for (const mc of anim.mushrooms) {
            mc.life -= 1;
            const prog = 1 - mc.life / mc.maxLife;
            const alpha = mc.life < 28 ? mc.life / 28 : 0.88;
            const stemH = 74 * mc.scale * Math.min(1, prog * 2.2);
            const capW = 46 * mc.scale * (0.45 + Math.min(1, prog * 1.5) * 0.75);
            ctx.save();
            ctx.globalAlpha = alpha;
            // Stem column
            ctx.fillStyle = "rgba(251, 146, 60, 0.72)";
            ctx.fillRect(mc.x - 10 * mc.scale, mc.y - stemH, 20 * mc.scale, stemH);
            // Mushroom cap fire dome
            ctx.fillStyle = mc.color;
            ctx.beginPath();
            ctx.ellipse(mc.x, mc.y - stemH, capW, 20 * mc.scale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#FEF08A";
            ctx.beginPath();
            ctx.ellipse(mc.x, mc.y - stemH - 4, capW * 0.65, 11 * mc.scale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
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
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const triggerSliderHaptic = () => {
    const now = Date.now();
    if (now - lastSliderHapticAtRef.current > 45) {
      lastSliderHapticAtRef.current = now;
      triggerHaptic(4);
    }
  };

  const updateAimFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || state.phase !== "aim" || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const vp = viewportRef.current;
    const cx = (e.clientX - rect.left - vp.offsetX) / Math.max(0.01, vp.scaleX);
    const cy = (e.clientY - rect.top - vp.offsetY) / Math.max(0.01, vp.scaleY);
    const tx = displayTankXRef.current[viewerId] ?? state.tankX[viewerId] ?? 120;
    const ty = (displayTerrainRef.current[Math.round(tx)] ?? 320) - 12;
    const dx = cx - tx;
    const dy = ty - cy;
    let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    if (deg < 0) deg = dx >= 0 ? 0 : 180;
    const clampedDeg = Math.max(0, Math.min(180, deg));
    const dist = Math.hypot(dx, dy);
    const nextPower = Math.max(15, Math.min(100, Math.round((dist / 260) * 100)));
    setAngle(clampedDeg);
    setPower(nextPower);
    pulseAimHud();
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
  const hasPendingReplay = Boolean(
    state.lastShotReplay && state.lastShotReplay.seq !== lastSeenSeqRef.current
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#040814]">
      <ArenaBackground theme={boardTheme} />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        {/* Full-Bleed Battlefield Canvas Wrapper (fills remaining space on mobile portrait, landscape & desktop with ZERO black bars) */}
        <div
          ref={arenaContainerRef}
          className="relative min-h-0 flex-1 w-full overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (!isMyTurn || isPlayingShot || state.phase !== "aim") return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setIsDraggingAim(true);
              updateAimFromPointer(e);
            }}
            onPointerMove={(e) => {
              if (isDraggingAim) updateAimFromPointer(e);
            }}
            onPointerUp={() => setIsDraggingAim(false)}
            className="block h-full w-full touch-none select-none"
          />

          {/* Floating Showcase Top HUD Overlay (Symmetrical P1 | Round+Wind+Timer | P2) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-center gap-1 px-2 pt-1.5 sm:px-4 sm:pt-2">
            {(() => {
              const p1Id = state.playerOrder[0];
              const p2Id = state.playerOrder[1];
              const p1 = players.find((p) => p.id === p1Id);
              const p2 = players.find((p) => p.id === p2Id);
              const p1Turn = state.currentTurnId === p1Id && state.phase !== "match_over";
              const p2Turn = state.currentTurnId === p2Id && state.phase !== "match_over";
              return (
                <>
                  <div className="flex w-full max-w-6xl items-center justify-between gap-1.5 sm:gap-3">
                    {/* Left Player Card (Cyan) */}
                    <div
                      className={`pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full border-2 bg-gradient-to-r from-blue-950/90 via-cyan-950/85 to-slate-900/90 py-1 pl-1 pr-2.5 shadow-lg backdrop-blur sm:gap-2.5 sm:pl-1.5 sm:pr-4 transition ${
                        p1Turn
                          ? "border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.5)]"
                          : "border-cyan-500/35"
                      }`}
                    >
                      <GamePlayerAvatar
                        name={p1Id === viewerId ? "You" : p1?.name ?? "P1"}
                        avatarUrl={resolvePlayerAvatarUrl(p1Id, viewerId, viewerAvatarUrl, players)}
                        isActive={p1Turn}
                        isWinner={state.winnerIds.includes(p1Id)}
                        isSpeaking={voiceSpeakingIds.includes(p1Id)}
                        voiceState={resolveAvatarVoiceState(p1Id, voicePeerIds, voiceMutedIds)}
                        size="sm"
                        hideName
                      />
                      <div className="min-w-0 leading-tight">
                        <p className="max-w-[74px] truncate text-[11px] font-black text-white sm:max-w-[120px] sm:text-xs">
                          {p1Id === viewerId ? "You" : p1?.name ?? "P1"}
                        </p>
                        <p className="text-[9px] font-bold text-cyan-300">
                          {state.arsenalCounts[p1Id] ?? 0} shells
                        </p>
                      </div>
                      <span className="text-base font-black tabular-nums text-white drop-shadow sm:text-xl">
                        {state.scores[p1Id] ?? 0}
                      </span>
                    </div>

                    {/* Center Round, Wind & Desktop Inline Timer */}
                    <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-2">
                      <div className="flex items-center gap-1.5 rounded-full border border-indigo-400/45 bg-slate-950/85 px-2.5 py-1 shadow-lg backdrop-blur sm:gap-2.5 sm:px-3.5">
                        <span className="text-[11px] font-black tracking-wide text-white sm:text-xs">
                          R{state.volleyNumber}/{state.totalVolleys}
                          {isFinal2x ? " ⚡2×" : ""}
                        </span>
                        <span className="h-3 w-px bg-white/20" />
                        <span className="text-[11px] font-black text-cyan-300 sm:text-xs">
                          {state.wind === null
                            ? state.windDirection > 0
                              ? "➡ WIND"
                              : state.windDirection < 0
                                ? "⬅ WIND"
                                : "CALM"
                            : state.wind === 0
                              ? "0 WIND"
                              : state.wind > 0
                                ? `${state.wind} ➡`
                                : `⬅ ${Math.abs(state.wind)}`}
                        </span>
                        {biome.isLowG && (
                          <>
                            <span className="h-3 w-px bg-white/20" />
                            <span className="text-[10px] font-black text-violet-300">🌙 LOW-G</span>
                          </>
                        )}
                      </div>
                      <div className="hidden sm:block">
                        <TurnTimer
                          turnDeadline={turnDeadline}
                          pausedRemainingMs={null}
                          isPlaying={state.phase !== "match_over"}
                        />
                      </div>
                    </div>

                    {/* Right Player Card (Rose) */}
                    <div
                      className={`pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full border-2 bg-gradient-to-l from-rose-950/90 via-pink-950/85 to-slate-900/90 py-1 pl-2.5 pr-1 shadow-lg backdrop-blur sm:gap-2.5 sm:pl-4 sm:pr-1.5 transition ${
                        p2Turn
                          ? "border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.5)]"
                          : "border-rose-500/35"
                      }`}
                    >
                      <span className="text-base font-black tabular-nums text-white drop-shadow sm:text-xl">
                        {state.scores[p2Id] ?? 0}
                      </span>
                      <div className="min-w-0 text-right leading-tight">
                        <p className="max-w-[74px] truncate text-[11px] font-black text-white sm:max-w-[120px] sm:text-xs">
                          {p2Id === viewerId ? "You" : p2?.name ?? "Bot 1"}
                        </p>
                        <p className="text-[9px] font-bold text-rose-300">
                          {state.arsenalCounts[p2Id] ?? 0} shells
                        </p>
                      </div>
                      <GamePlayerAvatar
                        name={p2Id === viewerId ? "You" : p2?.name ?? "P2"}
                        avatarUrl={resolvePlayerAvatarUrl(p2Id, viewerId, viewerAvatarUrl, players)}
                        isActive={p2Turn}
                        isWinner={state.winnerIds.includes(p2Id)}
                        isSpeaking={voiceSpeakingIds.includes(p2Id)}
                        voiceState={resolveAvatarVoiceState(p2Id, voicePeerIds, voiceMutedIds)}
                        size="sm"
                        hideName
                      />
                    </div>
                  </div>

                  {/* Mobile Timer + 2s Auto-Hide Status Pill stacked cleanly under center */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <div className="sm:hidden">
                      <TurnTimer
                        turnDeadline={turnDeadline}
                        pausedRemainingMs={null}
                        isPlaying={state.phase !== "match_over"}
                      />
                    </div>
                    {showAimHud && !shotOutcomeBanner && (
                      <span className="rounded-full border border-white/15 bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-bold text-cyan-100 backdrop-blur transition-opacity">
                        {state.lastEvent}
                      </span>
                    )}
                    {isBuried && (
                      <span className="rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-black text-slate-950">
                        ⚠ BURIED (-20%)
                      </span>
                    )}
                  </div>
                </>
              );
            })()}
          </div>

          {shotOutcomeBanner && (
            <div className="pointer-events-none absolute inset-x-0 top-14 z-30 flex justify-center px-3 sm:top-16">
              <div
                style={{ borderColor: shotOutcomeBanner.color, color: shotOutcomeBanner.color }}
                className="animate-bounce rounded-2xl border-2 bg-slate-950/92 px-4 py-1.5 text-center text-xs font-black tracking-wide shadow-[0_0_28px_rgba(0,0,0,0.75)] backdrop-blur-md sm:text-sm"
              >
                {shotOutcomeBanner.text}
              </div>
            </div>
          )}

          {replayingHighlight && (
            <div className="absolute right-3 bottom-3 z-30 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  animRef.current.active = false;
                  replayingHighlightRef.current = false;
                  displayTerrainRef.current = [...state.terrain];
                  setIsPlayingShot(false);
                  setReplayingHighlight(false);
                  setShotOutcomeBanner(null);
                }}
                className="rounded-full border border-amber-300/70 bg-slate-950/90 px-3 py-1 text-[11px] font-black text-amber-200 shadow-lg backdrop-blur hover:bg-slate-800 active:scale-95"
              >
                ✕ Close Review
              </button>
            </div>
          )}
        </div>

        {/* Full-Viewport Responsive Weapon Draft Modal */}
        {state.phase === "draft" && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-2 sm:p-5 backdrop-blur-sm">
            <div className="flex max-h-[88vh] w-full max-w-6xl flex-col rounded-2xl border-2 border-indigo-400/50 bg-[#0B112B]/95 p-3 sm:p-4 shadow-[0_0_50px_rgba(34,211,238,0.28)]">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-base">⭐</span>
                  <h3 className="text-sm font-black tracking-wide text-white sm:text-base">
                    {isMyTurn
                      ? `${state.config.draftMode === "snake" ? "Snake" : "Alternating"} Draft: Pick Your Arsenal`
                      : "Opponent is picking a weapon..."}
                  </h3>
                  <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-xs font-black text-cyan-300">
                    {(state.myArsenal ?? []).length}/{state.totalVolleys} picked
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-black text-amber-300">
                    {state.draftPool.length} remaining
                  </span>
                  <TurnTimer
                    turnDeadline={turnDeadline}
                    pausedRemainingMs={null}
                    isPlaying={true}
                  />
                </div>
              </div>

              <div className="grid min-h-0 flex-1 gap-2 overflow-y-auto pr-1 [grid-template-columns:repeat(auto-fill,minmax(118px,1fr))] sm:gap-2.5 sm:[grid-template-columns:repeat(auto-fill,minmax(140px,1fr))]">
                {(state.draftPool ?? []).map((wId, idx) => {
                  const w = POCKET_WEAPONS[wId];
                  if (!w) return null;
                  return (
                    <button
                      key={`${wId}-${idx}`}
                      type="button"
                      disabled={!isMyTurn}
                      title={w.shortDesc}
                      onClick={() => {
                        triggerHaptic(10);
                        playSound("select");
                        sendGameAction({ type: "pick_weapon", weaponId: wId });
                      }}
                      className={`group flex flex-col items-center justify-between gap-1.5 rounded-2xl border-2 p-2.5 text-center transition ${
                        isMyTurn
                          ? "cursor-pointer border-indigo-400/35 bg-[#111A3D] hover:border-cyan-400 hover:bg-[#172554] hover:shadow-[0_0_16px_rgba(34,211,238,0.4)] active:scale-95"
                          : "cursor-default border-slate-700/70 bg-slate-900/75 opacity-60"
                      }`}
                    >
                      <PocketWeaponIcon
                        weaponId={wId}
                        className="h-10 w-10 shrink-0 transition-transform group-hover:scale-110"
                      />
                      <span className="w-full truncate text-xs font-black text-white">
                        {w.name}
                      </span>
                      <div className="flex w-full items-center justify-center gap-1">
                        <span
                          style={{ backgroundColor: w.color }}
                          className="rounded-full px-2 py-0.5 text-[9px] font-black uppercase text-slate-950"
                        >
                          {w.badge}
                        </span>
                        <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-black text-slate-200">
                          {w.damage} DMG
                        </span>
                      </div>
                      <p className="line-clamp-2 text-[9.5px] leading-tight text-slate-300">
                        {w.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Mockup-Style Bottom Arcade Cockpit */}
        {state.phase === "aim" && (
          <div className="relative flex flex-col gap-1.5">
            {/* Weapon Picker Popover when opened */}
            {showWeaponDrawer && (
              <div className="absolute bottom-full left-1/2 z-30 mb-2 w-full max-w-4xl -translate-x-1/2 rounded-2xl border-2 border-cyan-400/50 bg-[#0B112B]/95 p-3 shadow-[0_0_40px_rgba(34,211,238,0.3)] backdrop-blur-md">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-cyan-300">
                    Select Weapon ({(state.myArsenal ?? []).length} remaining)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowWeaponDrawer(false)}
                    className="rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] font-black text-white hover:bg-slate-700"
                  >
                    ✕ Close
                  </button>
                </div>
                <div className="grid max-h-[42vh] gap-2 overflow-y-auto pr-1 [grid-template-columns:repeat(auto-fill,minmax(122px,1fr))]">
                  {(state.myArsenal ?? []).map((wId, idx) => {
                    const w = POCKET_WEAPONS[wId];
                    if (!w) return null;
                    const selected =
                      activeWeaponId === wId &&
                      (state.myArsenal ?? []).indexOf(wId) === idx;
                    return (
                      <button
                        key={`${wId}-${idx}`}
                        type="button"
                        onClick={() => {
                          setSelectedWeapon(wId);
                          setShowWeaponDrawer(false);
                          playSound("select");
                          pulseAimHud();
                        }}
                        className={`flex flex-col items-center gap-1 rounded-xl border-2 p-2 text-center transition ${
                          selected
                            ? "border-cyan-400 bg-cyan-950/60 shadow-[0_0_12px_rgba(34,211,238,0.45)]"
                            : "border-indigo-400/30 bg-slate-900/90 hover:border-cyan-400/70"
                        }`}
                      >
                        <PocketWeaponIcon weaponId={wId} className="h-8 w-8 shrink-0" />
                        <span className="w-full truncate text-[11px] font-black text-white">
                          {w.name}
                        </span>
                        <span
                          style={{ backgroundColor: w.color }}
                          className="rounded-full px-1.5 py-0.5 text-[8.5px] font-black text-slate-950"
                        >
                          {w.badge} · {w.damage}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Unified Bottom Fire Deck: Fuel + Weapon Selector + Angle + Power + FIRE! in one box */}
            <div className={`mx-auto flex w-full max-w-6xl flex-col gap-1.5 border-t ${biome.deckBorderClass} px-2.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(0,0,0,0.6)] backdrop-blur sm:px-4`}>
              {/* Fuel & Weapon Selector Row inside Control Box */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-[#0C1538]/95 px-2 py-1">
                  <button
                    type="button"
                    disabled={!isMyTurn || isPlayingShot || myMovesLeft <= 0}
                    onClick={() => {
                      lastMoveSoundAtRef.current = Date.now();
                      playSound("tank_move");
                      triggerHaptic(6);
                      sendGameAction({ type: "MOVE", direction: -1 });
                    }}
                    title="Drive left (A / Left Arrow)"
                    className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-800 text-[11px] font-black text-white hover:bg-cyan-600 active:scale-95 disabled:opacity-35"
                  >
                    ◀
                  </button>
                  <span className="text-[10.5px] font-black text-white">
                    Fuel {myMovesLeft}/{MAX_MOVES_PER_MATCH}
                  </span>
                  <div className="hidden items-center gap-0.5 sm:flex">
                    {Array.from({ length: MAX_MOVES_PER_MATCH }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-3 w-1.5 rounded-sm ${
                          idx < myMovesLeft
                            ? "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.65)]"
                            : "bg-slate-700"
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!isMyTurn || isPlayingShot || myMovesLeft <= 0}
                    onClick={() => {
                      lastMoveSoundAtRef.current = Date.now();
                      playSound("tank_move");
                      triggerHaptic(6);
                      sendGameAction({ type: "MOVE", direction: 1 });
                    }}
                    title="Drive right (D / Right Arrow)"
                    className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-800 text-[11px] font-black text-white hover:bg-cyan-600 active:scale-95 disabled:opacity-35"
                  >
                    ▶
                  </button>
                </div>

                {activeWeaponId && POCKET_WEAPONS[activeWeaponId] && (
                  <button
                    type="button"
                    onClick={() => setShowWeaponDrawer((v) => !v)}
                    className="flex items-center gap-1.5 rounded-xl border border-cyan-400/55 bg-[#0C1538]/95 px-2.5 py-1 shadow transition hover:border-amber-300 active:scale-95 sm:gap-2"
                  >
                    <PocketWeaponIcon weaponId={activeWeaponId} className="h-5 w-5 shrink-0" />
                    <span className="max-w-[100px] truncate text-[11px] font-black text-white sm:max-w-none">
                      {POCKET_WEAPONS[activeWeaponId].name}
                    </span>
                    <span
                      style={{ backgroundColor: POCKET_WEAPONS[activeWeaponId].color }}
                      className="rounded-full px-1.5 py-0.5 text-[8.5px] font-black text-slate-950"
                    >
                      {POCKET_WEAPONS[activeWeaponId].damage} DMG
                    </span>
                    <span className="text-[10px] font-black text-cyan-300">
                      {showWeaponDrawer ? "▲" : "▼"}
                    </span>
                  </button>
                )}
              </div>

              {/* Angle Slider + Power Slider + FIRE! */}
              <div className="grid grid-cols-2 items-stretch gap-1.5 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
              {/* Angle Slider Card */}
              <div className="flex flex-col justify-center gap-1 rounded-2xl border-2 border-cyan-500/30 bg-[#0C1538]/95 px-2.5 py-1 shadow-inner sm:px-3 sm:py-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                    ∠ ANGLE
                  </span>
                  <span className="text-xs font-black tabular-nums text-cyan-300 sm:text-sm">
                    {angle}°
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => {
                      const next = Math.min(180, angle + 1);
                      setAngle(next);
                      triggerHaptic(4);
                      pulseAimHud();
                      pushThrottledAim(next, power);
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800/90 text-xs font-black text-white hover:bg-cyan-700 active:scale-95 disabled:opacity-40 sm:h-7 sm:w-7"
                    aria-label="Angle left"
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
                      triggerSliderHaptic();
                      pulseAimHud();
                      pushThrottledAim(next, power);
                    }}
                    style={
                      {
                        "--slider-accent": "#22d3ee",
                        "--slider-glow": "rgba(34,211,238,0.8)"
                      } as React.CSSProperties
                    }
                    className="gm-tank-slider w-full min-w-0 flex-1"
                    aria-label="Aim angle"
                  />
                  <button
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => {
                      const next = Math.max(0, angle - 1);
                      setAngle(next);
                      triggerHaptic(4);
                      pulseAimHud();
                      pushThrottledAim(next, power);
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800/90 text-xs font-black text-white hover:bg-cyan-700 active:scale-95 disabled:opacity-40 sm:h-7 sm:w-7"
                    aria-label="Angle right"
                  >
                    ▶
                  </button>
                </div>
              </div>

              {/* Power Slider Card */}
              <div className="flex flex-col justify-center gap-1 rounded-2xl border-2 border-amber-500/30 bg-[#0C1538]/95 px-2.5 py-1 shadow-inner sm:px-3 sm:py-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                    ⚡ POWER
                  </span>
                  <span className="text-xs font-black tabular-nums text-amber-300 sm:text-sm">
                    {power}%
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => {
                      const next = Math.max(10, power - 2);
                      setPower(next);
                      triggerHaptic(4);
                      pulseAimHud();
                      pushThrottledAim(angle, next);
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800/90 text-xs font-black text-white hover:bg-amber-700 active:scale-95 disabled:opacity-40 sm:h-7 sm:w-7"
                    aria-label="Decrease power"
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
                      triggerSliderHaptic();
                      pulseAimHud();
                      pushThrottledAim(angle, next);
                    }}
                    style={
                      {
                        "--slider-accent": "#f59e0b",
                        "--slider-glow": "rgba(245,158,11,0.8)"
                      } as React.CSSProperties
                    }
                    className="gm-tank-slider w-full min-w-0 flex-1"
                    aria-label="Shot power"
                  />
                  <button
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => {
                      const next = Math.min(100, power + 2);
                      setPower(next);
                      triggerHaptic(4);
                      pulseAimHud();
                      pushThrottledAim(angle, next);
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800/90 text-xs font-black text-white hover:bg-amber-700 active:scale-95 disabled:opacity-40 sm:h-7 sm:w-7"
                    aria-label="Increase power"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Dominant Glossy FIRE! Button */}
              <button
                type="button"
                disabled={!isMyTurn || isPlayingShot || !activeWeaponId}
                onClick={() => {
                  if (!activeWeaponId) return;
                  setShowWeaponDrawer(false);
                  triggerHaptic(15);
                  pulseAimHud();
                  sendGameAction({
                    type: "FIRE",
                    weaponId: activeWeaponId,
                    angle,
                    power
                  });
                }}
                className={`col-span-2 flex h-10 items-center justify-center gap-2 rounded-2xl border-2 px-6 text-sm font-black uppercase tracking-wider text-white transition hover:brightness-110 active:scale-95 disabled:opacity-40 sm:col-span-1 sm:h-12 md:px-8 md:text-base ${biome.fireBtnClass}`}
              >
                🎯 {isPlayingShot ? "FIRING..." : "FIRE!"}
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
                  replayingHighlightRef.current = true;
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
        open={
          state.phase === "match_over" &&
          !isPlayingShot &&
          !replayingHighlight &&
          !hasPendingReplay
        }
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
        reviewActionLabel={
          state.bestShotReplay?.terrainBefore ? "🎬 Review Best Shot" : undefined
        }
        onReviewAction={
          state.bestShotReplay?.terrainBefore
            ? () => {
                replayingHighlightRef.current = true;
                setReplayingHighlight(true);
                startReplayAnimation(
                  state.bestShotReplay!,
                  state.bestShotReplay!.terrainBefore!
                );
              }
            : undefined
        }
        onRematch={() => send({ type: "rematch" })}
        onBackToLobby={() => send({ type: "return_to_lobby" })}
      />
    </div>
  );
}
