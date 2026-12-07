import {
  POCKET_TERRAIN_WIDTH,
  type PocketTanksConfig,
  type PocketTerrainBiome
} from "@shared/games/pocket-tanks/types";

export interface TerrainBiomeTheme {
  id: PocketTerrainBiome;
  label: string;
  subtitle: string;
  isLowG: boolean;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  showStars: boolean;
  showClouds: boolean;
  cloudTint: string;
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
  orbOuter: string;
  orbCore: string;
  fireBtnClass: string;
  hudAccentClass: string;
  deckBorderClass: string;
}

export const TERRAIN_BIOME_THEMES: Record<PocketTerrainBiome, TerrainBiomeTheme> = {
  classic_hills: {
    id: "classic_hills",
    label: "1. Classic Hills",
    subtitle: "Rolling Green · Bright Sky",
    isLowG: false,
    skyTop: "#0284C7",
    skyMid: "#38BDF8",
    skyBottom: "#BAE6FD",
    showStars: false,
    showClouds: true,
    cloudTint: "rgba(255, 255, 255, 0.38)",
    auroraA: "rgba(186, 230, 253, 0.22)",
    auroraB: "rgba(134, 239, 172, 0.16)",
    ridgeFar: "#388E9C",
    ridgeNear: "#1E5E4B",
    terrainTop: "#8B5A2B",
    terrainMid: "#5C3A1B",
    terrainBottom: "#291708",
    terrainStrata: "rgba(217, 119, 6, 0.2)",
    terrainCrust: "#65A30D",
    terrainStroke: "#84CC16",
    grassColor: "#A3E635",
    p1Tank: "#2563EB",
    p1Dark: "#1E3A8A",
    p2Tank: "#DC2626",
    p2Dark: "#7F1D1D",
    orbOuter: "rgba(254, 240, 138, 0.35)",
    orbCore: "#FEF08A",
    fireBtnClass:
      "border-amber-200/80 bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 shadow-[0_0_24px_rgba(245,158,11,0.58)]",
    hudAccentClass: "border-emerald-400/40 bg-emerald-950/65 text-emerald-200",
    deckBorderClass: "border-emerald-400/25 bg-slate-950/88"
  },
  desert_dunes: {
    id: "desert_dunes",
    label: "2. Desert Dunes",
    subtitle: "Sunset Heat · Sandstone",
    isLowG: false,
    skyTop: "#7C2D12",
    skyMid: "#EA580C",
    skyBottom: "#FDBA74",
    showStars: false,
    showClouds: true,
    cloudTint: "rgba(254, 215, 170, 0.24)",
    auroraA: "rgba(251, 146, 60, 0.26)",
    auroraB: "rgba(253, 224, 71, 0.2)",
    ridgeFar: "#9A3412",
    ridgeNear: "#7C2D12",
    terrainTop: "#EA580C",
    terrainMid: "#9A3412",
    terrainBottom: "#431407",
    terrainStrata: "rgba(253, 186, 116, 0.2)",
    terrainCrust: "#F59E0B",
    terrainStroke: "#FDE68A",
    grassColor: "#FDBA74",
    p1Tank: "#2563EB",
    p1Dark: "#1E40AF",
    p2Tank: "#DC2626",
    p2Dark: "#991B1B",
    orbOuter: "rgba(254, 240, 138, 0.48)",
    orbCore: "#FEF9C3",
    fireBtnClass:
      "border-amber-200/85 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 shadow-[0_0_24px_rgba(249,115,22,0.62)]",
    hudAccentClass: "border-amber-400/45 bg-amber-950/70 text-amber-200",
    deckBorderClass: "border-orange-400/30 bg-[#1A0D06]/90"
  },
  lunar_craters: {
    id: "lunar_craters",
    label: "3. Lunar Craters",
    subtitle: "Low-G Orbit · Deep Space",
    isLowG: true,
    skyTop: "#020617",
    skyMid: "#0F172A",
    skyBottom: "#312E81",
    showStars: true,
    showClouds: false,
    cloudTint: "rgba(196, 181, 253, 0.1)",
    auroraA: "rgba(139, 92, 246, 0.24)",
    auroraB: "rgba(56, 189, 248, 0.22)",
    ridgeFar: "#334155",
    ridgeNear: "#1E293B",
    terrainTop: "#64748B",
    terrainMid: "#334155",
    terrainBottom: "#0F172A",
    terrainStrata: "rgba(203, 213, 225, 0.16)",
    terrainCrust: "#94A3B8",
    terrainStroke: "#E2E8F0",
    grassColor: "#CBD5E1",
    p1Tank: "#38BDF8",
    p1Dark: "#0369A1",
    p2Tank: "#F43F5E",
    p2Dark: "#9F1239",
    orbOuter: "rgba(167, 139, 250, 0.34)",
    orbCore: "#E0E7FF",
    fireBtnClass:
      "border-violet-300/85 bg-gradient-to-r from-violet-500 via-purple-600 to-indigo-500 shadow-[0_0_24px_rgba(139,92,246,0.65)]",
    hudAccentClass: "border-violet-400/45 bg-indigo-950/75 text-violet-200",
    deckBorderClass: "border-violet-400/30 bg-[#09081A]/90"
  },
  ice_world: {
    id: "ice_world",
    label: "4. Ice World",
    subtitle: "Glaciers · Arctic Frost",
    isLowG: false,
    skyTop: "#0369A1",
    skyMid: "#38BDF8",
    skyBottom: "#E0F2FE",
    showStars: false,
    showClouds: true,
    cloudTint: "rgba(240, 249, 255, 0.38)",
    auroraA: "rgba(34, 211, 238, 0.32)",
    auroraB: "rgba(125, 211, 252, 0.24)",
    ridgeFar: "#7DD3FC",
    ridgeNear: "#0284C7",
    terrainTop: "#38BDF8",
    terrainMid: "#0369A1",
    terrainBottom: "#082F49",
    terrainStrata: "rgba(224, 242, 254, 0.24)",
    terrainCrust: "#E0F2FE",
    terrainStroke: "#FFFFFF",
    grassColor: "#BAE6FD",
    p1Tank: "#2563EB",
    p1Dark: "#1E3A8A",
    p2Tank: "#EF4444",
    p2Dark: "#991B1B",
    orbOuter: "rgba(224, 242, 254, 0.45)",
    orbCore: "#F0F9FF",
    fireBtnClass:
      "border-cyan-200/85 bg-gradient-to-r from-cyan-400 via-sky-500 to-blue-600 shadow-[0_0_24px_rgba(14,165,233,0.65)]",
    hudAccentClass: "border-cyan-300/45 bg-sky-950/70 text-cyan-100",
    deckBorderClass: "border-cyan-300/30 bg-[#071828]/90"
  },
  lava_land: {
    id: "lava_land",
    label: "5. Lava Land",
    subtitle: "Volcano · Molten Magma",
    isLowG: false,
    skyTop: "#140304",
    skyMid: "#7F1D1D",
    skyBottom: "#EA580C",
    showStars: true,
    showClouds: false,
    cloudTint: "rgba(251, 146, 60, 0.16)",
    auroraA: "rgba(249, 115, 22, 0.32)",
    auroraB: "rgba(239, 68, 68, 0.28)",
    ridgeFar: "#450A0A",
    ridgeNear: "#290707",
    terrainTop: "#44403C",
    terrainMid: "#292524",
    terrainBottom: "#0C0A09",
    terrainStrata: "rgba(249, 115, 22, 0.38)",
    terrainCrust: "#DC2626",
    terrainStroke: "#FB923C",
    grassColor: "#F97316",
    p1Tank: "#38BDF8",
    p1Dark: "#0369A1",
    p2Tank: "#FACC15",
    p2Dark: "#B45309",
    orbOuter: "rgba(249, 115, 22, 0.4)",
    orbCore: "#FDBA74",
    fireBtnClass:
      "border-rose-300/85 bg-gradient-to-r from-orange-500 via-red-600 to-rose-600 shadow-[0_0_24px_rgba(239,68,68,0.68)]",
    hudAccentClass: "border-rose-400/45 bg-red-950/75 text-rose-200",
    deckBorderClass: "border-rose-500/35 bg-[#160606]/92"
  }
};

export function resolveTerrainBiome(config?: Partial<PocketTanksConfig>): TerrainBiomeTheme {
  const explicit = config?.terrainTheme;
  if (explicit && TERRAIN_BIOME_THEMES[explicit]) {
    return TERRAIN_BIOME_THEMES[explicit];
  }
  const preset = config?.terrainPreset;
  if (preset === "desert_dunes") return TERRAIN_BIOME_THEMES.desert_dunes;
  if (preset === "crater_moon" || config?.mode === "moon_low_g") {
    return TERRAIN_BIOME_THEMES.lunar_craters;
  }
  if (preset === "ice_world") return TERRAIN_BIOME_THEMES.ice_world;
  if (preset === "lava_land") return TERRAIN_BIOME_THEMES.lava_land;
  return TERRAIN_BIOME_THEMES.classic_hills;
}

export function drawBiomeBackdropExtras(
  ctx: CanvasRenderingContext2D,
  biome: TerrainBiomeTheme,
  vpW: number,
  vpH: number,
  worldRight: number,
  spriteAspectFix: number,
  timeMs: number
): void {
  if (biome.id === "lunar_craters") {
    // Glowing blue-green Earth planet in upper left cosmos
    ctx.save();
    ctx.translate(Math.min(180, worldRight * 0.18), 84);
    ctx.scale(spriteAspectFix, 1);
    const earthGlow = ctx.createRadialGradient(0, 0, 22, 0, 0, 62);
    earthGlow.addColorStop(0, "rgba(56, 189, 248, 0.35)");
    earthGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = earthGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0284C7";
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4ADE80";
    ctx.beginPath();
    ctx.ellipse(-10, -8, 12, 8, 0.4, 0, Math.PI * 2);
    ctx.ellipse(12, 8, 10, 12, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.ellipse(-4, -18, 16, 4.5, 0.15, 0, Math.PI * 2);
    ctx.ellipse(6, 16, 14, 3.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (biome.id === "lava_land") {
    // Distant erupting volcano cone + magma plume in upper right horizon
    const vx = POCKET_TERRAIN_WIDTH * 0.78;
    const vyBase = 290;
    ctx.save();
    ctx.fillStyle = "#1C0B0B";
    ctx.beginPath();
    ctx.moveTo(vx - 140, vyBase);
    ctx.lineTo(vx - 26, 122);
    ctx.lineTo(vx + 26, 122);
    ctx.lineTo(vx + 145, vyBase);
    ctx.closePath();
    ctx.fill();

    // Glowing magma crater & lava stream down cone
    const pulse = 0.78 + Math.sin(timeMs * 0.005) * 0.22;
    ctx.fillStyle = `rgba(249, 115, 22, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(vx, 124, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FB923C";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(vx - 4, 126);
    ctx.quadraticCurveTo(vx - 18, 175, vx - 34, 240);
    ctx.moveTo(vx + 8, 126);
    ctx.quadraticCurveTo(vx + 22, 185, vx + 38, 250);
    ctx.stroke();

    // Volcanic smoke plume drifting upward
    ctx.fillStyle = "rgba(28, 25, 23, 0.55)";
    for (let s = 0; s < 4; s++) {
      const drift = Math.sin(timeMs * 0.001 + s) * 8;
      ctx.beginPath();
      ctx.ellipse(vx + drift + s * 10, 102 - s * 18, 22 + s * 7, 10 + s * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (biome.id === "ice_world" && vpW > 0 && vpH > 0) {
    // Sharp distant crystalline glacier spires
    ctx.save();
    ctx.fillStyle = "rgba(224, 242, 254, 0.28)";
    for (const [gx, gw, gh] of [
      [110, 74, 88],
      [270, 56, 72],
      [760, 82, 95],
      [930, 62, 74]
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(gx - gw, 290);
      ctx.lineTo(gx, 290 - gh);
      ctx.lineTo(gx + gw, 290);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawBiomeSurfaceProps(
  ctx: CanvasRenderingContext2D,
  biome: TerrainBiomeTheme,
  terr: number[],
  tankPositions: number[],
  scorchXs: { x: number; radius: number; mode: string }[],
  waterLevel: number,
  liveWind: number,
  timeMs: number
): void {
  ctx.save();
  ctx.lineWidth = 1.6;
  for (let gx = 24; gx < POCKET_TERRAIN_WIDTH - 24; gx += 28) {
    const isScorched = scorchXs.some(
      (sm) => sm.mode === "crater" && Math.abs(gx - sm.x) <= sm.radius + 6
    );
    if (isScorched) continue;
    const gy = terr[gx] ?? 320;
    if (gy >= waterLevel - 2) continue;

    const sway = Math.sin(timeMs * 0.004 + gx) * (liveWind * 0.14);
    const nearTank = tankPositions.some((tx) => Math.abs(tx - gx) < 42);

    if (biome.id === "classic_hills") {
      ctx.strokeStyle = biome.grassColor;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 2 + sway, gy - 6.5);
      ctx.moveTo(gx + 3, gy);
      ctx.lineTo(gx + 5 + sway, gy - 5);
      ctx.stroke();
      if (!nearTank && gx % 140 === 52) {
        ctx.fillStyle = "#5C3A1B";
        ctx.fillRect(gx - 2, gy - 14, 4, 14);
        ctx.fillStyle = "#16A34A";
        ctx.beginPath();
        ctx.arc(gx + sway * 0.35, gy - 20, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4ADE80";
        ctx.beginPath();
        ctx.arc(gx - 3 + sway * 0.35, gy - 23, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome.id === "desert_dunes") {
      if (!nearTank && gx % 168 === 52) {
        // Saguaro cactus
        ctx.fillStyle = "#3F6212";
        ctx.fillRect(gx - 2.5, gy - 22, 5, 22);
        ctx.fillRect(gx - 8, gy - 15, 5.5, 3.5);
        ctx.fillRect(gx - 8, gy - 20, 3.5, 8);
        ctx.fillRect(gx + 2.5, gy - 13, 5.5, 3.5);
        ctx.fillRect(gx + 4.5, gy - 18, 3.5, 8);
      } else if (gx % 56 === 24) {
        // Sandstone pebbles
        ctx.fillStyle = "#9A3412";
        ctx.beginPath();
        ctx.ellipse(gx, gy + 2, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome.id === "lunar_craters") {
      if (!nearTank && gx % 112 === 24) {
        // Futuristic crater rim / grey moon boulders
        ctx.fillStyle = "#94A3B8";
        ctx.beginPath();
        ctx.arc(gx, gy + 1, 4.5, Math.PI, 0);
        ctx.fill();
      }
    } else if (biome.id === "ice_world") {
      if (!nearTank && gx % 140 === 52) {
        // Frosted alpine pine
        ctx.fillStyle = "#0C4A6E";
        ctx.fillRect(gx - 1.5, gy - 11, 3, 11);
        ctx.fillStyle = "#0369A1";
        ctx.beginPath();
        ctx.moveTo(gx, gy - 30);
        ctx.lineTo(gx - 9, gy - 10);
        ctx.lineTo(gx + 9, gy - 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#F0F9FF";
        ctx.beginPath();
        ctx.moveTo(gx, gy - 30);
        ctx.lineTo(gx - 5, gy - 19);
        ctx.lineTo(gx + 5, gy - 19);
        ctx.closePath();
        ctx.fill();
      }
    } else if (biome.id === "lava_land") {
      if (!nearTank && gx % 140 === 52) {
        // Jagged obsidian shard
        ctx.fillStyle = "#1C1917";
        ctx.beginPath();
        ctx.moveTo(gx - 6, gy + 2);
        ctx.lineTo(gx - 1, gy - 16);
        ctx.lineTo(gx + 6, gy + 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawBiomeBasinLiquid(
  ctx: CanvasRenderingContext2D,
  biome: TerrainBiomeTheme,
  terr: number[],
  waterLevel: number,
  timeMs: number
): void {
  const isLava = biome.id === "lava_land";
  const isIce = biome.id === "ice_world";
  if (biome.id === "desert_dunes" || biome.id === "lunar_craters") return;

  let start: number | null = null;
  for (let wx = 0; wx <= POCKET_TERRAIN_WIDTH; wx += 2) {
    const deep = wx < POCKET_TERRAIN_WIDTH && (terr[wx] ?? 320) > waterLevel;
    if (deep && start === null) {
      start = wx;
    } else if (!deep && start !== null) {
      const spanEnd = wx - 2;
      if (spanEnd - start >= 14) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(start, waterLevel);
        for (let x = start; x <= spanEnd; x += 4) {
          const waveY = waterLevel + Math.sin(x * 0.09 + timeMs * 0.004) * (isLava ? 1.8 : 1.2);
          ctx.lineTo(x, waveY);
        }
        for (let x = spanEnd; x >= start; x -= 4) {
          ctx.lineTo(x, (terr[x] ?? 360) + 2);
        }
        ctx.closePath();
        ctx.fillStyle = isLava
          ? "rgba(249, 115, 22, 0.78)"
          : isIce
            ? "rgba(56, 189, 248, 0.56)"
            : "rgba(14, 165, 233, 0.44)";
        ctx.fill();

        ctx.beginPath();
        for (let x = start; x <= spanEnd; x += 4) {
          const waveY = waterLevel + Math.sin(x * 0.09 + timeMs * 0.004) * (isLava ? 1.8 : 1.2);
          if (x === start) ctx.moveTo(x, waveY);
          else ctx.lineTo(x, waveY);
        }
        ctx.strokeStyle = isLava
          ? "rgba(254, 240, 138, 0.92)"
          : "rgba(224, 242, 254, 0.82)";
        ctx.lineWidth = isLava ? 2.4 : 1.8;
        ctx.stroke();
        ctx.restore();
      }
      start = null;
    }
  }
}
