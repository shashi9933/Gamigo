import type { PocketWeaponId } from "@shared/games/pocket-tanks/types";
import { getAudioContext, playNoiseBurst, playTone } from "./sound";

export type WeaponSpecialCue =
  | "bounce"
  | "split"
  | "burrow"
  | "drill"
  | "hopper"
  | "ion_strike"
  | "mine_plant"
  | "knockback";

/**
 * Distinct original synthesized launch SFX for all 30 Tank Blitz weapons.
 */
export function playWeaponLaunchSound(weaponId: PocketWeaponId): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (weaponId) {
      case "single_shot":
        playNoiseBurst(ctx, { duration: 0.16, filterType: "lowpass", freqStart: 950, freqEnd: 180, gainPeak: 0.22 });
        playTone(ctx, { duration: 0.18, type: "triangle", freqStart: 240, freqEnd: 58, gainPeak: 0.24 });
        playTone(ctx, { delay: 0.04, duration: 0.28, type: "sine", freqStart: 780, freqEnd: 340, gainPeak: 0.05 });
        break;

      case "three_shot":
        for (let i = 0; i < 3; i++) {
          playNoiseBurst(ctx, { delay: i * 0.075, duration: 0.09, filterType: "bandpass", freqStart: 920, freqEnd: 260, gainPeak: 0.15 });
          playTone(ctx, { delay: i * 0.075, duration: 0.1, type: "triangle", freqStart: 320 + i * 35, freqEnd: 95, gainPeak: 0.18 });
        }
        break;

      case "five_shot":
        for (let i = 0; i < 5; i++) {
          playNoiseBurst(ctx, { delay: i * 0.05, duration: 0.07, filterType: "bandpass", freqStart: 1100, freqEnd: 340, gainPeak: 0.12 });
          playTone(ctx, { delay: i * 0.05, duration: 0.08, type: "triangle", freqStart: 360 + i * 40, freqEnd: 120, gainPeak: 0.14 });
        }
        break;

      case "big_bertha":
        playNoiseBurst(ctx, { duration: 0.34, filterType: "lowpass", freqStart: 700, freqEnd: 90, gainPeak: 0.32 });
        playTone(ctx, { duration: 0.36, type: "sawtooth", freqStart: 145, freqEnd: 34, gainPeak: 0.24 });
        playTone(ctx, { duration: 0.38, type: "sine", freqStart: 120, freqEnd: 28, gainPeak: 0.32 });
        break;

      case "sniper":
        playNoiseBurst(ctx, { duration: 0.14, filterType: "highpass", freqStart: 2400, freqEnd: 650, gainPeak: 0.28 });
        playTone(ctx, { duration: 0.08, type: "sawtooth", freqStart: 1450, freqEnd: 140, gainPeak: 0.18 });
        playTone(ctx, { delay: 0.03, duration: 0.24, type: "sine", freqStart: 2100, freqEnd: 460, gainPeak: 0.07 });
        break;

      case "bouncer":
        playNoiseBurst(ctx, { duration: 0.1, filterType: "bandpass", freqStart: 880, freqEnd: 400, gainPeak: 0.12 });
        playTone(ctx, { duration: 0.22, type: "sine", freqStart: 220, freqEnd: 680, gainPeak: 0.19 });
        playTone(ctx, { delay: 0.05, duration: 0.16, type: "triangle", freqStart: 440, freqEnd: 880, gainPeak: 0.08 });
        break;

      case "digger":
        playNoiseBurst(ctx, { duration: 0.2, filterType: "bandpass", freqStart: 620, freqEnd: 220, gainPeak: 0.18 });
        playTone(ctx, { duration: 0.22, type: "sawtooth", freqStart: 210, freqEnd: 82, gainPeak: 0.15 });
        playTone(ctx, { delay: 0.06, duration: 0.2, type: "triangle", freqStart: 390, freqEnd: 180, gainPeak: 0.1 });
        break;

      case "dirt_mover":
      case "dirt_ball":
        playNoiseBurst(ctx, { duration: 0.24, filterType: "lowpass", freqStart: 520, freqEnd: 130, gainPeak: 0.25 });
        playTone(ctx, { duration: 0.24, type: "triangle", freqStart: 165, freqEnd: 52, gainPeak: 0.22 });
        break;

      case "mud_splash":
      case "mud_geyser":
      case "mud_tsunami":
        playNoiseBurst(ctx, { duration: 0.22, filterType: "bandpass", freqStart: 480, freqEnd: 190, q: 2.8, gainPeak: 0.2 });
        playTone(ctx, { duration: 0.2, type: "sine", freqStart: 180, freqEnd: 340, gainPeak: 0.14 });
        playTone(ctx, { delay: 0.08, duration: 0.15, type: "triangle", freqStart: 260, freqEnd: 110, gainPeak: 0.12 });
        break;

      case "napalm":
        playNoiseBurst(ctx, { duration: 0.36, filterType: "bandpass", freqStart: 1400, freqEnd: 460, q: 1.1, gainPeak: 0.24 });
        playTone(ctx, { duration: 0.24, type: "sawtooth", freqStart: 280, freqEnd: 74, gainPeak: 0.16 });
        break;

      case "air_strike":
        playTone(ctx, { duration: 0.09, type: "sine", freqStart: 1320, freqEnd: 1320, gainPeak: 0.11 });
        playTone(ctx, { delay: 0.11, duration: 0.11, type: "sine", freqStart: 1760, freqEnd: 1760, gainPeak: 0.12 });
        playNoiseBurst(ctx, { delay: 0.05, duration: 0.24, filterType: "bandpass", freqStart: 950, freqEnd: 320, gainPeak: 0.15 });
        break;

      case "hopper":
        playTone(ctx, { duration: 0.18, type: "sine", freqStart: 280, freqEnd: 740, gainPeak: 0.18 });
        playNoiseBurst(ctx, { duration: 0.1, filterType: "bandpass", freqStart: 780, freqEnd: 380, gainPeak: 0.12 });
        break;

      case "laser_beam":
        playTone(ctx, { duration: 0.3, type: "sawtooth", freqStart: 1950, freqEnd: 290, gainPeak: 0.18 });
        playTone(ctx, { duration: 0.28, type: "sine", freqStart: 2600, freqEnd: 520, gainPeak: 0.14 });
        playNoiseBurst(ctx, { duration: 0.22, filterType: "highpass", freqStart: 2600, freqEnd: 1100, gainPeak: 0.14 });
        break;

      case "pineapple":
        playTone(ctx, { duration: 0.16, type: "triangle", freqStart: 290, freqEnd: 115, gainPeak: 0.22 });
        playTone(ctx, { delay: 0.05, duration: 0.12, type: "sine", freqStart: 1480, freqEnd: 920, gainPeak: 0.08 });
        playNoiseBurst(ctx, { duration: 0.14, filterType: "bandpass", freqStart: 980, freqEnd: 300, gainPeak: 0.16 });
        break;

      case "cluster_bomb":
        playNoiseBurst(ctx, { duration: 0.24, filterType: "lowpass", freqStart: 880, freqEnd: 160, gainPeak: 0.24 });
        playTone(ctx, { duration: 0.22, type: "triangle", freqStart: 215, freqEnd: 65, gainPeak: 0.24 });
        playTone(ctx, { delay: 0.06, duration: 0.2, type: "sine", freqStart: 960, freqEnd: 620, gainPeak: 0.07 });
        break;

      case "plasma_orb":
        playTone(ctx, { duration: 0.34, type: "sawtooth", freqStart: 180, freqEnd: 520, gainPeak: 0.15 });
        playTone(ctx, { duration: 0.36, type: "sine", freqStart: 720, freqEnd: 1180, gainPeak: 0.13 });
        playNoiseBurst(ctx, { duration: 0.22, filterType: "bandpass", freqStart: 1900, freqEnd: 950, q: 2.2, gainPeak: 0.12 });
        break;

      case "roller":
        playNoiseBurst(ctx, { duration: 0.2, filterType: "bandpass", freqStart: 1300, freqEnd: 640, gainPeak: 0.16 });
        playTone(ctx, { duration: 0.24, type: "sawtooth", freqStart: 160, freqEnd: 340, gainPeak: 0.14 });
        break;

      case "jackhammer":
        for (let i = 0; i < 3; i++) {
          playTone(ctx, { delay: i * 0.06, duration: 0.05, type: "square", freqStart: 240, freqEnd: 95, gainPeak: 0.12 });
        }
        playNoiseBurst(ctx, { duration: 0.18, filterType: "bandpass", freqStart: 950, freqEnd: 380, gainPeak: 0.16 });
        break;

      case "spider_mine":
        playTone(ctx, { duration: 0.12, type: "triangle", freqStart: 420, freqEnd: 180, gainPeak: 0.16 });
        playTone(ctx, { delay: 0.08, duration: 0.08, type: "sine", freqStart: 1150, freqEnd: 1450, gainPeak: 0.09 });
        playTone(ctx, { delay: 0.16, duration: 0.08, type: "sine", freqStart: 1450, freqEnd: 1750, gainPeak: 0.09 });
        break;

      case "heat_seeker":
        playTone(ctx, { duration: 0.09, type: "square", freqStart: 980, freqEnd: 1120, gainPeak: 0.08 });
        playTone(ctx, { delay: 0.09, duration: 0.12, type: "square", freqStart: 1320, freqEnd: 1580, gainPeak: 0.09 });
        playNoiseBurst(ctx, { delay: 0.06, duration: 0.34, filterType: "bandpass", freqStart: 1600, freqEnd: 750, gainPeak: 0.18 });
        break;

      case "sand_worm":
        playNoiseBurst(ctx, { duration: 0.28, filterType: "lowpass", freqStart: 420, freqEnd: 110, gainPeak: 0.22 });
        playTone(ctx, { duration: 0.28, type: "sawtooth", freqStart: 120, freqEnd: 58, gainPeak: 0.18 });
        break;

      case "mega_nuke":
        playTone(ctx, { duration: 0.16, type: "sawtooth", freqStart: 540, freqEnd: 780, gainPeak: 0.12 });
        playNoiseBurst(ctx, { delay: 0.05, duration: 0.38, filterType: "lowpass", freqStart: 780, freqEnd: 85, gainPeak: 0.32 });
        playTone(ctx, { delay: 0.05, duration: 0.38, type: "sine", freqStart: 140, freqEnd: 28, gainPeak: 0.32 });
        break;

      case "thermobaric":
        playNoiseBurst(ctx, { duration: 0.3, filterType: "lowpass", freqStart: 1050, freqEnd: 130, gainPeak: 0.28 });
        playTone(ctx, { duration: 0.28, type: "sawtooth", freqStart: 185, freqEnd: 42, gainPeak: 0.22 });
        break;

      case "meteor_shower":
        playTone(ctx, { duration: 0.1, type: "sine", freqStart: 1180, freqEnd: 1560, gainPeak: 0.1 });
        playNoiseBurst(ctx, { delay: 0.04, duration: 0.34, filterType: "bandpass", freqStart: 1800, freqEnd: 380, gainPeak: 0.2 });
        playTone(ctx, { duration: 0.22, type: "triangle", freqStart: 340, freqEnd: 110, gainPeak: 0.16 });
        break;

      case "ion_cannon":
        playTone(ctx, { duration: 0.14, type: "sine", freqStart: 880, freqEnd: 1760, gainPeak: 0.12 });
        playTone(ctx, { delay: 0.12, duration: 0.22, type: "sawtooth", freqStart: 440, freqEnd: 1320, gainPeak: 0.1 });
        playNoiseBurst(ctx, { delay: 0.06, duration: 0.2, filterType: "highpass", freqStart: 2200, freqEnd: 900, gainPeak: 0.1 });
        break;

      case "seismic_quake":
        playNoiseBurst(ctx, { duration: 0.28, filterType: "lowpass", freqStart: 460, freqEnd: 85, gainPeak: 0.28 });
        playTone(ctx, { duration: 0.32, type: "sine", freqStart: 130, freqEnd: 36, gainPeak: 0.28 });
        break;

      case "acid_rain":
        playNoiseBurst(ctx, { duration: 0.26, filterType: "highpass", freqStart: 2200, freqEnd: 1200, gainPeak: 0.18 });
        playTone(ctx, { duration: 0.18, type: "triangle", freqStart: 540, freqEnd: 220, gainPeak: 0.15 });
        break;
    }
  } catch {
    // Ignore mobile audio blocks
  }
}

export function playWeaponSpecialCue(cue: WeaponSpecialCue): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (cue) {
      case "bounce":
        playTone(ctx, { duration: 0.14, type: "sine", freqStart: 320, freqEnd: 740, gainPeak: 0.16 });
        playTone(ctx, { delay: 0.04, duration: 0.1, type: "triangle", freqStart: 620, freqEnd: 920, gainPeak: 0.08 });
        break;
      case "split":
        playNoiseBurst(ctx, { duration: 0.14, filterType: "bandpass", freqStart: 1700, freqEnd: 620, gainPeak: 0.2 });
        playTone(ctx, { duration: 0.12, type: "triangle", freqStart: 580, freqEnd: 240, gainPeak: 0.16 });
        playTone(ctx, { delay: 0.05, duration: 0.1, type: "sine", freqStart: 880, freqEnd: 1240, gainPeak: 0.08 });
        break;
      case "burrow":
        playNoiseBurst(ctx, { duration: 0.2, filterType: "lowpass", freqStart: 460, freqEnd: 150, gainPeak: 0.2 });
        playTone(ctx, { duration: 0.18, type: "sawtooth", freqStart: 130, freqEnd: 65, gainPeak: 0.13 });
        break;
      case "drill":
        playNoiseBurst(ctx, { duration: 0.09, filterType: "bandpass", freqStart: 1100, freqEnd: 420, gainPeak: 0.18 });
        playTone(ctx, { duration: 0.08, type: "square", freqStart: 210, freqEnd: 82, gainPeak: 0.14 });
        break;
      case "hopper":
        playTone(ctx, { duration: 0.13, type: "sine", freqStart: 290, freqEnd: 690, gainPeak: 0.15 });
        break;
      case "ion_strike":
        playTone(ctx, { duration: 0.42, type: "sawtooth", freqStart: 2200, freqEnd: 180, gainPeak: 0.22 });
        playTone(ctx, { duration: 0.44, type: "sine", freqStart: 140, freqEnd: 42, gainPeak: 0.26 });
        playNoiseBurst(ctx, { duration: 0.38, filterType: "bandpass", freqStart: 2400, freqEnd: 320, gainPeak: 0.24 });
        break;
      case "mine_plant":
        playTone(ctx, { duration: 0.07, type: "sine", freqStart: 1280, freqEnd: 1620, gainPeak: 0.1 });
        playTone(ctx, { delay: 0.09, duration: 0.07, type: "sine", freqStart: 1620, freqEnd: 1980, gainPeak: 0.1 });
        break;
      case "knockback":
        playNoiseBurst(ctx, { duration: 0.18, filterType: "bandpass", freqStart: 880, freqEnd: 280, gainPeak: 0.14 });
        break;
    }
  } catch {
    // Ignore
  }
}

export function playWeaponImpactSound(
  weaponId: PocketWeaponId | undefined,
  mode: "crater" | "dirt" | "mud",
  didHit: boolean,
  radius: number
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (mode === "mud") {
      playNoiseBurst(ctx, { duration: 0.3, filterType: "bandpass", freqStart: 560, freqEnd: 170, q: 2.6, gainPeak: 0.24 });
      playTone(ctx, { duration: 0.22, type: "sine", freqStart: 190, freqEnd: 78, gainPeak: 0.22 });
    } else if (mode === "dirt") {
      playNoiseBurst(ctx, { duration: 0.28, filterType: "lowpass", freqStart: 620, freqEnd: 120, gainPeak: 0.25 });
      playTone(ctx, { duration: 0.2, type: "triangle", freqStart: 145, freqEnd: 48, gainPeak: 0.24 });
    } else if (weaponId === "mega_nuke" || weaponId === "thermobaric" || weaponId === "big_bertha" || radius >= 44) {
      playNoiseBurst(ctx, { duration: 0.65, filterType: "lowpass", freqStart: 1350, freqEnd: 95, gainPeak: 0.36 });
      playTone(ctx, { duration: 0.56, type: "sine", freqStart: 118, freqEnd: 24, gainPeak: 0.35 });
      playTone(ctx, { duration: 0.34, type: "sawtooth", freqStart: 165, freqEnd: 38, gainPeak: 0.16 });
    } else if (weaponId === "laser_beam" || weaponId === "ion_cannon" || weaponId === "plasma_orb") {
      playTone(ctx, { duration: 0.28, type: "sawtooth", freqStart: 1450, freqEnd: 160, gainPeak: 0.18 });
      playNoiseBurst(ctx, { duration: 0.3, filterType: "bandpass", freqStart: 2200, freqEnd: 380, gainPeak: 0.24 });
      playTone(ctx, { duration: 0.24, type: "sine", freqStart: 155, freqEnd: 42, gainPeak: 0.22 });
    } else if (weaponId === "acid_rain") {
      playNoiseBurst(ctx, { duration: 0.28, filterType: "highpass", freqStart: 2300, freqEnd: 950, gainPeak: 0.2 });
      playTone(ctx, { duration: 0.16, type: "triangle", freqStart: 320, freqEnd: 110, gainPeak: 0.12 });
    } else if (weaponId === "seismic_quake") {
      playNoiseBurst(ctx, { duration: 0.42, filterType: "lowpass", freqStart: 540, freqEnd: 70, gainPeak: 0.32 });
      playTone(ctx, { duration: 0.38, type: "sine", freqStart: 98, freqEnd: 26, gainPeak: 0.32 });
    } else if (weaponId === "spider_mine") {
      playTone(ctx, { duration: 0.12, type: "triangle", freqStart: 260, freqEnd: 110, gainPeak: 0.14 });
      playWeaponSpecialCue("mine_plant");
    } else {
      playNoiseBurst(ctx, { duration: 0.3, filterType: "lowpass", freqStart: 1100, freqEnd: 145, gainPeak: 0.26 });
      playTone(ctx, { duration: 0.26, type: "sine", freqStart: 145, freqEnd: 36, gainPeak: 0.26 });
      playTone(ctx, { duration: 0.14, type: "triangle", freqStart: 220, freqEnd: 62, gainPeak: 0.14 });
    }

    // Extra crisp direct/splash DMG confirm accent when hitting a tank
    if (didHit) {
      playTone(ctx, { delay: 0.04, duration: 0.14, type: "triangle", freqStart: 587.33, freqEnd: 880, gainPeak: 0.13 });
      playTone(ctx, { delay: 0.1, duration: 0.18, type: "sine", freqStart: 880, freqEnd: 1174.66, gainPeak: 0.11 });
    }
  } catch {
    // Ignore
  }
}
