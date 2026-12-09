import { Assets, Texture } from "pixi.js";
import type { DivyaRealmId } from "@shared/games/divyastra/types";

export const DIVYASTRA_ASSET_PATHS = {
  bgSkyNebula: "/assets/divyastra/bg_sky_nebula.jpg",
  bgFarTemples: "/assets/divyastra/bg_far_temples.png",
  bgMidCliffs: "/assets/divyastra/bg_mid_cliffs.png",
  texRockCliff: "/assets/divyastra/tex_rock_cliff.jpg",
  chariotBlue: "/assets/divyastra/chariot_blue.png",
  chariotRed: "/assets/divyastra/chariot_red.png",
  wheelGold: "/assets/divyastra/wheel_gold.png",
  archerBody: "/assets/divyastra/archer_body.png",
  archerRedBody: "/assets/divyastra/archer_red_body.png",
  archerBowArm: "/assets/divyastra/archer_bow_arm.png",
  vfxGlowOrb: "/assets/divyastra/vfx_glow_orb.png",
  vfxMandalaRing: "/assets/divyastra/vfx_mandala_ring.png",
  vfxArrowTrail: "/assets/divyastra/vfx_arrow_trail.png"
} as const;

export type DivyastraAssetKey = keyof typeof DIVYASTRA_ASSET_PATHS;
export type DivyastraTextureBundle = Record<DivyastraAssetKey, Texture>;

export interface RealmVisualPreset {
  id: DivyaRealmId;
  label: string;
  skyTint: number;
  rockTint: number;
  rimHighlight: number;
  ambientMist: number;
}

export const REALM_PRESETS: Record<DivyaRealmId, RealmVisualPreset> = {
  devaloka_sky: {
    id: "devaloka_sky",
    label: "Devaloka Sky Ruins",
    skyTint: 0xffffff,
    rockTint: 0xffe4c4,
    rimHighlight: 0xfde047,
    ambientMist: 0xa78bfa
  },
  kurukshetra_twilight: {
    id: "kurukshetra_twilight",
    label: "Kurukshetra Twilight",
    skyTint: 0xffd1b3,
    rockTint: 0xd9a773,
    rimHighlight: 0xf59e0b,
    ambientMist: 0xfb923c
  },
  patala_magma: {
    id: "patala_magma",
    label: "Patala Magma Rift",
    skyTint: 0xff9e9e,
    rockTint: 0x8f5555,
    rimHighlight: 0xf97316,
    ambientMist: 0xef4444
  },
  kshira_cosmos: {
    id: "kshira_cosmos",
    label: "Kshira Cosmic Sea",
    skyTint: 0xbfe9ff,
    rockTint: 0x99b8d9,
    rimHighlight: 0x38bdf8,
    ambientMist: 0x22d3ee
  }
};

export async function loadDivyastraTextures(): Promise<DivyastraTextureBundle> {
  const entries = Object.entries(DIVYASTRA_ASSET_PATHS) as [DivyastraAssetKey, string][];
  const loaded = await Promise.all(
    entries.map(async ([key, url]): Promise<[DivyastraAssetKey, Texture]> => {
      try {
        const tex = await Assets.load<Texture>(url);
        return [key, tex ?? Texture.WHITE];
      } catch {
        return [key, Texture.WHITE];
      }
    })
  );
  return Object.fromEntries(loaded) as DivyastraTextureBundle;
}
