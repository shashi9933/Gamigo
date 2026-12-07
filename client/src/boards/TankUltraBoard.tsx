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

interface TankUltraBoardProps {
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

interface UltraPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  auroraA: string;
  auroraB: string;
  ridgeFar: string;
  ridgeNear: string;
  terrainTop: string;
  terrainMid: string;
  terrainBottom: string;
  terrainStrata: string;
  terrainCrust: string;
  terrainStroke: string;
  grassColor: string;
  p1Tank: string;
  p1Dark: string;
  p2Tank: string;
  p2Dark: string;
}

const ULTRA_PALETTES: Record<BoardThemeId, UltraPalette> = {
  "cyber-cyan": {
    skyTop: "#090D2B",
    skyMid: "#1E1B4B",
    skyBottom: "#7C2D12",
    auroraA: "rgba(34, 211, 238, 0.28)",
    auroraB: "rgba(168, 85, 247, 0.24)",
    ridgeFar: "#1E293B",
    ridgeNear: "#0F172A",
    terrainTop: "#92400E",
    terrainMid: "#451A03",
    terrainBottom: "#170B05",
    terrainStrata: "rgba(245, 158, 11, 0.16)",
    terrainCrust: "#22C55E",
    terrainStroke: "#38BDF8",
    grassColor: "#4ADE80",
    p1Tank: "#38BDF8",
    p1Dark: "#0369A1",
    p2Tank: "#F43F5E",
    p2Dark: "#9F1239"
  },
  "violet-lounge": {
    skyTop: "#080316",
    skyMid: "#2E1065",
    skyBottom: "#9D174D",
    auroraA: "rgba(232, 121, 249, 0.28)",
    auroraB: "rgba(56, 189, 248, 0.24)",
    ridgeFar: "#1E103C",
    ridgeNear: "#110726",
    terrainTop: "#6B21A8",
    terrainMid: "#3B0764",
    terrainBottom: "#140424",
    terrainStrata: "rgba(232, 121, 249, 0.15)",
    terrainCrust: "#C084FC",
    terrainStroke: "#E879F9",
    grassColor: "#F0ABFC",
    p1Tank: "#38BDF8",
    p1Dark: "#0369A1",
    p2Tank: "#FACC15",
    p2Dark: "#B45309"
  },
  "emerald-jade": {
    skyTop: "#021B15",
    skyMid: "#064E3B",
    skyBottom: "#0D9488",
    auroraA: "rgba(52, 211, 153, 0.3)",
    auroraB: "rgba(34, 211, 238, 0.22)",
    ridgeFar: "#064E3B",
    ridgeNear: "#022C22",
    terrainTop: "#15803D",
    terrainMid: "#14532D",
    terrainBottom: "#052E16",
    terrainStrata: "rgba(134, 239, 172, 0.14)",
    terrainCrust: "#4ADE80",
    terrainStroke: "#86EFAC",
    grassColor: "#86EFAC",
    p1Tank: "#34D399",
    p1Dark: "#047857",
    p2Tank: "#FB923C",
    p2Dark: "#C2410C"
  },
  "sunset-rose": {
    skyTop: "#140519",
    skyMid: "#701A3C",
    skyBottom: "#EA580C",
    auroraA: "rgba(251, 191, 36, 0.26)",
    auroraB: "rgba(244, 63, 94, 0.24)",
    ridgeFar: "#3B0A1F",
    ridgeNear: "#1D040F",
    terrainTop: "#991B1B",
    terrainMid: "#450A0A",
    terrainBottom: "#1C0404",
    terrainStrata: "rgba(251, 146, 60, 0.16)",
    terrainCrust: "#FB7185",
    terrainStroke: "#FDE047",
    grassColor: "#FDA4AF",
    p1Tank: "#FBBF24",
    p1Dark: "#B45309",
    p2Tank: "#38BDF8",
    p2Dark: "#0369A1"
  },
  "sky-dream": {
    skyTop: "#082F49",
    skyMid: "#0369A1",
    skyBottom: "#FDBA74",
    auroraA: "rgba(254, 240, 138, 0.28)",
    auroraB: "rgba(56, 189, 248, 0.22)",
    ridgeFar: "#0C4A6E",
    ridgeNear: "#082F49",
    terrainTop: "#854D0E",
    terrainMid: "#451A03",
    terrainBottom: "#1C1917",
    terrainStrata: "rgba(251, 191, 36, 0.14)",
    terrainCrust: "#22C55E",
    terrainStroke: "#86EFAC",
    grassColor: "#86EFAC",
    p1Tank: "#FDE047",
    p1Dark: "#CA8A04",
    p2Tank: "#FB7185",
    p2Dark: "#BE123C"
  },
  "frosted-pearl": {
    skyTop: "#0B1120",
    skyMid: "#1E293B",
    skyBottom: "#475569",
    auroraA: "rgba(56, 189, 248, 0.28)",
    auroraB: "rgba(196, 181, 253, 0.22)",
    ridgeFar: "#334155",
    ridgeNear: "#1E293B",
    terrainTop: "#475569",
    terrainMid: "#1E293B",
    terrainBottom: "#090E1A",
    terrainStrata: "rgba(226, 232, 240, 0.12)",
    terrainCrust: "#38BDF8",
    terrainStroke: "#F1F5F9",
    grassColor: "#BAE6FD",
    p1Tank: "#38BDF8",
    p1Dark: "#0284C7",
    p2Tank: "#F43F5E",
    p2Dark: "#BE123C"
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
  glow?: boolean;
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

interface ScorchMark {
  x: number;
  radius: number;
  mode: "crater" | "dirt" | "mud";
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

export function TankUltraBoard({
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
}: TankUltraBoardProps) {
  const voiceSpeakingIds = useVoiceSpeakingIds(voice);
  const boardTheme = getBoardTheme(boardThemeId);
  const palette = ULTRA_PALETTES[boardThemeId] ?? ULTRA_PALETTES["cyber-cyan"];

  const [angle, setAngle] = useState<number>(state.myLastAngle ?? 45);
  const [power, setPower] = useState<number>(state.myLastPower ?? 64);
  const [selectedWeapon, setSelectedWeapon] = useState<PocketWeaponId | null>(
    state.myArsenal?.[0] ?? null
  );
  const [isDraggingAim, setIsDraggingAim] = useState(false);
  const [isPlayingShot, setIsPlayingShot] = useState(false);
  const [turnHandoffHold, setTurnHandoffHold] = useState(false);
  const [turnNotice, setTurnNotice] = useState<{ text: string; isMine: boolean } | null>(null);
  const [showWeaponDrawer, setShowWeaponDrawer] = useState(false);
  const [replayingHighlight, setReplayingHighlight] = useState(false);
  const [showAimHud, setShowAimHud] = useState(true);
  const aimHudTimerRef = useRef<number | null>(null);
  const turnHandoffTimerRef = useRef<number | null>(null);
  const turnNoticeTimerRef = useRef<number | null>(null);

  const pulseAimHud = () => {
    setShowAimHud(true);
    if (aimHudTimerRef.current !== null) {
      window.clearTimeout(aimHudTimerRef.current);
    }
    aimHudTimerRef.current = window.setTimeout(() => {
      setShowAimHud(false);
      aimHudTimerRef.current = null;
    }, 2400);
  };

  const triggerTurnTransition = (nextTurnId: string | null) => {
    if (turnHandoffTimerRef.current !== null) {
      window.clearTimeout(turnHandoffTimerRef.current);
    }
    if (turnNoticeTimerRef.current !== null) {
      window.clearTimeout(turnNoticeTimerRef.current);
    }
    const mine = Boolean(nextTurnId && nextTurnId === viewerId);
    const nextPlayer = players.find((p) => p.id === nextTurnId);
    setTurnHandoffHold(true);
    setTurnNotice({
      text: mine ? "✨ YOUR TURN — Aim & Fire!" : `⏳ ${nextPlayer?.name ?? "Opponent"}'s Turn`,
      isMine: mine
    });
    if (mine) {
      playSound("turn");
      triggerHaptic(10);
    }
    turnHandoffTimerRef.current = window.setTimeout(() => {
      setTurnHandoffHold(false);
      turnHandoffTimerRef.current = null;
    }, 700);
    turnNoticeTimerRef.current = window.setTimeout(() => {
      setTurnNotice(null);
      turnNoticeTimerRef.current = null;
    }, 2100);
  };

  useEffect(() => {
    return () => {
      if (aimHudTimerRef.current !== null) {
        window.clearTimeout(aimHudTimerRef.current);
      }
      if (turnHandoffTimerRef.current !== null) {
        window.clearTimeout(turnHandoffTimerRef.current);
      }
      if (turnNoticeTimerRef.current !== null) {
        window.clearTimeout(turnNoticeTimerRef.current);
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
  const hitReactRef = useRef<Record<string, number>>({});
  const scorchMarksRef = useRef<ScorchMark[]>([]);
  const windMotesRef = useRef(
    Array.from({ length: 28 }, (_, i) => ({
      x: (i * 41) % POCKET_TERRAIN_WIDTH,
      y: 28 + ((i * 67) % 240),
      size: 1.2 + (i % 3) * 0.7,
      speed: 0.4 + (i % 4) * 0.28
    }))
  );
  const camRef = useRef({
    zoom: 1,
    cx: POCKET_TERRAIN_WIDTH / 2,
    cy: POCKET_TERRAIN_HEIGHT / 2
  });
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

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.currentTurnId === viewerId;
  const controlsReady = isMyTurn && !isPlayingShot && !turnHandoffHold;
  const effectiveTurnId =
    isPlayingShot && state.lastShotReplay ? state.lastShotReplay.shooterId : state.currentTurnId;
  const activeWeaponId: PocketWeaponId | null = useMemo(() => {
    const arsenal = state.myArsenal ?? [];
    if (selectedWeapon && arsenal.includes(selectedWeapon)) return selectedWeapon;
    return arsenal[0] ?? null;
  }, [selectedWeapon, state.myArsenal]);

  const latestRef = useRef({
    state,
    viewerId,
    angle,
    power,
    selectedWeapon: activeWeaponId,
    palette,
    showAimHud,
    triggerTurnTransition
  });
  latestRef.current = {
    state,
    viewerId,
    angle,
    power,
    selectedWeapon: activeWeaponId,
    palette,
    showAimHud,
    triggerTurnTransition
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
    const maxStep = impactEndStep + 95;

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
    if (turnHandoffTimerRef.current !== null) {
      window.clearTimeout(turnHandoffTimerRef.current);
      turnHandoffTimerRef.current = null;
    }
    if (turnNoticeTimerRef.current !== null) {
      window.clearTimeout(turnNoticeTimerRef.current);
      turnNoticeTimerRef.current = null;
    }
    setTurnHandoffHold(false);
    setTurnNotice(null);
    setShotOutcomeBanner(null);
    setIsPlayingShot(true);

    const launchRad = (replay.angle * Math.PI) / 180;
    const muzzleX = replay.startX + Math.cos(launchRad) * 32;
    const muzzleY = replay.startY - Math.sin(launchRad) * 32;
    const launchParticles: Particle[] = [];
    for (let m = 0; m < 14; m++) {
      const spread = (Math.random() - 0.5) * 0.72;
      const spd = 1.8 + Math.random() * 3.4;
      launchParticles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(launchRad + spread) * spd,
        vy: -Math.sin(launchRad + spread) * spd,
        gravity: 0.03,
        life: 18 + Math.floor(Math.random() * 10),
        maxLife: 28,
        color: m < 5 ? "#FEF08A" : m < 10 ? "#F97316" : "rgba(148,163,184,0.65)",
        size: m < 5 ? 3.5 : 4.5,
        glow: m < 8
      });
    }

    animRef.current = {
      active: true,
      step: 0,
      impactEndStep,
      maxStep,
      shake: 4.5,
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
      shockwaves: [
        {
          x: muzzleX,
          y: muzzleY,
          radius: 3,
          maxRadius: 24,
          color: POCKET_WEAPONS[replay.weaponId]?.color ?? "#38BDF8",
          alpha: 0.9
        }
      ],
      flashes: [
        {
          x: muzzleX,
          y: muzzleY,
          radius: 18,
          life: 10,
          maxLife: 10,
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
        lastSeenSeqRef.current = 0;
        animRef.current.active = false;
        animRef.current.particles = [];
        animRef.current.shockwaves = [];
        animRef.current.flashes = [];
        animRef.current.floats = [];
        animRef.current.mushrooms = [];
        scorchMarksRef.current = [];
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
      playSound("win");
      triggerHaptic([15, 25, 20]);
      return;
    }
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
      if (anyMoved) {
        playSound("tank_move");
      }
    } else {
      lastServerTankXRef.current = { ...state.tankX };
    }
  }, [state.phase, state.tankX, state.playerOrder]);

  // Keyboard Movement & Aim
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isMyTurn || isPlayingShot || state.phase !== "aim") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        if ((state.movesRemaining?.[viewerId] ?? 0) > 0) {
          e.preventDefault();
          playSound("tank_move");
          triggerHaptic(6);
          sendGameAction({ type: "MOVE", direction: -1 });
        }
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        if ((state.movesRemaining?.[viewerId] ?? 0) > 0) {
          e.preventDefault();
          playSound("tank_move");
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
        scaleX = scaleW;
        scaleY = scaleW;
        offsetX = 0;
        offsetY = h - POCKET_TERRAIN_HEIGHT * scaleY;
      } else {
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

  // 60fps High-Detail Render Loop
  useEffect(() => {
    let rafId = 0;

    const renderFrame = (timeMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const {
            state: s,
            viewerId: vid,
            angle: curAngle,
            power: curPower,
            selectedWeapon: selW,
            palette: pal,
            showAimHud: aimHudVisible
          } = latestRef.current;
          const anim = animRef.current;
          const terr = displayTerrainRef.current;

          // Smooth tank drive + wheel spin + exhaust
          const movingDeltas: Record<string, number> = {};
          s.playerOrder.forEach((pid) => {
            const targetX = anim.active
              ? (anim.tankXs[pid] ?? s.tankX[pid] ?? 120)
              : (s.tankX[pid] ?? 120);
            const prevX = displayTankXRef.current[pid] ?? targetX;
            const delta = targetX - prevX;
            if (Math.abs(delta) > 0.35) {
              const speed = Math.min(1.45, Math.max(0.55, Math.abs(delta) * 0.085));
              const moveStep = Math.sign(delta) * Math.min(Math.abs(delta), speed);
              const stepX = prevX + moveStep;
              displayTankXRef.current[pid] = stepX;
              movingDeltas[pid] = moveStep;
              wheelPhaseRef.current[pid] = (wheelPhaseRef.current[pid] ?? 0) + moveStep * 0.34;
              const gy =
                terr[Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(stepX)))] ?? 320;
              if (Math.random() < 0.78) {
                anim.particles.push({
                  x: stepX - Math.sign(moveStep) * 19,
                  y: gy - 1,
                  vx: -Math.sign(moveStep) * (0.7 + Math.random() * 1.6),
                  vy: -0.7 - Math.random() * 1.3,
                  gravity: 0.08,
                  life: 24,
                  maxLife: 24,
                  color: Math.random() < 0.55 ? pal.terrainTop : "rgba(226, 232, 240, 0.75)",
                  size: 2.3 + Math.random() * 2.5
                });
              }
              if (Math.random() < 0.6) {
                anim.particles.push({
                  x: stepX - Math.sign(moveStep) * 15,
                  y: gy - 22,
                  vx: -Math.sign(moveStep) * (0.3 + Math.random() * 0.5),
                  vy: -0.8 - Math.random() * 0.7,
                  gravity: -0.015,
                  life: 28,
                  maxLife: 28,
                  color: "rgba(148, 163, 184, 0.5)",
                  size: 3.6 + Math.random() * 3.0
                });
              }
            } else {
              displayTankXRef.current[pid] = targetX;
              movingDeltas[pid] = 0;
            }
          });

          // Decay hit-reaction tilt
          for (const pid of s.playerOrder) {
            if ((hitReactRef.current[pid] ?? 0) !== 0) {
              hitReactRef.current[pid] *= 0.88;
              if (Math.abs(hitReactRef.current[pid]!) < 0.005) {
                hitReactRef.current[pid] = 0;
              }
            }
          }

          // Track dynamic camera focus during flight & impact
          let targetZoom = 1;
          let targetCamX = POCKET_TERRAIN_WIDTH / 2;
          let targetCamY = POCKET_TERRAIN_HEIGHT / 2;

          if (anim.active) {
            const prevStep = anim.step;
            anim.step += 0.58;

            const activeFlightPts = anim.points.filter(
              (pt) => pt.step <= anim.step && pt.step >= anim.step - 6
            );
            if (activeFlightPts.length > 0 && anim.step < anim.impactEndStep) {
              const lead = activeFlightPts[activeFlightPts.length - 1]!;
              targetZoom = 1.13;
              targetCamX = lead.x;
              targetCamY = Math.max(120, Math.min(340, lead.y));
            } else if (
              anim.timedImpacts.length > 0 &&
              anim.step >= anim.impactEndStep &&
              anim.step < anim.impactEndStep + 52
            ) {
              const lastImp = anim.timedImpacts[anim.timedImpacts.length - 1]!.impact;
              targetZoom = lastImp.radius > 40 ? 1.22 : 1.15;
              targetCamX = lastImp.x;
              targetCamY = Math.max(160, Math.min(350, lastImp.y));
            }

            anim.timedCues.forEach((cEvt, idx) => {
              if (!anim.firedCues.has(idx) && anim.step >= cEvt.step) {
                anim.firedCues.add(idx);
                playWeaponSpecialCue(cEvt.cue);
                if (cEvt.cue === "bounce" || cEvt.cue === "hopper") {
                  anim.shockwaves.push({
                    x: cEvt.x,
                    y: cEvt.y,
                    radius: 4,
                    maxRadius: 26,
                    color: cEvt.color ?? "#34D399",
                    alpha: 0.9
                  });
                } else if (cEvt.cue === "split") {
                  anim.flashes.push({
                    x: cEvt.x,
                    y: cEvt.y,
                    radius: 26,
                    life: 12,
                    maxLife: 12,
                    color: cEvt.color ?? "#FDE047"
                  });
                } else if (cEvt.cue === "burrow" || cEvt.cue === "drill") {
                  for (let d = 0; d < 14; d++) {
                    anim.particles.push({
                      x: cEvt.x + (Math.random() - 0.5) * 12,
                      y: cEvt.y,
                      vx: (Math.random() - 0.5) * 3.4,
                      vy: -1.8 - Math.random() * 2.8,
                      gravity: 0.14,
                      life: 26,
                      maxLife: 26,
                      color: d % 2 === 0 ? pal.terrainTop : "#FBBF24",
                      size: 2.6 + Math.random() * 2.5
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
                    terr[x] = Math.min(
                      POCKET_TERRAIN_HEIGHT - 12,
                      Math.round((terr[x] ?? 320) + depth)
                    );
                  } else {
                    const lift =
                      ratio *
                      (imp.mode === "mud"
                        ? Math.round((imp.heightDelta ?? 38) * 0.62)
                        : (imp.heightDelta ?? 48));
                    terr[x] = Math.max(76, Math.round((terr[x] ?? 320) - lift));
                  }
                }

                // Persist scorch / lava rim mark in terrain
                scorchMarksRef.current = [
                  ...scorchMarksRef.current.slice(-16),
                  { x: imp.x, radius: imp.radius, mode: imp.mode }
                ];

                anim.shake = Math.min(
                  15,
                  anim.shake + (imp.radius > 44 ? 13 : imp.radius > 30 ? 8.5 : 4.6)
                );
                if (imp.mode === "crater" && Object.keys(anim.tankXsAfter).length > 0) {
                  anim.tankXs = { ...anim.tankXsAfter };
                }

                // Apply hit reaction knock-tilt to nearby tanks
                for (const pid of s.playerOrder) {
                  const tx = anim.tankXs[pid] ?? s.tankX[pid] ?? 250;
                  if (Math.abs(tx - imp.x) <= imp.radius + 45) {
                    hitReactRef.current[pid] = (tx >= imp.x ? 1 : -1) * 0.28;
                  }
                }

                anim.flashes.push({
                  x: imp.x,
                  y: imp.y,
                  radius: imp.radius * 1.25,
                  life: 26,
                  maxLife: 26,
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
                  maxRadius:
                    imp.radius *
                    (anim.weaponId === "mega_nuke" || anim.weaponId === "thermobaric" ? 2.25 : 1.85),
                  color: imp.color,
                  alpha: 1
                });
                if (
                  anim.weaponId === "mega_nuke" ||
                  anim.weaponId === "thermobaric" ||
                  anim.weaponId === "big_bertha"
                ) {
                  anim.shockwaves.push({
                    x: imp.x,
                    y: imp.y,
                    radius: 2,
                    maxRadius: imp.radius * 1.45,
                    color: "#FFFBEB",
                    alpha: 0.95
                  });
                  anim.mushrooms.push({
                    x: imp.x,
                    y: imp.y,
                    life: 165,
                    maxLife: 165,
                    scale: Math.max(0.9, imp.radius / 40),
                    color: imp.color
                  });
                }

                const emberCount =
                  imp.mode === "dirt" || imp.mode === "mud" ? 24 : imp.radius > 40 ? 42 : 28;
                for (let k = 0; k < emberCount; k++) {
                  const a = (Math.PI * 2 * k) / emberCount + Math.random() * 0.35;
                  const spd = 1.6 + Math.random() * (imp.radius > 40 ? 7.0 : 5.2);
                  anim.particles.push({
                    x: imp.x,
                    y: imp.y,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd - 2.1,
                    gravity:
                      anim.weaponId === "plasma_orb" || anim.weaponId === "laser_beam"
                        ? 0.04
                        : 0.14,
                    life: 34 + Math.floor(Math.random() * 16),
                    maxLife: 50,
                    color:
                      imp.mode === "mud"
                        ? k % 2 === 0
                          ? "#78350F"
                          : "#451A03"
                        : imp.mode === "dirt"
                          ? k % 2 === 0
                            ? "#D97706"
                            : "#92400E"
                          : anim.weaponId === "acid_rain"
                            ? k % 2 === 0
                              ? "#84CC16"
                              : "#ECFCCB"
                            : k % 3 === 0
                              ? "#FFFBEB"
                              : k % 2 === 0
                                ? imp.color
                                : "#EF4444",
                    size: (imp.mode === "mud" ? 3.5 : 2.6) + Math.random() * 3.5,
                    glow: imp.mode === "crater" && k % 2 === 0
                  });
                }
                for (let sm = 0; sm < 10; sm++) {
                  anim.particles.push({
                    x: imp.x + (Math.random() - 0.5) * imp.radius * 0.7,
                    y: imp.y + (Math.random() - 0.5) * 10,
                    vx: (Math.random() - 0.5) * 0.9,
                    vy: -0.7 - Math.random() * 1.1,
                    gravity: -0.012,
                    life: 48,
                    maxLife: 48,
                    color:
                      anim.weaponId === "acid_rain"
                        ? "rgba(132, 204, 22, 0.52)"
                        : "rgba(15, 23, 42, 0.72)",
                    size: 7 + Math.random() * 9
                  });
                }

                const totalHit = Object.values(imp.damageByPlayer).reduce((a, b) => a + b, 0);
                playWeaponImpactSound(anim.weaponId, imp.mode, totalHit > 0, imp.radius);
                if (totalHit > 0) {
                  anim.floats.push({
                    x: imp.x,
                    y: imp.y - 26,
                    text: `+${totalHit} DMG!`,
                    life: 68,
                    color: "#FDE047"
                  });
                  triggerHaptic([40, 30, 80]);
                } else {
                  triggerHaptic(18);
                }
              }
            });

            if (
              prevStep < anim.impactEndStep &&
              anim.step >= anim.impactEndStep &&
              anim.summaryText
            ) {
              setShotOutcomeBanner({
                text: anim.summaryText,
                color: anim.summaryColor ?? "#F8FAFC"
              });
            }

            if (anim.step >= anim.maxStep) {
              anim.active = false;
              setIsPlayingShot(false);
              setReplayingHighlight(false);
              setShotOutcomeBanner(null);
              displayTerrainRef.current = [...s.terrain];
              if (s.phase === "aim") {
                latestRef.current.triggerTurnTransition(s.currentTurnId);
              }
            }
          }

          // Smooth camera pan/zoom interpolation (clamped safely inside viewport)
          const cam = camRef.current;
          cam.zoom += (targetZoom - cam.zoom) * 0.045;
          cam.cx += (targetCamX - cam.cx) * 0.055;
          cam.cy += (targetCamY - cam.cy) * 0.055;

          const vp = viewportRef.current;
          ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);

          // 1. Multi-layer Sky + Animated Aurora + Clouds
          const sky = ctx.createLinearGradient(0, 0, 0, vp.h);
          sky.addColorStop(0, pal.skyTop);
          sky.addColorStop(0.55, pal.skyMid);
          sky.addColorStop(1, pal.skyBottom);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, vp.w, vp.h);

          // Twinkling Starfield
          for (let i = 0; i < 48; i++) {
            const sx = (((i * 173 + 31) % 997) / 997) * vp.w;
            const sy = (((i * 79 + 19) % 421) / 421) * (vp.h * 0.54);
            const twinkle = 0.25 + 0.55 * Math.sin(timeMs * 0.002 + i * 1.7);
            ctx.fillStyle = `rgba(255,255,255,${twinkle.toFixed(2)})`;
            ctx.fillRect(sx, sy, i % 5 === 0 ? 2.2 : 1.4, i % 5 === 0 ? 2.2 : 1.4);
          }

          // Aurora Borealis Ribbons
          ctx.save();
          for (let band = 0; band < 2; band++) {
            const grad = ctx.createLinearGradient(0, vp.h * 0.05, 0, vp.h * 0.45);
            grad.addColorStop(0, "rgba(0,0,0,0)");
            grad.addColorStop(0.5, band === 0 ? pal.auroraA : pal.auroraB);
            grad.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(0, vp.h * 0.14);
            for (let x = 0; x <= vp.w; x += 28) {
              const t = x / Math.max(1, vp.w);
              const wave =
                Math.sin(t * 5.2 + timeMs * 0.0007 + band * 1.9) * vp.h * 0.065;
              ctx.lineTo(x, vp.h * (0.2 + band * 0.07) + wave);
            }
            ctx.lineTo(vp.w, vp.h * 0.48);
            ctx.lineTo(0, vp.h * 0.48);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // Soft Layered Drifting Clouds
          const windPush = (s.wind ?? (s.windDirection ?? 0) * 8) * 0.02;
          ctx.save();
          ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
          for (let c = 0; c < 5; c++) {
            const cxRaw =
              ((c * 210 + timeMs * (0.012 + windPush * 0.02)) % (vp.w + 180)) - 90;
            const cyCloud = vp.h * (0.14 + (c % 3) * 0.07);
            ctx.beginPath();
            ctx.ellipse(cxRaw, cyCloud, 56, 15, 0, 0, Math.PI * 2);
            ctx.ellipse(cxRaw - 26, cyCloud + 4, 34, 11, 0, 0, Math.PI * 2);
            ctx.ellipse(cxRaw + 28, cyCloud + 3, 38, 12, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Far Parallax Ridge + Near Ridge Silhouettes
          for (const [layerIdx, color, amp] of [
            [0, pal.ridgeFar, 38],
            [1, pal.ridgeNear, 24]
          ] as const) {
            ctx.beginPath();
            ctx.moveTo(0, vp.h);
            for (let x = 0; x <= vp.w; x += 24) {
              const t = x / Math.max(1, vp.w);
              const baseRidgeY = vp.offsetY + (215 + layerIdx * 28) * vp.scaleY;
              const ry =
                baseRidgeY +
                Math.sin(t * (6.8 + layerIdx * 2.4) + layerIdx) * amp * vp.scaleY +
                Math.cos(t * 14.5) * 14 * vp.scaleY;
              ctx.lineTo(x, ry);
            }
            ctx.lineTo(vp.w, vp.h);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.globalAlpha = layerIdx === 0 ? 0.55 : 0.72;
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          // World Coordinate Transform + Dynamic Camera Zoom (clamped cleanly)
          ctx.save();
          const halfViewW = POCKET_TERRAIN_WIDTH / (2 * cam.zoom);
          const halfViewH = POCKET_TERRAIN_HEIGHT / (2 * cam.zoom);
          const clampedCamX = Math.max(
            halfViewW,
            Math.min(POCKET_TERRAIN_WIDTH - halfViewW, cam.cx)
          );
          const clampedCamY = Math.max(
            halfViewH,
            Math.min(POCKET_TERRAIN_HEIGHT - halfViewH, cam.cy)
          );

          ctx.translate(vp.offsetX, vp.offsetY);
          ctx.scale(vp.scaleX, vp.scaleY);
          ctx.translate(POCKET_TERRAIN_WIDTH / 2, POCKET_TERRAIN_HEIGHT / 2);
          ctx.scale(cam.zoom, cam.zoom);
          ctx.translate(-clampedCamX, -clampedCamY);

          if (anim.shake > 0.2) {
            const sx = (Math.random() - 0.5) * anim.shake;
            const sy = (Math.random() - 0.5) * anim.shake;
            ctx.translate(sx, sy);
            anim.shake *= 0.86;
          } else {
            anim.shake = 0;
          }

          const worldLeft = -vp.offsetX / vp.scaleX - 100;
          const worldRight = (vp.w - vp.offsetX) / vp.scaleX + 100;
          const worldBottom = (vp.h - vp.offsetY) / vp.scaleY + 100;
          const spriteAspectFix = vp.scaleY / Math.max(0.01, vp.scaleX);

          // Glowing Volumetric Moon/Sun Orb
          const moonX = Math.min(worldRight - 140, POCKET_TERRAIN_WIDTH - 165);
          const moonY = Math.max(58, Math.min(92, -vp.offsetY / vp.scaleY + 76));
          ctx.save();
          ctx.translate(moonX, moonY);
          ctx.scale(spriteAspectFix, 1);
          const orbGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 62);
          orbGrad.addColorStop(0, "#FEF9C3");
          orbGrad.addColorStop(0.4, "rgba(253, 224, 71, 0.55)");
          orbGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = orbGrad;
          ctx.beginPath();
          ctx.arc(0, 0, 62, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FEF08A";
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Live Ambient Wind Motes
          const liveWind = s.wind ?? (s.windDirection ?? 0) * 10;
          if (Math.abs(liveWind) > 0) {
            ctx.save();
            ctx.strokeStyle = "rgba(226, 232, 240, 0.34)";
            ctx.lineCap = "round";
            for (const m of windMotesRef.current) {
              m.x += liveWind * 0.085 * m.speed;
              if (m.x > POCKET_TERRAIN_WIDTH) m.x = 0;
              if (m.x < 0) m.x = POCKET_TERRAIN_WIDTH;
              ctx.lineWidth = m.size;
              ctx.beginPath();
              ctx.moveTo(m.x, m.y);
              ctx.lineTo(m.x + Math.sign(liveWind) * Math.min(18, Math.abs(liveWind) * 0.9), m.y + 1);
              ctx.stroke();
            }
            ctx.restore();
          }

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

          // 2. Stratified 3D-Textured Foreground Cliff & Soil Strata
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

          // Stratified diagonal rock sediment ribbons clipped inside terrain
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = pal.terrainStrata;
          ctx.lineWidth = 8;
          for (let sy = 150; sy < POCKET_TERRAIN_HEIGHT + 40; sy += 26) {
            ctx.beginPath();
            for (let wx = 0; wx <= POCKET_TERRAIN_WIDTH; wx += 40) {
              const wy = sy + Math.sin(wx * 0.012 + sy * 0.05) * 14;
              if (wx === 0) ctx.moveTo(wx, wy);
              else ctx.lineTo(wx, wy);
            }
            ctx.stroke();
          }
          ctx.restore();

          // Grass tufts & Neon soil rim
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
          ctx.lineWidth = 7.5;
          ctx.globalAlpha = 0.55;
          ctx.stroke();
          ctx.globalAlpha = 1;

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
          ctx.lineWidth = 2.8;
          ctx.stroke();

          // Stylized grass blades on unscorched ridges
          ctx.strokeStyle = pal.grassColor;
          ctx.lineWidth = 1.6;
          for (let gx = 20; gx < POCKET_TERRAIN_WIDTH - 20; gx += 28) {
            const isScorched = scorchMarksRef.current.some(
              (sm) => sm.mode === "crater" && Math.abs(gx - sm.x) <= sm.radius + 6
            );
            if (isScorched) continue;
            const gy = terr[gx] ?? 320;
            const sway = Math.sin(timeMs * 0.004 + gx) * (liveWind * 0.14);
            ctx.beginPath();
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx - 2 + sway, gy - 5.5);
            ctx.moveTo(gx + 3, gy);
            ctx.lineTo(gx + 5 + sway, gy - 4.5);
            ctx.stroke();
          }

          // Persistent Glowing Scorch / Lava Craters
          for (const sm of scorchMarksRef.current) {
            if (sm.mode !== "crater") continue;
            const cMin = Math.max(0, Math.round(sm.x - sm.radius * 0.85));
            const cMax = Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(sm.x + sm.radius * 0.85));
            ctx.beginPath();
            for (let cx = cMin; cx <= cMax; cx += 3) {
              const cy = terr[cx] ?? 320;
              if (cx === cMin) ctx.moveTo(cx, cy);
              else ctx.lineTo(cx, cy);
            }
            ctx.strokeStyle = "#090D16";
            ctx.lineWidth = 6.5;
            ctx.lineCap = "round";
            ctx.stroke();
            ctx.strokeStyle = "rgba(249, 115, 22, 0.72)";
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }

          // 2b. Sticky Mud Zones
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
            ctx.lineWidth = 10;
            ctx.lineCap = "round";
            ctx.stroke();
            ctx.strokeStyle = "#B45309";
            ctx.lineWidth = 3.5;
            ctx.stroke();
          }

          // 3. Pulsing Spider Mines
          for (const mine of s.mines ?? []) {
            const my = terr[Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(mine.x)))] ?? mine.y;
            const pulse = 4 + Math.sin(timeMs * 0.008) * 1.4;
            ctx.fillStyle = "rgba(232, 121, 249, 0.28)";
            ctx.beginPath();
            ctx.arc(mine.x, my - 4, pulse + 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#E879F9";
            ctx.beginPath();
            ctx.arc(mine.x, my - 4, 4.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#FDF4FF";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          // 4. Protractor Reticle + Glowing Trajectory Arc
          if (s.phase === "aim" && s.currentTurnId === vid && !anim.active) {
            const myX = displayTankXRef.current[vid] ?? s.tankX[vid] ?? 240;
            const myY = (terr[Math.round(myX)] ?? 320) - 14;
            const rad = (curAngle * Math.PI) / 180;
            const weapColor = selW ? (POCKET_WEAPONS[selW]?.color ?? "#38BDF8") : "#38BDF8";

            ctx.save();
            ctx.translate(myX, myY);
            ctx.beginPath();
            ctx.arc(0, 0, 46, Math.PI, 0);
            ctx.strokeStyle = "rgba(148, 163, 184, 0.38)";
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);

            for (const degMark of [0, 30, 60, 90, 120, 150, 180]) {
              const mr = (degMark * Math.PI) / 180;
              ctx.beginPath();
              ctx.moveTo(Math.cos(mr) * 41, -Math.sin(mr) * 41);
              ctx.lineTo(Math.cos(mr) * 48, -Math.sin(mr) * 48);
              ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }

            const rayLen = 30 + (curPower / 100) * 32;
            ctx.beginPath();
            ctx.moveTo(Math.cos(rad) * 20, -Math.sin(rad) * 20);
            ctx.lineTo(Math.cos(rad) * rayLen, -Math.sin(rad) * rayLen);
            ctx.strokeStyle = weapColor;
            ctx.lineWidth = 2.4;
            ctx.globalAlpha = 0.85;
            ctx.stroke();
            ctx.restore();

            const isSniper = selW === "sniper";
            const isLaser = selW === "laser_beam";
            const modeG = s.config?.mode === "moon_low_g" ? 0.52 : 1;
            const spd = isSniper ? curPower * 6.8 : isLaser ? 980 : curPower * 6.0;
            const wScale = isSniper || isLaser ? 0 : 1.1;
            const gScale = (isSniper ? 0.62 : isLaser ? 0 : 1) * modeG;
            let px = myX + Math.cos(rad) * 22;
            let py = myY - Math.sin(rad) * 22;
            let vx = Math.cos(rad) * spd;
            let vy = -Math.sin(rad) * spd;

            const arcPts: { x: number; y: number }[] = [{ x: px, y: py }];
            const maxPreviewSteps = isLaser ? 18 : 28;
            for (let step = 1; step <= maxPreviewSteps; step++) {
              vx += liveWind * wScale * DT;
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
              ctx.globalAlpha = 0.92;
              ctx.lineWidth = 2.6;
              ctx.lineCap = "round";
              ctx.stroke();
              ctx.setLineDash([]);
              const tip = arcPts[arcPts.length - 1]!;
              ctx.strokeStyle = weapColor;
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            if (aimHudVisible) {
              ctx.save();
              const wLabel = selW && POCKET_WEAPONS[selW] ? ` · ${POCKET_WEAPONS[selW].name}` : "";
              const pillText = `${curAngle}°  |  ${curPower}%${wLabel}`;
              ctx.font = "900 11.5px system-ui, sans-serif";
              const tw = ctx.measureText(pillText).width + 18;
              const pxBox = Math.max(8, Math.min(POCKET_TERRAIN_WIDTH - tw - 8, myX - tw / 2));
              const pyBox = Math.max(8, myY - 66);
              ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
              ctx.strokeStyle = weapColor;
              ctx.lineWidth = 1.5;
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

          // 5. High-Detail Bevel-Shaded Multi-Part Tanks (Neon Edge + 3D Volume)
          s.playerOrder.forEach((pid, idx) => {
            const tx = anim.active
              ? (anim.tankXs[pid] ?? s.tankX[pid] ?? 240)
              : (displayTankXRef.current[pid] ?? s.tankX[pid] ?? 240);
            const rx = Math.max(8, Math.min(POCKET_TERRAIN_WIDTH - 9, Math.round(tx)));
            const isTankBuried = Boolean(s.buriedPlayers?.[pid]);
            const isTankMuddy = Boolean(s.muddiedPlayers?.[pid]);
            const burySink = isTankBuried ? 6 : isTankMuddy ? 3 : 0;
            const moveDelta = movingDeltas[pid] ?? 0;
            const isMoving = Math.abs(moveDelta) > 0.05;
            const wPhase = wheelPhaseRef.current[pid] ?? 0;
            const suspBob = isMoving ? Math.abs(Math.sin(wPhase * 1.4)) * -1.5 : 0;
            const drivePitch = isMoving ? -Math.sign(moveDelta) * 0.05 : 0;
            const hitTilt = hitReactRef.current[pid] ?? 0;
            const recoilDist =
              anim.active && anim.shooterId === pid && anim.step < 14
                ? Math.sin((anim.step / 14) * Math.PI) * 5.8
                : 0;
            const ty = (terr[rx] ?? 320) + burySink + suspBob;
            const slopeAngle =
              Math.atan2(
                (terr[Math.min(POCKET_TERRAIN_WIDTH - 1, rx + 8)] ?? ty) -
                  (terr[Math.max(0, rx - 8)] ?? ty),
                16
              ) * 0.65;

            const bodyColor = idx === 0 ? pal.p1Tank : pal.p2Tank;
            const bodyDark = idx === 0 ? pal.p1Dark : pal.p2Dark;
            const isTurn = s.phase === "aim" && s.currentTurnId === pid && !anim.active;
            const drawAngle =
              pid === vid && s.phase === "aim" && !anim.active
                ? curAngle
                : (s.liveAngles?.[pid] ?? (idx === 0 ? 45 : 135));
            const barrelRad = (drawAngle * Math.PI) / 180;

            ctx.save();
            ctx.translate(tx, ty);

            // Ground shadow
            ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
            ctx.beginPath();
            ctx.ellipse(0, 2, 24 * spriteAspectFix, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Thick Heavy Tapered Barrel + Muzzle Brake (true world angle)
            const barrelReach = Math.max(18, 32 - recoilDist);
            const bx1 = Math.cos(barrelRad) * -recoilDist * 0.5;
            const by1 = -15 + Math.sin(barrelRad) * recoilDist * 0.5;
            const bx2 = Math.cos(barrelRad) * barrelReach;
            const by2 = -15 - Math.sin(barrelRad) * barrelReach;
            ctx.beginPath();
            ctx.moveTo(bx1, by1);
            ctx.lineTo(bx2, by2);
            ctx.strokeStyle = "#0F172A";
            ctx.lineWidth = 8.4;
            ctx.lineCap = "round";
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(bx1, by1);
            ctx.lineTo(bx2, by2);
            ctx.strokeStyle = "#CBD5E1";
            ctx.lineWidth = 5.4;
            ctx.stroke();
            // Muzzle brake glow ring
            ctx.beginPath();
            ctx.arc(bx2, by2, 3.8, 0, Math.PI * 2);
            ctx.fillStyle = bodyColor;
            ctx.fill();
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Bold 1.25x Tank Body
            ctx.scale(spriteAspectFix * 1.25, 1.25);

            if (isTurn) {
              const pulseR = 28 + Math.sin(timeMs * 0.005) * 3;
              ctx.beginPath();
              ctx.arc(0, -11, pulseR, 0, Math.PI * 2);
              ctx.strokeStyle = "rgba(253, 224, 71, 0.6)";
              ctx.lineWidth = 2;
              ctx.stroke();
            }

            // Wind Pennant Flag
            ctx.strokeStyle = "#94A3B8";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-14, -16);
            ctx.lineTo(-14, -36);
            ctx.stroke();
            if ((s.windDirection ?? 0) !== 0) {
              const wave = Math.sin(timeMs * 0.012 + idx) * 2;
              ctx.fillStyle = "#FDE047";
              ctx.beginPath();
              ctx.moveTo(-14, -36);
              ctx.lineTo(-14 + (s.windDirection ?? 1) * 13, -31 + wave);
              ctx.lineTo(-14, -26);
              ctx.closePath();
              ctx.fill();
            }

            // Flexing Radio Antenna
            const antBend = -moveDelta * 2.5 + liveWind * 0.12 + Math.sin(timeMs * 0.008) * 0.8;
            ctx.strokeStyle = bodyColor;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(9, -16);
            ctx.quadraticCurveTo(9 + antBend * 0.5, -24, 10 + antBend, -31);
            ctx.stroke();

            ctx.rotate(slopeAngle + drivePitch + hitTilt);

            // Neon-outlined Heavy Armored Treads
            ctx.fillStyle = "#090D16";
            ctx.strokeStyle = bodyColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-20, -7.5, 40, 9.5, 4.8);
            ctx.fill();
            ctx.stroke();

            // Animated Crawling Track Links
            ctx.save();
            ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
            ctx.lineWidth = 1.4;
            ctx.setLineDash([2.5, 3.5]);
            ctx.lineDashOffset = -wPhase * 4.5;
            ctx.beginPath();
            ctx.roundRect(-18.2, -6, 36.4, 6.8, 3.4);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            // 5 Illuminated Spoked Bogie Wheels
            for (const wx of [-14, -7, 0, 7, 14]) {
              ctx.save();
              ctx.translate(wx, -2.7);
              ctx.rotate(wPhase);
              ctx.beginPath();
              ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
              ctx.fillStyle = "#E2E8F0";
              ctx.fill();
              ctx.strokeStyle = bodyDark;
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(-2, 0);
              ctx.lineTo(2, 0);
              ctx.moveTo(0, -2);
              ctx.lineTo(0, 2);
              ctx.stroke();
              ctx.restore();
            }

            // 3D Bevel-Shaded Armored Hull
            const hullGrad = ctx.createLinearGradient(0, -17, 0, -7);
            hullGrad.addColorStop(0, bodyColor);
            hullGrad.addColorStop(1, bodyDark);
            ctx.fillStyle = hullGrad;
            ctx.beginPath();
            ctx.roundRect(-16, -16, 32, 9.5, 4);
            ctx.fill();
            // Top Specular Highlight
            ctx.fillStyle = "rgba(255,255,255,0.42)";
            ctx.fillRect(-12, -14.8, 24, 2);
            // Hull Rivets
            ctx.fillStyle = "rgba(15, 23, 42, 0.6)";
            for (const rxDot of [-11, -5, 5, 11]) {
              ctx.fillRect(rxDot, -10.5, 1.4, 1.4);
            }

            // Sloped Bevel-Shaded Turret + Glowing Visor Slit
            const turGrad = ctx.createLinearGradient(0, -24, 0, -15);
            turGrad.addColorStop(0, "#FFFFFF");
            turGrad.addColorStop(0.28, bodyColor);
            turGrad.addColorStop(1, bodyDark);
            ctx.fillStyle = turGrad;
            ctx.beginPath();
            ctx.arc(0, -15.5, 9.2, Math.PI, 0);
            ctx.fill();
            // Visor glow
            ctx.fillStyle = "#FEF08A";
            ctx.fillRect(idx === 0 ? 2 : -6, -19.5, 4.5, 1.8);

            ctx.restore();

            if (isTankBuried || isTankMuddy) {
              ctx.save();
              ctx.fillStyle = isTankMuddy ? "#78350F" : "#92400E";
              ctx.beginPath();
              ctx.arc(tx, ty + 1, 22, Math.PI, 0);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = isTankMuddy ? "#B45309" : "#D97706";
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.font = "900 10px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.fillStyle = isTankMuddy ? "#F59E0B" : "#FBBF24";
              ctx.fillText(
                isTankMuddy ? "MUD BURIED (-20%)" : "BURIED (-20%)",
                tx,
                ty - 46
              );
              ctx.restore();
            }
          });

          // 6. Active Projectiles + Additive Glow
          if (anim.active) {
            if (
              (anim.weaponId === "laser_beam" || anim.weaponId === "ion_cannon") &&
              anim.points.length > 0 &&
              anim.step < 32
            ) {
              const lastPt = anim.points[anim.points.length - 1]!;
              ctx.save();
              const pulse = 1 + Math.sin(timeMs * 0.05) * 0.28;
              const fade = Math.max(0.15, 1 - anim.step / 32);
              ctx.globalCompositeOperation = "lighter";
              if (anim.weaponId === "ion_cannon") {
                const impX = anim.timedImpacts[0]?.impact.x ?? lastPt.x;
                const impY = anim.timedImpacts[0]?.impact.y ?? lastPt.y;
                ctx.globalAlpha = fade * 0.55;
                ctx.strokeStyle = "#0EA5E9";
                ctx.lineWidth = 34 * pulse;
                ctx.beginPath();
                ctx.moveTo(impX, 0);
                ctx.lineTo(impX, impY);
                ctx.stroke();
                ctx.globalAlpha = fade;
                ctx.strokeStyle = "#38BDF8";
                ctx.lineWidth = 14 * pulse;
                ctx.stroke();
                ctx.strokeStyle = "#FFFFFF";
                ctx.lineWidth = 5;
                ctx.stroke();
              } else {
                ctx.globalAlpha = fade * 0.55;
                ctx.strokeStyle = "#EC4899";
                ctx.lineWidth = 16 * pulse;
                ctx.beginPath();
                ctx.moveTo(anim.startX ?? lastPt.x, anim.startY ?? lastPt.y);
                ctx.lineTo(lastPt.x, lastPt.y);
                ctx.stroke();
                ctx.globalAlpha = fade;
                ctx.strokeStyle = "#FDF2F8";
                ctx.lineWidth = 3;
                ctx.stroke();
              }
              ctx.restore();
            }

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
              if (anim.step - lastShellStep > 24) continue;
              const trailPts = allShellPts.filter((p) => p.step >= anim.step - 36);
              if (trailPts.length >= 2) {
                for (let i = 1; i < trailPts.length; i++) {
                  const pPrev = trailPts[i - 1]!;
                  const pCur = trailPts[i]!;
                  const progress = i / trailPts.length;
                  ctx.beginPath();
                  ctx.moveTo(pPrev.x, pPrev.y);
                  ctx.lineTo(pCur.x, pCur.y);
                  ctx.strokeStyle =
                    i > trailPts.length - 4 ? "#FB923C" : pCur.color;
                  ctx.globalAlpha = Math.min(0.95, progress * 0.94);
                  ctx.lineWidth = Math.max(2.2, progress * 6.4);
                  ctx.lineCap = "round";
                  ctx.stroke();
                }
              }

              const stillFlying = anim.step - lastShellStep <= 3.2;
              if (stillFlying && trailPts.length >= 1) {
                const head = trailPts[trailPts.length - 1]!;
                const neck = trailPts[Math.max(0, trailPts.length - 2)]!;
                const heading = Math.atan2(head.y - neck.y, head.x - neck.x);

                if (Math.random() < 0.75) {
                  anim.particles.push({
                    x: head.x - Math.cos(heading) * 5,
                    y: head.y - Math.sin(heading) * 5,
                    vx: (Math.random() - 0.5) * 1.1,
                    vy: -0.2 + Math.random() * 0.7,
                    gravity: 0.04,
                    life: 16,
                    maxLife: 16,
                    color: Math.random() < 0.5 ? "#F97316" : head.color,
                    size: 2.5,
                    glow: true
                  });
                }

                // Dynamic Additive Lighting Halo around Warhead
                ctx.save();
                ctx.globalCompositeOperation = "lighter";
                const aura = ctx.createRadialGradient(head.x, head.y, 2, head.x, head.y, 24);
                aura.addColorStop(0, "rgba(255, 251, 235, 0.75)");
                aura.addColorStop(0.4, head.color);
                aura.addColorStop(1, "rgba(0, 0, 0, 0)");
                ctx.fillStyle = aura;
                ctx.beginPath();
                ctx.arc(head.x, head.y, 24, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                ctx.save();
                ctx.translate(head.x, head.y);
                ctx.rotate(heading);
                ctx.fillStyle = "#FFFBEB";
                ctx.beginPath();
                ctx.ellipse(0, 0, 7.2, 3.8, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }
            ctx.globalAlpha = 1;
          }

          // 7. Volumetric Mushroom Clouds, Additive Flashes, Shockwaves, Particles & Damage Badges
          anim.mushrooms = anim.mushrooms.filter((mc) => mc.life > 0);
          for (const mc of anim.mushrooms) {
            mc.life -= 1;
            const prog = 1 - mc.life / mc.maxLife;
            const alpha = mc.life < 32 ? mc.life / 32 : 0.92;
            const stemH = 82 * mc.scale * Math.min(1, prog * 2.2);
            const capW = 50 * mc.scale * (0.45 + Math.min(1, prog * 1.5) * 0.78);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = "rgba(251, 146, 60, 0.76)";
            ctx.fillRect(mc.x - 11 * mc.scale, mc.y - stemH, 22 * mc.scale, stemH);
            ctx.fillStyle = mc.color;
            ctx.beginPath();
            ctx.ellipse(mc.x, mc.y - stemH, capW, 22 * mc.scale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#FEF08A";
            ctx.beginPath();
            ctx.ellipse(mc.x, mc.y - stemH - 4, capW * 0.65, 12 * mc.scale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          anim.flashes = anim.flashes.filter((fl) => fl.life > 0);
          for (const fl of anim.flashes) {
            fl.life -= 1;
            const t = fl.life / fl.maxLife;
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = t * 0.92;
            const fg = ctx.createRadialGradient(
              fl.x,
              fl.y,
              2,
              fl.x,
              fl.y,
              fl.radius * (1.4 - t * 0.3)
            );
            fg.addColorStop(0, "#FFFFFF");
            fg.addColorStop(0.45, fl.color);
            fg.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(fl.x, fl.y, fl.radius * (1.4 - t * 0.3), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          anim.shockwaves = anim.shockwaves.filter((sw) => sw.alpha > 0.05);
          for (const sw of anim.shockwaves) {
            sw.radius += (sw.maxRadius - sw.radius) * 0.11;
            sw.alpha *= 0.935;
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = sw.alpha;
            ctx.strokeStyle = sw.color;
            ctx.lineWidth = 3.5;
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
            ctx.save();
            if (p.glow) ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.globalAlpha = 1;

          anim.floats = anim.floats.filter((f) => f.life > 0);
          for (const f of anim.floats) {
            f.y -= 0.45;
            f.life -= 1;
            ctx.globalAlpha = Math.min(1, f.life / 18);
            ctx.font = "900 20px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.strokeStyle = "#0F172A";
            ctx.lineWidth = 4.5;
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
    const tx = displayTankXRef.current[viewerId] ?? state.tankX[viewerId] ?? 240;
    const ty = (displayTerrainRef.current[Math.round(tx)] ?? 320) - 14;
    const dx = cx - tx;
    const dy = ty - cy;
    let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    if (deg < 0) deg = dx >= 0 ? 5 : 175;
    const clampedDeg = Math.max(5, Math.min(175, deg));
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

          {/* Floating Showcase Top HUD Overlay */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-center gap-1 px-2 pt-1.5 sm:px-4 sm:pt-2">
            {(() => {
              const p1Id = state.playerOrder[0];
              const p2Id = state.playerOrder[1];
              const p1 = players.find((p) => p.id === p1Id);
              const p2 = players.find((p) => p.id === p2Id);
              const p1Turn = effectiveTurnId === p1Id && state.phase !== "match_over";
              const p2Turn = effectiveTurnId === p2Id && state.phase !== "match_over";
              return (
                <>
                  <div className="flex w-full max-w-6xl items-center justify-between gap-1.5 sm:gap-3">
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

                    <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-2">
                      <div className="flex items-center gap-1.5 rounded-full border border-indigo-400/45 bg-slate-950/85 px-2.5 py-1 shadow-lg backdrop-blur sm:gap-2.5 sm:px-3.5">
                        <span className="rounded-full bg-gradient-to-r from-cyan-400 to-amber-300 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
                          ULTRA
                        </span>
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
                      </div>
                      <div className="hidden sm:block">
                        <TurnTimer
                          turnDeadline={turnDeadline}
                          pausedRemainingMs={null}
                          isPlaying={state.phase !== "match_over"}
                        />
                      </div>
                    </div>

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

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <div className="sm:hidden">
                      <TurnTimer
                        turnDeadline={turnDeadline}
                        pausedRemainingMs={null}
                        isPlaying={state.phase !== "match_over"}
                      />
                    </div>
                    {(showAimHud || isPlayingShot || turnNotice) && !shotOutcomeBanner && (
                      <span
                        className={`rounded-full border px-3 py-0.5 text-[10.5px] font-black backdrop-blur transition-all duration-500 ${
                          turnNotice?.isMine
                            ? "border-emerald-300/75 bg-emerald-950/90 text-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.45)]"
                            : isPlayingShot
                              ? "border-amber-300/55 bg-slate-950/90 text-amber-200"
                              : "border-white/15 bg-slate-950/80 text-cyan-100"
                        }`}
                      >
                        {isPlayingShot
                          ? `🚀 ${POCKET_WEAPONS[state.lastShotReplay?.weaponId ?? "single_shot"]?.name ?? "Shell"} in flight...`
                          : turnNotice
                            ? turnNotice.text
                            : state.lastEvent}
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
        </div>

        {/* Weapon Draft Modal */}
        {state.phase === "draft" && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-2 sm:p-5 backdrop-blur-sm">
            <div className="flex max-h-[88vh] w-full max-w-6xl flex-col rounded-2xl border-2 border-cyan-400/55 bg-[#0B112B]/95 p-3 sm:p-4 shadow-[0_0_50px_rgba(34,211,238,0.3)]">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-base">⚡</span>
                  <h3 className="text-sm font-black tracking-wide text-white sm:text-base">
                    {isMyTurn
                      ? `Tank Ultra ${state.config.draftMode === "snake" ? "Snake" : "Alternating"} Draft`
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

        {/* Unified Bottom Fire Deck */}
        {state.phase === "aim" && (
          <div className="relative flex flex-col gap-1.5">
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

            <div
              className={`mx-auto flex w-full max-w-6xl flex-col gap-1.5 border-t border-indigo-400/30 bg-[#070B1E]/95 px-2.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(0,0,0,0.6)] backdrop-blur transition-all duration-500 sm:px-4 ${
                controlsReady
                  ? "opacity-100 ring-1 ring-inset ring-cyan-400/20"
                  : "opacity-60 saturate-50"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-[#0C1538]/95 px-2 py-1">
                  <button
                    type="button"
                    disabled={!controlsReady || myMovesLeft <= 0}
                    onClick={() => {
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
                    disabled={!controlsReady || myMovesLeft <= 0}
                    onClick={() => {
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

                {!controlsReady && (
                  <span className="rounded-full border border-amber-400/35 bg-slate-900/90 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200 transition-all duration-300">
                    {isPlayingShot
                      ? "🚀 Shot in flight..."
                      : turnHandoffHold
                        ? "⚡ Switching control..."
                        : "⏳ Opponent aiming"}
                  </span>
                )}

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

              <div className="grid grid-cols-2 items-stretch gap-1.5 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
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
                      disabled={!controlsReady}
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
                      disabled={!controlsReady}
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
                      disabled={!controlsReady}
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
                      disabled={!controlsReady}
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
                      disabled={!controlsReady}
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
                      disabled={!controlsReady}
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

                <button
                  type="button"
                  disabled={!controlsReady || !activeWeaponId}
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
                  className="col-span-2 flex h-10 items-center justify-center gap-2 rounded-2xl border-2 border-amber-300/80 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-6 text-sm font-black uppercase tracking-wider text-white shadow-[0_0_26px_rgba(249,115,22,0.6)] transition-all duration-300 hover:brightness-110 active:scale-95 disabled:opacity-40 sm:col-span-1 sm:h-12 md:px-8 md:text-base"
                >
                  🎯 {isPlayingShot ? "FIRING..." : turnHandoffHold ? "READYING..." : "FIRE!"}
                </button>
              </div>
            </div>
          </div>
        )}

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
        open={
          state.phase === "match_over" &&
          !isPlayingShot &&
          !replayingHighlight &&
          !hasPendingReplay
        }
        title="Tank Ultra Commander!"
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
