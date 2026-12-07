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
  pointsByShell: Map<number, ProjectileTracePoint[]>;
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
  const biome = resolveTerrainBiome(state.config);
  const palette: UltraPalette & { biome: TerrainBiomeTheme } = {
    ...(ULTRA_PALETTES[boardThemeId] ?? ULTRA_PALETTES["cyber-cyan"]),
    skyTop: biome.skyTop,
    skyMid: biome.skyMid,
    skyBottom: biome.skyBottom,
    auroraA: biome.auroraA,
    auroraB: biome.auroraB,
    ridgeFar: biome.ridgeFar,
    ridgeNear: biome.ridgeNear,
    terrainTop: biome.terrainTop,
    terrainMid: biome.terrainMid,
    terrainBottom: biome.terrainBottom,
    terrainStrata: biome.terrainStrata,
    terrainCrust: biome.terrainCrust,
    terrainStroke: biome.terrainStroke,
    grassColor: biome.grassColor,
    p1Tank: biome.p1Tank,
    p1Dark: biome.p1Dark,
    p2Tank: biome.p2Tank,
    p2Dark: biome.p2Dark,
    biome
  };

  const [angle, setAngle] = useState<number>(state.myLastAngle ?? 45);
  const [power, setPower] = useState<number>(state.myLastPower ?? 64);
  const [selectedWeapon, setSelectedWeapon] = useState<PocketWeaponId | null>(
    state.myArsenal?.[0] ?? null
  );
  const [isDraggingAim, setIsDraggingAim] = useState(false);
  const [isPlayingShot, setIsPlayingShot] = useState(false);
  const [completedShotSeq, setCompletedShotSeq] = useState<number>(
    state.lastShotReplay?.seq ?? 0
  );
  const [turnHandoffHold, setTurnHandoffHold] = useState(false);
  const [matchEndSettling, setMatchEndSettling] = useState(false);
  const [turnNotice, setTurnNotice] = useState<{ text: string; isMine: boolean } | null>(null);
  const [showWeaponDrawer, setShowWeaponDrawer] = useState(false);
  const [replayingHighlight, setReplayingHighlight] = useState(false);
  const replayingHighlightRef = useRef<boolean>(false);
  const preReviewScorchRef = useRef<ScorchMark[]>([]);
  const lastMineBlastSeqRef = useRef<number>(state.lastMineBlast?.seq ?? 0);
  const lastMoveSoundAtRef = useRef<number>(0);
  const [showAimHud, setShowAimHud] = useState(true);
  const aimHudTimerRef = useRef<number | null>(null);
  const turnHandoffTimerRef = useRef<number | null>(null);
  const turnNoticeTimerRef = useRef<number | null>(null);
  const matchEndTimerRef = useRef<number | null>(null);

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
    setTurnHandoffHold(true);
    setTurnNotice(null);
    turnHandoffTimerRef.current = window.setTimeout(() => {
      setTurnHandoffHold(false);
      turnHandoffTimerRef.current = null;
      if (mine) {
        setTurnNotice({
          text: "YOUR TURN",
          isMine: true
        });
        playSound("turn");
        triggerHaptic(10);
        turnNoticeTimerRef.current = window.setTimeout(() => {
          setTurnNotice(null);
          turnNoticeTimerRef.current = null;
        }, 1600);
      }
    }, 520);
  };

  const triggerMatchEndSettle = () => {
    if (matchEndTimerRef.current !== null) {
      window.clearTimeout(matchEndTimerRef.current);
    }
    setMatchEndSettling(true);
    matchEndTimerRef.current = window.setTimeout(() => {
      setMatchEndSettling(false);
      matchEndTimerRef.current = null;
      const curState = latestRef.current.state;
      const curVid = latestRef.current.viewerId;
      const won = curState.winnerIds.includes(curVid);
      const draw = curState.winnerIds.length !== 1;
      playSound(won ? "win" : draw ? "draw" : "loss");
      triggerHaptic([15, 25, 20]);
    }, 820);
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
      if (matchEndTimerRef.current !== null) {
        window.clearTimeout(matchEndTimerRef.current);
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
  const terrainDirtyRef = useRef<boolean>(true);
  const skyCacheRef = useRef<{ canvas: HTMLCanvasElement; key: string } | null>(null);
  const terrainCacheRef = useRef<{ canvas: HTMLCanvasElement; key: string } | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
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
  const aimAlphaRef = useRef<number>(1);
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
    pointsByShell: new Map(),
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
  const activeReplaySeqRef = useRef<number>(state.lastShotReplay?.seq ?? 0);

  const [shotOutcomeBanner, setShotOutcomeBanner] = useState<{
    text: string;
    color: string;
  } | null>(null);

  const me = players.find((p) => p.id === viewerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = state.currentTurnId === viewerId;
  const controlsReady = isMyTurn && !isPlayingShot && !turnHandoffHold && state.phase === "aim";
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
    turnHandoffHold,
    triggerTurnTransition,
    triggerMatchEndSettle
  });
  latestRef.current = {
    state,
    viewerId,
    angle,
    power,
    selectedWeapon: activeWeaponId,
    palette,
    showAimHud,
    turnHandoffHold,
    triggerTurnTransition,
    triggerMatchEndSettle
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
    terrainDirtyRef.current = true;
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
      recordTrace: true,
      ultraMud: true
    });

    const maxPointStep = sim.points[sim.points.length - 1]?.step ?? 0;
    const maxImpactStep =
      sim.timedImpacts[sim.timedImpacts.length - 1]?.step ?? 0;
    const impactEndStep = Math.max(maxPointStep, maxImpactStep);
    const maxStep = impactEndStep + 34;

    const pointsByShell = new Map<number, ProjectileTracePoint[]>();
    for (const pt of sim.points) {
      const sid = pt.shellId ?? 0;
      let list = pointsByShell.get(sid);
      if (!list) {
        list = [];
        pointsByShell.set(sid, list);
      }
      list.push(pt);
    }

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
    if (matchEndTimerRef.current !== null) {
      window.clearTimeout(matchEndTimerRef.current);
      matchEndTimerRef.current = null;
    }
    setTurnHandoffHold(false);
    setMatchEndSettling(false);
    setShowWeaponDrawer(false);
    setTurnNotice(null);
    setShotOutcomeBanner(null);
    activeReplaySeqRef.current = replay.seq;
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
      pointsByShell,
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
    const prevPhase = prevPhaseRef.current;
    const isFreshRematch =
      !replay &&
      (lastSeenSeqRef.current > 0 ||
        (prevPhase === "match_over" && state.phase !== "match_over"));
    prevPhaseRef.current = state.phase;

    if (prevPhase === "draft" && state.phase === "aim" && !replay) {
      triggerTurnTransition(state.currentTurnId);
    }

    if (!replay) {
      if (isFreshRematch) {
        lastSeenSeqRef.current = 0;
        activeReplaySeqRef.current = 0;
        setCompletedShotSeq(0);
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
        setMatchEndSettling(false);
        setReplayingHighlight(false);
        setShowWeaponDrawer(false);
        setAngle(state.myLastAngle ?? 45);
        setPower(state.myLastPower ?? 64);
        setSelectedWeapon(state.myArsenal?.[0] ?? null);
      }
      if (!animRef.current.active) {
        displayTerrainRef.current = [...state.terrain];
        terrainDirtyRef.current = true;
      }
      return;
    }
    if (replay.seq === lastSeenSeqRef.current) {
      if (!animRef.current.active) {
        displayTerrainRef.current = [...state.terrain];
        terrainDirtyRef.current = true;
      }
      return;
    }

    lastSeenSeqRef.current = replay.seq;
    startReplayAnimation(replay, replay.terrainBefore ?? displayTerrainRef.current);
  }, [state.lastShotReplay, state.terrain, state.phase]);

  useEffect(() => {
    if (state.phase === "match_over") {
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
      if (anyMoved && Date.now() - lastMoveSoundAtRef.current > 240) {
        playSound("tank_move");
      }
    } else {
      lastServerTankXRef.current = { ...state.tankX };
    }
  }, [state.phase, state.tankX, state.playerOrder]);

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
      radius: blast.radius * 1.3,
      life: 22,
      maxLife: 22,
      color: "#E879F9"
    });
    anim.shockwaves.push({
      x: blast.x,
      y: blast.y,
      radius: 4,
      maxRadius: blast.radius * 1.9,
      color: "#E879F9",
      alpha: 0.95
    });
    anim.floats.push({
      x: blast.x,
      y: blast.y - 24,
      text: `+${blast.damage} MINE!`,
      life: 62,
      color: "#F0ABFC"
    });
    for (let k = 0; k < 24; k++) {
      const a = (Math.PI * 2 * k) / 24 + Math.random() * 0.3;
      const spd = 1.6 + Math.random() * 4.5;
      anim.particles.push({
        x: blast.x,
        y: blast.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 2,
        gravity: 0.13,
        life: 32,
        maxLife: 32,
        color: k % 2 === 0 ? "#E879F9" : "#FDE047",
        size: 3 + Math.random() * 2.5,
        glow: true
      });
    }
    terrainDirtyRef.current = true;
  }, [state.lastMineBlast]);

  // Keyboard Movement & Aim
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!controlsReady || state.phase !== "aim") return;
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
  }, [controlsReady, state.phase, state.movesRemaining, viewerId, sendGameAction]);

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
      const rawDt = lastFrameTimeRef.current ? timeMs - lastFrameTimeRef.current : 16.667;
      lastFrameTimeRef.current = timeMs;
      const dt60 = Math.min(2.4, Math.max(0.25, rawDt / 16.667));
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
            showAimHud: aimHudVisible,
            turnHandoffHold: inHandoff
          } = latestRef.current;
          const anim = animRef.current;
          const terr = displayTerrainRef.current;

          // Smooth tank drive + wheel spin + exhaust (dt60 normalized)
          const movingDeltas: Record<string, number> = {};
          s.playerOrder.forEach((pid) => {
            const targetX = anim.active
              ? (anim.tankXs[pid] ?? s.tankX[pid] ?? 120)
              : (s.tankX[pid] ?? 120);
            const prevX = displayTankXRef.current[pid] ?? targetX;
            const delta = targetX - prevX;
            if (Math.abs(delta) > 0.35) {
              const speed = Math.min(1.3, Math.max(0.45, Math.abs(delta) * 0.075)) * dt60;
              const moveStep = Math.sign(delta) * Math.min(Math.abs(delta), speed);
              const stepX = prevX + moveStep;
              displayTankXRef.current[pid] = stepX;
              movingDeltas[pid] = moveStep;
              wheelPhaseRef.current[pid] = (wheelPhaseRef.current[pid] ?? 0) + moveStep * 0.34;
              const gy =
                terr[Math.max(0, Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(stepX)))] ?? 320;
              const inWater = gy > 356;
              if (Math.random() < 0.72 * dt60) {
                anim.particles.push({
                  x: stepX - Math.sign(moveStep) * 19,
                  y: gy - 1,
                  vx: -Math.sign(moveStep) * (0.6 + Math.random() * 1.4),
                  vy: -0.65 - Math.random() * 1.25,
                  gravity: 0.07,
                  life: 24,
                  maxLife: 24,
                  color: inWater
                    ? "#38BDF8"
                    : Math.random() < 0.55
                      ? pal.terrainTop
                      : "rgba(226, 232, 240, 0.75)",
                  size: 2.2 + Math.random() * 2.4
                });
              }
              if (Math.random() < 0.55 * dt60) {
                anim.particles.push({
                  x: stepX - Math.sign(moveStep) * 16,
                  y: gy - 22,
                  vx: -Math.sign(moveStep) * (0.28 + Math.random() * 0.45),
                  vy: -0.75 - Math.random() * 0.65,
                  gravity: -0.014,
                  life: 28,
                  maxLife: 28,
                  color: "rgba(148, 163, 184, 0.5)",
                  size: 3.4 + Math.random() * 2.8
                });
              }
            } else {
              displayTankXRef.current[pid] = targetX;
              movingDeltas[pid] = 0;
            }
          });

          // Decay hit-reaction tilt
          const hitDecay = Math.pow(0.88, dt60);
          for (const pid of s.playerOrder) {
            if ((hitReactRef.current[pid] ?? 0) !== 0) {
              hitReactRef.current[pid] *= hitDecay;
              if (Math.abs(hitReactRef.current[pid]!) < 0.005) {
                hitReactRef.current[pid] = 0;
              }
            }
          }

          // Track gentle, smooth camera focus during flight & impact
          let targetZoom = 1;
          let targetCamX = POCKET_TERRAIN_WIDTH / 2;
          let targetCamY = POCKET_TERRAIN_HEIGHT / 2;

          if (anim.active) {
            const prevStep = anim.step;
            anim.step += 0.72 * dt60;

            const activeFlightPts = anim.points.filter(
              (pt) => pt.step <= anim.step && pt.step >= anim.step - 6
            );
            if (activeFlightPts.length > 0 && anim.step < anim.impactEndStep) {
              const lead = activeFlightPts[activeFlightPts.length - 1]!;
              targetZoom = 1.09;
              targetCamX = lead.x;
              targetCamY = Math.max(130, Math.min(340, lead.y));
            } else if (
              anim.timedImpacts.length > 0 &&
              anim.step >= anim.impactEndStep &&
              anim.step < anim.impactEndStep + 34
            ) {
              const lastImp = anim.timedImpacts[anim.timedImpacts.length - 1]!.impact;
              targetZoom = lastImp.radius > 40 ? 1.15 : 1.11;
              targetCamX = lastImp.x;
              targetCamY = Math.max(165, Math.min(345, lastImp.y));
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
                } else if (cEvt.cue === "freeze" || cEvt.cue === "vortex" || cEvt.cue === "sonic" || cEvt.cue === "lightning") {
                  anim.shockwaves.push({
                    x: cEvt.x,
                    y: cEvt.y,
                    radius: 6,
                    maxRadius: cEvt.cue === "lightning" ? 54 : 42,
                    color: cEvt.color ?? "#38BDF8",
                    alpha: 0.95
                  });
                  anim.flashes.push({
                    x: cEvt.x,
                    y: cEvt.y,
                    radius: 30,
                    life: 16,
                    maxLife: 16,
                    color: cEvt.color ?? "#E0F2FE"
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
                        ? Math.round((imp.heightDelta ?? 68) * 0.92)
                        : (imp.heightDelta ?? 50));
                    terr[x] = Math.max(76, Math.round((terr[x] ?? 320) - lift));
                  }
                }
                terrainDirtyRef.current = true;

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
                  imp.mode === "mud" ? 38 : imp.mode === "dirt" ? 28 : imp.radius > 40 ? 44 : 28;
                const hitWater = imp.y >= 354;
                for (let k = 0; k < emberCount; k++) {
                  const a = (Math.PI * 2 * k) / emberCount + Math.random() * 0.35;
                  const spd = 1.6 + Math.random() * (imp.radius > 40 ? 6.8 : 5.0);
                  anim.particles.push({
                    x: imp.x,
                    y: imp.y,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd - (imp.mode === "mud" ? 2.6 : 2.1),
                    gravity:
                      anim.weaponId === "plasma_orb" || anim.weaponId === "laser_beam"
                        ? 0.04
                        : 0.14,
                    life: 36 + Math.floor(Math.random() * 18),
                    maxLife: 54,
                    color:
                      imp.mode === "mud"
                        ? k % 3 === 0
                          ? "#2A1205"
                          : k % 2 === 0
                            ? "#5C2E11"
                            : "#92400E"
                        : imp.mode === "dirt"
                          ? k % 2 === 0
                            ? "#D97706"
                            : "#92400E"
                          : hitWater && k % 3 === 0
                            ? "#38BDF8"
                            : anim.weaponId === "acid_rain"
                              ? k % 2 === 0
                                ? "#84CC16"
                                : "#ECFCCB"
                              : k % 3 === 0
                                ? "#FFFBEB"
                                : k % 2 === 0
                                  ? imp.color
                                  : "#EF4444",
                    size: (imp.mode === "mud" ? 4.4 : 2.6) + Math.random() * 3.8,
                    glow: imp.mode === "crater" && !hitWater && k % 2 === 0
                  });
                }
                if (hitWater && imp.mode === "crater") {
                  for (let w = 0; w < 16; w++) {
                    anim.particles.push({
                      x: imp.x + (Math.random() - 0.5) * 28,
                      y: 356,
                      vx: (Math.random() - 0.5) * 3.5,
                      vy: -3.2 - Math.random() * 4.0,
                      gravity: 0.16,
                      life: 32,
                      maxLife: 32,
                      color: w % 2 === 0 ? "#BAE6FD" : "#0EA5E9",
                      size: 2.8 + Math.random() * 3
                    });
                  }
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
              setShotOutcomeBanner(null);
              displayTerrainRef.current = [...s.terrain];
              terrainDirtyRef.current = true;
              if (replayingHighlightRef.current) {
                replayingHighlightRef.current = false;
                scorchMarksRef.current = [...preReviewScorchRef.current];
                setReplayingHighlight(false);
              } else {
                setCompletedShotSeq((prev) => Math.max(prev, activeReplaySeqRef.current));
                if (s.phase === "aim") {
                  latestRef.current.triggerTurnTransition(s.currentTurnId);
                } else if (s.phase === "match_over") {
                  latestRef.current.triggerMatchEndSettle();
                }
              }
            }
          }

          // Smooth gentle camera pan/zoom interpolation (dt60 stabilized, no snappy zoom)
          const cam = camRef.current;
          const zoomEase = 1 - Math.pow(1 - 0.020, dt60);
          const panEase = 1 - Math.pow(1 - 0.026, dt60);
          cam.zoom += (targetZoom - cam.zoom) * zoomEase;
          cam.cx += (targetCamX - cam.cx) * panEase;
          cam.cy += (targetCamY - cam.cy) * panEase;

          const vp = viewportRef.current;
          ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);

          // 1. Cached Static Sky, Stars & Parallax Ridges (zero per-frame gradient GC)
          const activeBiome = (pal as typeof pal & { biome?: TerrainBiomeTheme }).biome ?? resolveTerrainBiome(s.config);
          const skyKey = `${Math.round(vp.w)}_${Math.round(vp.h)}_${vp.dpr}_${Math.round(vp.offsetY)}_${vp.scaleY.toFixed(3)}_${activeBiome.id}`;
          if (!skyCacheRef.current || skyCacheRef.current.key !== skyKey) {
            const off =
              skyCacheRef.current?.canvas ?? document.createElement("canvas");
            off.width = Math.max(1, Math.round(vp.w * vp.dpr));
            off.height = Math.max(1, Math.round(vp.h * vp.dpr));
            const sctx = off.getContext("2d");
            if (sctx) {
              sctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
              const sky = sctx.createLinearGradient(0, 0, 0, vp.h);
              sky.addColorStop(0, pal.skyTop);
              sky.addColorStop(0.55, pal.skyMid);
              sky.addColorStop(1, pal.skyBottom);
              sctx.fillStyle = sky;
              sctx.fillRect(0, 0, vp.w, vp.h);

              if (activeBiome.showStars) {
                for (let i = 0; i < 48; i++) {
                  const sx = (((i * 173 + 31) % 997) / 997) * vp.w;
                  const sy = (((i * 79 + 19) % 421) / 421) * (vp.h * 0.54);
                  sctx.fillStyle = `rgba(255,255,255,${(0.32 + (i % 4) * 0.14).toFixed(2)})`;
                  sctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1.3, i % 5 === 0 ? 2 : 1.3);
                }
              }

              for (const [layerIdx, color, amp] of [
                [0, pal.ridgeFar, 38],
                [1, pal.ridgeNear, 24]
              ] as const) {
                sctx.beginPath();
                sctx.moveTo(0, vp.h);
                for (let x = 0; x <= vp.w; x += 24) {
                  const t = x / Math.max(1, vp.w);
                  const baseRidgeY = vp.offsetY + (215 + layerIdx * 28) * vp.scaleY;
                  const ry =
                    baseRidgeY +
                    Math.sin(t * (6.8 + layerIdx * 2.4) + layerIdx) * amp * vp.scaleY +
                    Math.cos(t * 14.5) * 14 * vp.scaleY;
                  sctx.lineTo(x, ry);
                }
                sctx.lineTo(vp.w, vp.h);
                sctx.closePath();
                sctx.fillStyle = color;
                sctx.globalAlpha = layerIdx === 0 ? 0.55 : 0.72;
                sctx.fill();
                sctx.globalAlpha = 1;
              }
            }
            skyCacheRef.current = { canvas: off, key: skyKey };
          }
          ctx.drawImage(skyCacheRef.current.canvas, 0, 0, vp.w, vp.h);

          // Twinkling highlight stars (only night/cosmos/volcanic skies)
          if (activeBiome.showStars) {
            for (let i = 0; i < 12; i++) {
              const sx = (((i * 257 + 71) % 997) / 997) * vp.w;
              const sy = (((i * 113 + 29) % 421) / 421) * (vp.h * 0.48);
              const twinkle = 0.25 + 0.6 * Math.sin(timeMs * 0.0025 + i * 1.9);
              ctx.fillStyle = `rgba(255,255,255,${twinkle.toFixed(2)})`;
              ctx.fillRect(sx, sy, 2, 2);
            }
          }

          // Lightweight Aurora Ribbons
          ctx.save();
          for (let band = 0; band < 2; band++) {
            ctx.fillStyle = band === 0 ? pal.auroraA : pal.auroraB;
            ctx.globalAlpha = 0.45;
            ctx.beginPath();
            ctx.moveTo(0, vp.h * 0.14);
            for (let x = 0; x <= vp.w; x += 36) {
              const t = x / Math.max(1, vp.w);
              const wave =
                Math.sin(t * 5.2 + timeMs * 0.0006 + band * 1.9) * vp.h * 0.06;
              ctx.lineTo(x, vp.h * (0.2 + band * 0.07) + wave);
            }
            ctx.lineTo(vp.w, vp.h * 0.42);
            ctx.lineTo(0, vp.h * 0.42);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // Soft Layered Drifting Clouds
          const windPush = (s.wind ?? (s.windDirection ?? 0) * 8) * 0.02;
          if (activeBiome.showClouds) {
            ctx.save();
            ctx.fillStyle = activeBiome.cloudTint;
            for (let c = 0; c < 5; c++) {
              const cxRaw =
                ((c * 210 + timeMs * (0.01 + windPush * 0.018)) % (vp.w + 180)) - 90;
              const cyCloud = vp.h * (0.14 + (c % 3) * 0.07);
              ctx.beginPath();
              ctx.ellipse(cxRaw, cyCloud, 56, 14, 0, 0, Math.PI * 2);
              ctx.ellipse(cxRaw - 26, cyCloud + 4, 34, 10, 0, 0, Math.PI * 2);
              ctx.ellipse(cxRaw + 28, cyCloud + 3, 38, 11, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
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
            anim.shake *= Math.pow(0.86, dt60);
          } else {
            anim.shake = 0;
          }

          const spriteAspectFix = vp.scaleY / Math.max(0.01, vp.scaleX);
          const WATER_LEVEL = 358;
          const CACHE_PAD_X = 240;

          // Volumetric Moon / Sun Orb + Biome Scenery Backdrop (Earth planet, volcano, glacier spires)
          const moonX = activeBiome.id === "desert_dunes" ? POCKET_TERRAIN_WIDTH * 0.62 : POCKET_TERRAIN_WIDTH - 165;
          const moonY = activeBiome.id === "desert_dunes" ? 132 : 74;
          ctx.save();
          ctx.translate(moonX, moonY);
          ctx.scale(spriteAspectFix, 1);
          ctx.fillStyle = activeBiome.orbOuter;
          ctx.beginPath();
          ctx.arc(0, 0, activeBiome.id === "desert_dunes" ? 64 : 48, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = activeBiome.orbCore;
          ctx.beginPath();
          ctx.arc(0, 0, activeBiome.id === "desert_dunes" ? 30 : 21, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          drawBiomeBackdropExtras(
            ctx,
            activeBiome,
            vp.w,
            vp.h,
            POCKET_TERRAIN_WIDTH,
            spriteAspectFix,
            timeMs
          );

          // Live Ambient Wind Motes
          const liveWind = s.wind ?? (s.windDirection ?? 0) * 10;
          if (Math.abs(liveWind) > 0) {
            ctx.save();
            ctx.strokeStyle = "rgba(226, 232, 240, 0.32)";
            ctx.lineCap = "round";
            for (const m of windMotesRef.current) {
              m.x += liveWind * 0.08 * m.speed * dt60;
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

          // 2. Cached High-Detail Stratified Soil & Rock Terrain Layer (rebuilt only on change!)
          const terrainKey = `${pal.terrainTop}_${pal.terrainStroke}`;
          if (
            terrainDirtyRef.current ||
            !terrainCacheRef.current ||
            terrainCacheRef.current.key !== terrainKey
          ) {
            const tCan =
              terrainCacheRef.current?.canvas ?? document.createElement("canvas");
            const cacheW = POCKET_TERRAIN_WIDTH + CACHE_PAD_X * 2;
            const cacheH = POCKET_TERRAIN_HEIGHT + 160;
            if (tCan.width !== cacheW || tCan.height !== cacheH) {
              tCan.width = cacheW;
              tCan.height = cacheH;
            }
            const tctx = tCan.getContext("2d");
            if (tctx) {
              tctx.clearRect(0, 0, cacheW, cacheH);
              tctx.save();
              tctx.translate(CACHE_PAD_X, 0);

              const terrGrad = tctx.createLinearGradient(0, 120, 0, cacheH);
              terrGrad.addColorStop(0, pal.terrainTop);
              terrGrad.addColorStop(0.45, pal.terrainMid);
              terrGrad.addColorStop(1, pal.terrainBottom);

              tctx.beginPath();
              tctx.moveTo(-CACHE_PAD_X, cacheH);
              for (let wx = -CACHE_PAD_X; wx <= POCKET_TERRAIN_WIDTH + CACHE_PAD_X; wx += 3) {
                tctx.lineTo(wx, sampleExtendedTerrainY(wx));
              }
              tctx.lineTo(POCKET_TERRAIN_WIDTH + CACHE_PAD_X, cacheH);
              tctx.closePath();
              tctx.fillStyle = terrGrad;
              tctx.fill();

              // Stratified diagonal geological strata ribbons & embedded pebbles
              tctx.save();
              tctx.clip();
              tctx.strokeStyle = pal.terrainStrata;
              tctx.lineWidth = 8;
              for (let sy = 150; sy < cacheH; sy += 26) {
                tctx.beginPath();
                for (let wx = -CACHE_PAD_X; wx <= POCKET_TERRAIN_WIDTH + CACHE_PAD_X; wx += 44) {
                  const wy = sy + Math.sin(wx * 0.012 + sy * 0.05) * 14;
                  if (wx === -CACHE_PAD_X) tctx.moveTo(wx, wy);
                  else tctx.lineTo(wx, wy);
                }
                tctx.stroke();
              }
              for (let pIdx = 0; pIdx < 85; pIdx++) {
                const px = (pIdx * 137) % POCKET_TERRAIN_WIDTH;
                const py = 220 + ((pIdx * 73) % 215);
                tctx.fillStyle = pIdx % 3 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.22)";
                tctx.beginPath();
                tctx.ellipse(px, py, 3 + (pIdx % 4), 2 + (pIdx % 2), pIdx, 0, Math.PI * 2);
                tctx.fill();
              }
              tctx.restore();

              // Organic grass/moss crust + upper rim highlight
              tctx.beginPath();
              let startedCrust = false;
              for (let wx = -CACHE_PAD_X; wx <= POCKET_TERRAIN_WIDTH + CACHE_PAD_X; wx += 3) {
                const y = sampleExtendedTerrainY(wx) + 4;
                if (!startedCrust) {
                  tctx.moveTo(wx, y);
                  startedCrust = true;
                } else {
                  tctx.lineTo(wx, y);
                }
              }
              tctx.strokeStyle = pal.terrainCrust;
              tctx.lineWidth = 7.5;
              tctx.globalAlpha = 0.58;
              tctx.stroke();
              tctx.globalAlpha = 1;

              tctx.beginPath();
              let startedRim = false;
              for (let wx = -CACHE_PAD_X; wx <= POCKET_TERRAIN_WIDTH + CACHE_PAD_X; wx += 3) {
                const y = sampleExtendedTerrainY(wx);
                if (!startedRim) {
                  tctx.moveTo(wx, y);
                  startedRim = true;
                } else {
                  tctx.lineTo(wx, y);
                }
              }
              tctx.strokeStyle = pal.terrainStroke;
              tctx.lineWidth = 2.6;
              tctx.stroke();
              tctx.restore();
            }
            terrainCacheRef.current = { canvas: tCan, key: terrainKey };
            terrainDirtyRef.current = false;
          }
          ctx.drawImage(terrainCacheRef.current.canvas, -CACHE_PAD_X, 0);

          // 2a. Realistic Flooded Valley Water / Molten Lava Basins
          drawBiomeBasinLiquid(ctx, activeBiome, terr, WATER_LEVEL, timeMs);

          // Biome-specific surface foliage, cacti, alpine pines, moon boulders & obsidian spikes
          drawBiomeSurfaceProps(
            ctx,
            activeBiome,
            terr,
            s.playerOrder.map((pid) => s.tankX[pid] ?? 0),
            scorchMarksRef.current,
            WATER_LEVEL,
            liveWind,
            timeMs
          );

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

          // 2b. Realistic Bubbling Peat Mud Zones (thick layered sludge)
          for (const mud of s.mudZones ?? []) {
            const mMin = Math.max(0, Math.round(mud.x - mud.radius));
            const mMax = Math.min(POCKET_TERRAIN_WIDTH - 1, Math.round(mud.x + mud.radius));
            ctx.save();
            ctx.beginPath();
            for (let mx = mMin; mx <= mMax; mx += 2) {
              const my = (terr[mx] ?? 320) + 2;
              if (mx === mMin) ctx.moveTo(mx, my);
              else ctx.lineTo(mx, my);
            }
            ctx.strokeStyle = "#2A1205";
            ctx.lineWidth = 15;
            ctx.lineCap = "round";
            ctx.stroke();
            ctx.strokeStyle = "#5C2E11";
            ctx.lineWidth = 9;
            ctx.stroke();
            ctx.strokeStyle = "#92400E";
            ctx.lineWidth = 3.5;
            ctx.stroke();

            // Wet glossy mud sheen & popping mud bubbles
            for (let b = 0; b < 4; b++) {
              const bx = mMin + ((mMax - mMin) * (b + 0.5)) / 4;
              const by = (terr[Math.round(bx)] ?? 320) - 2;
              const pop = 1.6 + Math.abs(Math.sin(timeMs * 0.005 + b * 2.1)) * 2.6;
              ctx.fillStyle = "#B45309";
              ctx.beginPath();
              ctx.arc(bx, by, pop, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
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

          // 4. Protractor Reticle + Smoothly Preloaded Trajectory Arc
          const wantAimArc = s.phase === "aim" && s.currentTurnId === vid && !anim.active && !inHandoff;
          aimAlphaRef.current = wantAimArc
            ? Math.min(1, aimAlphaRef.current + 0.045 * dt60)
            : Math.max(0, aimAlphaRef.current - 0.12 * dt60);
          if (aimAlphaRef.current > 0.02 && s.phase === "aim" && s.currentTurnId === vid && !anim.active) {
            const aimAlpha = aimAlphaRef.current;
            const myX = displayTankXRef.current[vid] ?? s.tankX[vid] ?? 240;
            const myY = (terr[Math.round(myX)] ?? 320) - 14;
            const rad = (curAngle * Math.PI) / 180;
            const weapColor = selW ? (POCKET_WEAPONS[selW]?.color ?? "#38BDF8") : "#38BDF8";

            ctx.save();
            ctx.globalAlpha = aimAlpha;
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
            ctx.globalAlpha = 0.85 * aimAlpha;
            ctx.stroke();
            ctx.restore();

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
              ctx.globalAlpha = 0.92 * aimAlpha;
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
              ctx.globalAlpha = aimAlpha;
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

            // Heavy Stepped Cannon Barrel + Bore Evacuator + Muzzle Brake (true world angle)
            const barrelReach = Math.max(18, 34 - recoilDist);
            const bx1 = Math.cos(barrelRad) * -recoilDist * 0.5;
            const by1 = -16 + Math.sin(barrelRad) * recoilDist * 0.5;
            const bxMid = Math.cos(barrelRad) * (barrelReach * 0.58);
            const byMid = -16 - Math.sin(barrelRad) * (barrelReach * 0.58);
            const bx2 = Math.cos(barrelRad) * barrelReach;
            const by2 = -16 - Math.sin(barrelRad) * barrelReach;
            ctx.beginPath();
            ctx.moveTo(bx1, by1);
            ctx.lineTo(bx2, by2);
            ctx.strokeStyle = "#0F172A";
            ctx.lineWidth = 9;
            ctx.lineCap = "round";
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(bx1, by1);
            ctx.lineTo(bx2, by2);
            ctx.strokeStyle = "#CBD5E1";
            ctx.lineWidth = 5.4;
            ctx.stroke();
            // Thermal Bore Evacuator Sleeve
            ctx.beginPath();
            ctx.moveTo(bx1, by1);
            ctx.lineTo(bxMid, byMid);
            ctx.strokeStyle = bodyDark;
            ctx.lineWidth = 6.8;
            ctx.stroke();
            // Dual-chamber Muzzle Brake
            ctx.beginPath();
            ctx.arc(bx2, by2, 4.1, 0, Math.PI * 2);
            ctx.fillStyle = bodyColor;
            ctx.fill();
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 1.3;
            ctx.stroke();

            // Bold 1.28x Tank Body
            ctx.scale(spriteAspectFix * 1.28, 1.28);

            if (isTurn) {
              const pulseR = 29 + Math.sin(timeMs * 0.005) * 2.8;
              ctx.beginPath();
              ctx.arc(0, -11, pulseR, 0, Math.PI * 2);
              ctx.strokeStyle = "rgba(253, 224, 71, 0.58)";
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
            ctx.quadraticCurveTo(9 + antBend * 0.5, -24, 10 + antBend, -32);
            ctx.stroke();

            ctx.rotate(slopeAngle + drivePitch + hitTilt);

            // Neon-outlined Heavy Armored Treads + Drive Sprockets
            ctx.fillStyle = "#090D16";
            ctx.strokeStyle = bodyColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-20.5, -7.8, 41, 9.8, 4.9);
            ctx.fill();
            ctx.stroke();

            // Crawling track links
            ctx.save();
            ctx.strokeStyle = "rgba(226, 232, 240, 0.48)";
            ctx.lineWidth = 1.4;
            ctx.setLineDash([2.5, 3.5]);
            ctx.lineDashOffset = -wPhase * 4.5;
            ctx.beginPath();
            ctx.roundRect(-18.5, -6.2, 37, 6.8, 3.4);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            // 5 Illuminated Spoked Bogie Wheels
            for (const wx of [-14, -7, 0, 7, 14]) {
              ctx.save();
              ctx.translate(wx, -2.7);
              ctx.rotate(wPhase);
              ctx.beginPath();
              ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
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

            // Armored Side Skirts + Reactive Armor Panels (ERA)
            ctx.fillStyle = bodyDark;
            ctx.beginPath();
            ctx.roundRect(-17.5, -16.8, 35, 10, 3.8);
            ctx.fill();
            ctx.fillStyle = bodyColor;
            ctx.beginPath();
            ctx.roundRect(-15.8, -16.4, 31.6, 8.6, 3.2);
            ctx.fill();
            // Reactive armor skirt plates
            ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
            for (const ex of [-13, -6, 1, 8]) {
              ctx.fillRect(ex, -11.4, 5, 3.8);
            }
            // Top Specular Highlight
            ctx.fillStyle = "rgba(255,255,255,0.45)";
            ctx.fillRect(-12, -15.3, 24, 1.8);

            // Sloped Bevel-Shaded Composite Turret + Commander Cupola + Glowing Optic Sight
            const turGrad = ctx.createLinearGradient(0, -25, 0, -15);
            turGrad.addColorStop(0, "#FFFFFF");
            turGrad.addColorStop(0.28, bodyColor);
            turGrad.addColorStop(1, bodyDark);
            ctx.fillStyle = turGrad;
            ctx.beginPath();
            ctx.arc(0, -15.8, 9.6, Math.PI, 0);
            ctx.fill();
            // Commander hatch cupola
            ctx.fillStyle = bodyDark;
            ctx.fillRect(-3.8, -26.2, 7.2, 2.4);
            // Glowing optic periscope sight
            ctx.fillStyle = "#FEF08A";
            ctx.fillRect(idx === 0 ? 2.5 : -7, -20.2, 4.8, 2);

            ctx.restore();

            // Realistic Multi-Lobe Mud & Earth Mound covering the ENTIRE tank when buried or muddied
            if (isTankBuried || isTankMuddy) {
              ctx.save();
              const mudBase = isTankMuddy ? "#3E1F0D" : "#78350F";
              const mudMid = isTankMuddy ? "#653214" : "#92400E";
              const mudRim = isTankMuddy ? "#B45309" : "#D97706";
              const mudHi = isTankMuddy ? "#D97706" : "#F59E0B";

              // Deep wide outer sludge mound engulfing tracks, hull, and lower turret
              ctx.fillStyle = mudBase;
              ctx.beginPath();
              ctx.moveTo(tx - 38, ty + 4);
              ctx.bezierCurveTo(tx - 34, ty - 26, tx - 14, ty - 38, tx, ty - 35);
              ctx.bezierCurveTo(tx + 16, ty - 38, tx + 35, ty - 24, tx + 38, ty + 4);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = mudRim;
              ctx.lineWidth = 2.2;
              ctx.stroke();

              // Center crown mud mound burying the turret top
              ctx.fillStyle = mudMid;
              ctx.beginPath();
              ctx.arc(tx, ty - 14, 21, Math.PI * 1.08, -Math.PI * 0.08);
              ctx.closePath();
              ctx.fill();

              // Clumpy wet mud blobs & dripping streaks clinging to tank + barrel
              for (const [ox, oy, mr] of [
                [-18, -12, 6.2],
                [-7, -25, 6.8],
                [5, -28, 5.8],
                [15, -16, 6.4],
                [-1, -11, 7.5]
              ] as const) {
                ctx.fillStyle = mudMid;
                ctx.beginPath();
                ctx.arc(tx + ox, ty + oy, mr, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = mudHi;
                ctx.beginPath();
                ctx.arc(tx + ox - 1.5, ty + oy - 1.5, mr * 0.42, 0, Math.PI * 2);
                ctx.fill();
              }
              // Animated dripping mud drops on turret/barrel
              const dripY = ((timeMs * 0.02 + idx * 9) % 10);
              ctx.fillStyle = mudRim;
              ctx.beginPath();
              ctx.arc(tx - 11, ty - 14 + dripY, 2.2, 0, Math.PI * 2);
              ctx.arc(tx + 12, ty - 16 + ((dripY + 5) % 10), 2.1, 0, Math.PI * 2);
              ctx.fill();

              ctx.font = "900 10px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.fillStyle = isTankMuddy ? "#F59E0B" : "#FBBF24";
              ctx.strokeStyle = "#0F172A";
              ctx.lineWidth = 3;
              const buryTxt = isTankMuddy ? "🕳️ MUD ENGULFED (-20%)" : "🪨 BURIED (-20%)";
              ctx.strokeText(buryTxt, tx, ty - 50);
              ctx.fillText(buryTxt, tx, ty - 50);
              ctx.restore();
            }
          });

          // 6. Active Projectiles + Additive Glow
          if (anim.active) {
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
              const pulse = 1 + Math.sin(timeMs * 0.05) * 0.28;
              const beamSpan = Math.max(18, anim.impactEndStep + 18);
              const fade = Math.max(0.14, 1 - anim.step / beamSpan);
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
                ctx.globalAlpha = fade * 0.5;
                ctx.strokeStyle = "#22D3EE";
                ctx.lineWidth = 14 * pulse;
                ctx.beginPath();
                ctx.moveTo(anim.startX ?? lastPt.x, anim.startY ?? lastPt.y);
                ctx.lineTo(lastPt.x, lastPt.y);
                ctx.stroke();
                ctx.globalAlpha = fade;
                ctx.strokeStyle = "#ECFEFF";
                ctx.lineWidth = 3;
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

            for (const [, shellAllPts] of anim.pointsByShell.entries()) {
              // Binary search or scan prefix up to anim.step (fast & zero GC)
              let endIdx = 0;
              while (endIdx < shellAllPts.length && shellAllPts[endIdx]!.step <= anim.step) {
                endIdx++;
              }
              if (endIdx === 0) continue;
              const lastShellStep = shellAllPts[endIdx - 1]!.step;
              if (anim.step - lastShellStep > 24) continue;
              const minTrailStep = anim.step - 34;
              let startIdx = endIdx - 1;
              while (startIdx > 0 && shellAllPts[startIdx - 1]!.step >= minTrailStep) {
                startIdx--;
              }
              const trailLen = endIdx - startIdx;
              if (trailLen >= 2) {
                for (let i = startIdx + 1; i < endIdx; i++) {
                  const pPrev = shellAllPts[i - 1]!;
                  const pCur = shellAllPts[i]!;
                  const progress = (i - startIdx) / trailLen;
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
                          : i > endIdx - 4
                            ? "#FB923C"
                            : pCur.color;
                  ctx.globalAlpha = Math.min(0.95, progress * 0.94);
                  ctx.lineWidth =
                    anim.weaponId === "big_bertha" ||
                    anim.weaponId === "mega_nuke" ||
                    anim.weaponId === "thermobaric" ||
                    anim.weaponId === "mud_tsunami"
                      ? Math.max(3, progress * 8.5)
                      : anim.weaponId === "sniper"
                        ? Math.max(1.5, progress * 3.5)
                        : Math.max(2.2, progress * 6.0);
                  ctx.lineCap = "round";
                  ctx.stroke();
                }
              }

              const stillFlying = anim.step - lastShellStep <= 3.2;
              if (stillFlying && trailLen >= 1) {
                const head = shellAllPts[endIdx - 1]!;
                const neck = shellAllPts[Math.max(0, endIdx - 2)]!;
                const heading = Math.atan2(head.y - neck.y, head.x - neck.x);
                const wId = anim.weaponId;

                if (Math.random() < 0.72 * dt60) {
                  anim.particles.push({
                    x: head.x - Math.cos(heading) * 5,
                    y: head.y - Math.sin(heading) * 5,
                    vx: (Math.random() - 0.5) * 1.1,
                    vy: -0.2 + Math.random() * 0.7,
                    gravity: wId === "plasma_orb" ? 0 : 0.04,
                    life: 16,
                    maxLife: 16,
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
                    size: wId === "mega_nuke" || wId === "big_bertha" ? 3.5 : 2.5,
                    glow: wId !== "mud_splash" && wId !== "mud_geyser" && wId !== "mud_tsunami"
                  });
                }

                // Dynamic Additive Lighting Halo around Warhead
                ctx.save();
                ctx.globalCompositeOperation = "lighter";
                ctx.globalAlpha = 0.42;
                ctx.fillStyle = head.color;
                ctx.beginPath();
                ctx.arc(head.x, head.y, 16, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                // Distinct per-weapon warhead geometry
                ctx.save();
                ctx.globalAlpha = 1;
                ctx.translate(head.x, head.y);
                ctx.rotate(heading);

                if (wId === "plasma_orb") {
                  const r = 9 + Math.sin(timeMs * 0.03) * 1.6;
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
                  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                } else if (wId === "phantom_shell") {
                  ctx.globalAlpha = 0.72;
                  ctx.fillStyle = "#C4B5FD";
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 1.6;
                  ctx.beginPath();
                  ctx.arc(0, 0, 7, 0, Math.PI * 2);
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
                  const isNuke = wId === "mega_nuke";
                  ctx.fillStyle = isNuke ? "#1E293B" : "#0F172A";
                  ctx.strokeStyle = head.color;
                  ctx.lineWidth = 2.2;
                  ctx.beginPath();
                  ctx.ellipse(0, 0, 10.5, 6, 0, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.fillStyle = isNuke ? "#FACC15" : "#FFFBEB";
                  ctx.fillRect(-3, -4.5, 3, 9);
                } else if (wId === "heat_seeker") {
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
                  ctx.fillStyle = head.color;
                  ctx.beginPath();
                  ctx.arc(0, 0, 6, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 1.6;
                  ctx.stroke();
                } else if (
                  wId === "dirt_mover" ||
                  wId === "dirt_ball" ||
                  wId === "mud_splash" ||
                  wId === "mud_geyser" ||
                  wId === "mud_tsunami"
                ) {
                  const isHeavyMud = wId === "dirt_ball" || wId === "mud_tsunami";
                  ctx.rotate(timeMs * 0.02);
                  ctx.fillStyle = "#3E1F0D";
                  ctx.beginPath();
                  ctx.arc(0, 0, isHeavyMud ? 10 : 7.2, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = head.color;
                  ctx.beginPath();
                  ctx.arc(-1.5, -1.5, isHeavyMud ? 6.5 : 4.5, 0, Math.PI * 2);
                  ctx.fill();
                } else if (wId === "sand_worm" || wId === "digger" || wId === "jackhammer") {
                  ctx.fillStyle = head.color;
                  ctx.beginPath();
                  ctx.moveTo(9, 0);
                  ctx.lineTo(-6, -5);
                  ctx.lineTo(-6, 5);
                  ctx.closePath();
                  ctx.fill();
                  ctx.strokeStyle = "#FFFBEB";
                  ctx.lineWidth = 1.6;
                  ctx.stroke();
                } else if (wId === "acid_rain") {
                  ctx.fillStyle = "#BEF264";
                  ctx.beginPath();
                  ctx.ellipse(0, 0, 6, 3.8, 0, 0, Math.PI * 2);
                  ctx.fill();
                } else {
                  ctx.fillStyle = "#FFFBEB";
                  ctx.beginPath();
                  ctx.ellipse(0, 0, 7.2, 3.8, 0, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
              }
            }
            ctx.globalAlpha = 1;
          }

          // 7. Volumetric Mushroom Clouds, Additive Flashes, Shockwaves, Particles & Damage Badges (dt60 normalized)
          anim.mushrooms = anim.mushrooms.filter((mc) => mc.life > 0);
          for (const mc of anim.mushrooms) {
            mc.life -= dt60;
            const prog = 1 - Math.max(0, mc.life) / mc.maxLife;
            const alpha = mc.life < 32 ? Math.max(0, mc.life) / 32 : 0.92;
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
            fl.life -= dt60;
            const t = Math.max(0, fl.life) / fl.maxLife;
            const r = fl.radius * (1.4 - t * 0.3);
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = t * 0.65;
            ctx.fillStyle = fl.color;
            ctx.beginPath();
            ctx.arc(fl.x, fl.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = t * 0.9;
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.arc(fl.x, fl.y, r * 0.48, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          anim.shockwaves = anim.shockwaves.filter((sw) => sw.alpha > 0.05);
          const swExpand = 1 - Math.pow(1 - 0.09, dt60);
          const swFade = Math.pow(0.945, dt60);
          for (const sw of anim.shockwaves) {
            sw.radius += (sw.maxRadius - sw.radius) * swExpand;
            sw.alpha *= swFade;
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
            p.x += p.vx * dt60;
            p.y += p.vy * dt60;
            p.vy += p.gravity * dt60;
            p.life -= dt60;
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
            f.y -= 0.42 * dt60;
            f.life -= dt60;
            ctx.globalAlpha = Math.min(1, Math.max(0, f.life) / 18);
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
    if (!controlsReady || state.phase !== "aim" || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const vp = viewportRef.current;
    const cx = (e.clientX - rect.left - vp.offsetX) / Math.max(0.01, vp.scaleX);
    const cy = (e.clientY - rect.top - vp.offsetY) / Math.max(0.01, vp.scaleY);
    const tx = displayTankXRef.current[viewerId] ?? state.tankX[viewerId] ?? 240;
    const ty = (displayTerrainRef.current[Math.round(tx)] ?? 320) - 14;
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
    state.lastShotReplay &&
      (state.lastShotReplay.seq !== lastSeenSeqRef.current ||
        state.lastShotReplay.seq > completedShotSeq)
  );
  const keepAimDeckOpen =
    state.phase === "aim" ||
    (state.phase === "match_over" && (isPlayingShot || hasPendingReplay || matchEndSettling));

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
              if (!controlsReady || state.phase !== "aim") return;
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

          {/* Floating Edge-Anchored Top HUD (Middle Sky Stays Vacant for Clear Aiming) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col px-1.5 pt-1 sm:px-3.5 sm:pt-2">
            {(() => {
              const p1Id = state.playerOrder[0];
              const p2Id = state.playerOrder[1];
              const p1 = players.find((p) => p.id === p1Id);
              const p2 = players.find((p) => p.id === p2Id);
              const p1Turn =
                effectiveTurnId === p1Id &&
                (state.phase !== "match_over" || isPlayingShot || hasPendingReplay || matchEndSettling);
              const p2Turn =
                effectiveTurnId === p2Id &&
                (state.phase !== "match_over" || isPlayingShot || hasPendingReplay || matchEndSettling);
              const windLabel =
                state.wind === null
                  ? state.windDirection > 0
                    ? "➡ WIND"
                    : state.windDirection < 0
                      ? "⬅ WIND"
                      : "CALM"
                  : state.wind === 0
                    ? "0 WIND"
                    : state.wind > 0
                      ? `${state.wind} ➡`
                      : `⬅ ${Math.abs(state.wind)}`;
              const roundWindBadge = (
                <div className="flex items-center gap-1 rounded-full border border-indigo-400/40 bg-slate-950/85 px-2 py-0.5 text-[9.5px] font-black text-white shadow backdrop-blur sm:gap-1.5 sm:px-2.5 sm:text-[11px]">
                  <span className="tracking-wide">
                    R{state.volleyNumber}/{state.totalVolleys}
                    {isFinal2x ? " ⚡2×" : ""}
                  </span>
                  <span className="h-2.5 w-px bg-white/20" />
                  <span className="text-cyan-300">{windLabel}</span>
                  {biome.isLowG && (
                    <>
                      <span className="h-2.5 w-px bg-white/20" />
                      <span className="text-violet-300">🌙 LOW-G</span>
                    </>
                  )}
                </div>
              );

              return (
                <div className="mx-auto flex w-full max-w-6xl items-start justify-between gap-2">
                  {/* Left Player Column (Compact Pill + Dynamic Timer/Round when active) */}
                  <div className="flex flex-col items-start gap-1">
                    <div
                      className={`pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full border-2 bg-gradient-to-r from-blue-950/90 via-cyan-950/85 to-slate-900/90 py-0.5 pl-0.5 pr-2 shadow-lg backdrop-blur transition-all duration-300 sm:gap-2 sm:py-1 sm:pl-1.5 sm:pr-3 [@media(max-height:540px)]:gap-1 [@media(max-height:540px)]:py-0.5 [@media(max-height:540px)]:pr-1.5 ${
                        p1Turn
                          ? "border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.5)]"
                          : "border-cyan-500/35"
                      }`}
                    >
                      <div className="[@media(max-height:540px)]:scale-90">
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
                      </div>
                      <div className="min-w-0 leading-tight">
                        <p className="max-w-[56px] truncate text-[10px] font-black text-white sm:max-w-[105px] sm:text-xs [@media(max-height:540px)]:text-[9.5px]">
                          {p1Id === viewerId ? "You" : p1?.name ?? "P1"}
                        </p>
                        <p className="text-[8.5px] font-bold text-cyan-300 [@media(max-height:540px)]:hidden sm:text-[9px]">
                          {state.arsenalCounts[p1Id] ?? 0} shells
                        </p>
                      </div>
                      <span className="text-sm font-black tabular-nums text-white drop-shadow sm:text-lg [@media(max-height:540px)]:text-xs">
                        {state.scores[p1Id] ?? 0}
                      </span>
                    </div>

                    {(p1Turn || state.phase === "match_over") && (
                      <div className="flex flex-wrap items-center gap-1 transition-all duration-300">
                        {p1Turn && (
                          <div className="origin-top-left scale-90 sm:scale-100">
                            <TurnTimer
                              turnDeadline={turnDeadline}
                              pausedRemainingMs={null}
                              isPlaying={state.phase !== "match_over"}
                            />
                          </div>
                        )}
                        {roundWindBadge}
                      </div>
                    )}
                  </div>

                  {/* Right Player Column (Compact Pill + Dynamic Timer/Round when active) */}
                  <div className="flex flex-col items-end gap-1">
                    <div
                      className={`pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full border-2 bg-gradient-to-l from-rose-950/90 via-pink-950/85 to-slate-900/90 py-0.5 pl-2 pr-0.5 shadow-lg backdrop-blur transition-all duration-300 sm:gap-2 sm:py-1 sm:pl-3 sm:pr-1.5 [@media(max-height:540px)]:gap-1 [@media(max-height:540px)]:py-0.5 [@media(max-height:540px)]:pl-1.5 ${
                        p2Turn
                          ? "border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.5)]"
                          : "border-rose-500/35"
                      }`}
                    >
                      <span className="text-sm font-black tabular-nums text-white drop-shadow sm:text-lg [@media(max-height:540px)]:text-xs">
                        {state.scores[p2Id] ?? 0}
                      </span>
                      <div className="min-w-0 text-right leading-tight">
                        <p className="max-w-[56px] truncate text-[10px] font-black text-white sm:max-w-[105px] sm:text-xs [@media(max-height:540px)]:text-[9.5px]">
                          {p2Id === viewerId ? "You" : p2?.name ?? "Bot 1"}
                        </p>
                        <p className="text-[8.5px] font-bold text-rose-300 [@media(max-height:540px)]:hidden sm:text-[9px]">
                          {state.arsenalCounts[p2Id] ?? 0} shells
                        </p>
                      </div>
                      <div className="[@media(max-height:540px)]:scale-90">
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

                    {p2Turn && (
                      <div className="flex flex-wrap items-center justify-end gap-1 transition-all duration-300">
                        {roundWindBadge}
                        <div className="origin-top-right scale-90 sm:scale-100">
                          <TurnTimer
                            turnDeadline={turnDeadline}
                            pausedRemainingMs={null}
                            isPlaying={state.phase !== "match_over"}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Bottom-Edge Unobtrusive Status / Turn Notice / Shot Outcome Strip (leaves top-middle sky empty) */}
          {((showAimHud || isPlayingShot || turnNotice || isBuried) && !shotOutcomeBanner) && (
            <div className="pointer-events-none absolute inset-x-0 bottom-1.5 z-20 flex flex-wrap items-center justify-center gap-1.5 px-2">
              <span
                className={`rounded-full border px-3 py-0.5 text-[10px] font-black backdrop-blur transition-all duration-500 ${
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
              {isBuried && (
                <span className="rounded-full bg-amber-500/95 px-2 py-0.5 text-[10px] font-black text-slate-950">
                  ⚠ BURIED (-20%)
                </span>
              )}
            </div>
          )}

          {shotOutcomeBanner && (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 z-30 flex justify-center px-3">
              <div
                style={{ borderColor: shotOutcomeBanner.color, color: shotOutcomeBanner.color }}
                className="animate-bounce rounded-2xl border-2 bg-slate-950/92 px-4 py-1 text-center text-xs font-black tracking-wide shadow-[0_0_28px_rgba(0,0,0,0.75)] backdrop-blur-md sm:text-sm"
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
                  scorchMarksRef.current = [...preReviewScorchRef.current];
                  displayTerrainRef.current = [...state.terrain];
                  terrainDirtyRef.current = true;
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
        {keepAimDeckOpen && (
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
              className={`relative mx-auto flex w-full max-w-6xl flex-col gap-1.5 overflow-hidden border-t ${biome.deckBorderClass} px-2.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(0,0,0,0.6)] backdrop-blur transition-all duration-500 ease-out sm:px-4 ${
                controlsReady
                  ? "opacity-100 ring-1 ring-inset ring-cyan-400/25"
                  : "opacity-55 saturate-50"
              }`}
            >
              {/* Silent smooth preload progress hairline during turn handoff (no "READYING..." text) */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 transition-all duration-[520ms] ease-out ${
                  turnHandoffHold
                    ? "scale-x-100 opacity-90"
                    : controlsReady
                      ? "scale-x-100 opacity-0"
                      : "scale-x-0 opacity-0"
                }`}
              />
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-[#0C1538]/95 px-2 py-1">
                  <button
                    type="button"
                    disabled={!controlsReady || myMovesLeft <= 0}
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
                    disabled={!controlsReady || myMovesLeft <= 0}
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
                  className={`col-span-2 flex h-10 items-center justify-center gap-2 rounded-2xl border-2 px-6 text-sm font-black uppercase tracking-wider text-white transition-all duration-300 hover:brightness-110 active:scale-95 disabled:opacity-40 sm:col-span-1 sm:h-12 md:px-8 md:text-base ${biome.fireBtnClass}`}
                >
                  🎯 {isPlayingShot ? "FIRING..." : "FIRE!"}
                </button>
              </div>
            </div>
          </div>
        )}

        {state.phase === "match_over" && !isPlayingShot && !hasPendingReplay && !matchEndSettling && (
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
                  preReviewScorchRef.current = [...scorchMarksRef.current];
                  scorchMarksRef.current = [];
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
          !hasPendingReplay &&
          !matchEndSettling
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
                preReviewScorchRef.current = [...scorchMarksRef.current];
                scorchMarksRef.current = [];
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
