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

let cachedDriveCurve: Float32Array<ArrayBuffer> | null = null;
function getSaturationCurve(): Float32Array<ArrayBuffer> {
  if (cachedDriveCurve) return cachedDriveCurve;
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const deg = 18;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + deg) * x * 20 * (Math.PI / 180)) / (Math.PI + deg * Math.abs(x));
  }
  cachedDriveCurve = curve;
  return curve;
}

/**
 * Generates a realistic heavy saturated rumble/explosion/cannon boom with sweeping lowpass filter.
 */
function playHeavyBoomLayer(
  ctx: AudioContext,
  options: {
    delay?: number;
    duration: number;
    subStartHz: number;
    subEndHz: number;
    noiseStartHz: number;
    noiseEndHz: number;
    gainPeak: number;
    drive?: boolean;
  }
): void {
  const delay = options.delay ?? 0;
  const dur = Math.max(0.15, options.duration);
  const t0 = ctx.currentTime + delay;

  // 1. Sub-bass chest punch oscillator
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = "sine";
  sub.frequency.setValueAtTime(options.subStartHz, t0);
  sub.frequency.exponentialRampToValueAtTime(Math.max(20, options.subEndHz), t0 + dur * 0.72);
  subGain.gain.setValueAtTime(0.001, t0);
  subGain.gain.linearRampToValueAtTime(options.gainPeak * 0.9, t0 + 0.014);
  subGain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur * 0.85);
  sub.connect(subGain);
  subGain.connect(ctx.destination);
  sub.start(t0);
  sub.stop(t0 + dur);

  // 2. Shaped broadband noise -> saturation waveshaper -> sweeping lowpass tail
  const count = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < count; i++) {
    const white = Math.random() * 2 - 1;
    // Slight pink/brown warmth mix so blasts sound full-bodied instead of harsh static
    lastOut = (lastOut + 0.12 * white) / 1.12;
    data[i] = (white * 0.45 + lastOut * 1.45) * 0.85;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(options.noiseStartHz, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(45, options.noiseEndHz), t0 + dur);
  filter.Q.setValueAtTime(0.95, t0);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, t0);
  noiseGain.gain.linearRampToValueAtTime(options.gainPeak, t0 + 0.012);
  noiseGain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

  if (options.drive !== false) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = getSaturationCurve();
    shaper.oversample = "2x";
    src.connect(shaper);
    shaper.connect(filter);
  } else {
    src.connect(filter);
  }
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/**
 * Distinct realistic cannon/artillery launch SFX for all 30 Tank Blitz / Tank Ultra weapons.
 */
export function playWeaponLaunchSound(weaponId: PocketWeaponId): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    // Subtle mechanical steel breech slam present on all physical launchers
    const isEnergy =
      weaponId === "laser_beam" || weaponId === "plasma_orb" || weaponId === "ion_cannon";
    if (!isEnergy) {
      playTone(ctx, { duration: 0.045, type: "triangle", freqStart: 380, freqEnd: 120, gainPeak: 0.14 });
    }

    switch (weaponId) {
      case "single_shot":
        playHeavyBoomLayer(ctx, {
          duration: 0.58,
          subStartHz: 145,
          subEndHz: 34,
          noiseStartHz: 2100,
          noiseEndHz: 110,
          gainPeak: 0.34
        });
        playTone(ctx, { delay: 0.06, duration: 0.65, type: "sine", freqStart: 880, freqEnd: 340, gainPeak: 0.045 });
        break;

      case "three_shot":
        for (let i = 0; i < 3; i++) {
          playHeavyBoomLayer(ctx, {
            delay: i * 0.11,
            duration: 0.32,
            subStartHz: 165 + i * 18,
            subEndHz: 42,
            noiseStartHz: 1950,
            noiseEndHz: 150,
            gainPeak: 0.24
          });
        }
        break;

      case "five_shot":
        for (let i = 0; i < 5; i++) {
          playHeavyBoomLayer(ctx, {
            delay: i * 0.075,
            duration: 0.25,
            subStartHz: 185 + i * 15,
            subEndHz: 48,
            noiseStartHz: 2100,
            noiseEndHz: 180,
            gainPeak: 0.19
          });
        }
        break;

      case "big_bertha":
        playHeavyBoomLayer(ctx, {
          duration: 0.95,
          subStartHz: 118,
          subEndHz: 24,
          noiseStartHz: 1850,
          noiseEndHz: 75,
          gainPeak: 0.42
        });
        playTone(ctx, { delay: 0.1, duration: 0.9, type: "sine", freqStart: 540, freqEnd: 170, gainPeak: 0.05 });
        break;

      case "sniper":
        playHeavyBoomLayer(ctx, {
          duration: 0.38,
          subStartHz: 210,
          subEndHz: 45,
          noiseStartHz: 4200,
          noiseEndHz: 280,
          gainPeak: 0.36
        });
        playTone(ctx, { duration: 0.12, type: "sawtooth", freqStart: 1800, freqEnd: 140, gainPeak: 0.22 });
        break;

      case "bouncer":
        playHeavyBoomLayer(ctx, {
          duration: 0.36,
          subStartHz: 155,
          subEndHz: 48,
          noiseStartHz: 1400,
          noiseEndHz: 180,
          gainPeak: 0.24
        });
        playTone(ctx, { delay: 0.02, duration: 0.26, type: "sine", freqStart: 240, freqEnd: 740, gainPeak: 0.16 });
        break;

      case "digger":
        playHeavyBoomLayer(ctx, {
          duration: 0.46,
          subStartHz: 140,
          subEndHz: 40,
          noiseStartHz: 1300,
          noiseEndHz: 120,
          gainPeak: 0.28
        });
        playTone(ctx, { delay: 0.04, duration: 0.32, type: "sawtooth", freqStart: 240, freqEnd: 92, gainPeak: 0.14 });
        break;

      case "dirt_mover":
      case "dirt_ball":
        playHeavyBoomLayer(ctx, {
          duration: 0.56,
          subStartHz: 125,
          subEndHz: 32,
          noiseStartHz: 950,
          noiseEndHz: 95,
          gainPeak: 0.32
        });
        break;

      case "mud_splash":
      case "mud_geyser":
      case "mud_tsunami":
        playHeavyBoomLayer(ctx, {
          duration: 0.44,
          subStartHz: 140,
          subEndHz: 46,
          noiseStartHz: 1100,
          noiseEndHz: 160,
          gainPeak: 0.25,
          drive: false
        });
        playTone(ctx, { duration: 0.24, type: "sine", freqStart: 185, freqEnd: 370, gainPeak: 0.15 });
        break;

      case "napalm":
        playHeavyBoomLayer(ctx, {
          duration: 0.68,
          subStartHz: 135,
          subEndHz: 34,
          noiseStartHz: 2400,
          noiseEndHz: 180,
          gainPeak: 0.33
        });
        playNoiseBurst(ctx, { delay: 0.05, duration: 0.52, filterType: "bandpass", freqStart: 1350, freqEnd: 420, gainPeak: 0.18 });
        break;

      case "air_strike":
        playTone(ctx, { duration: 0.1, type: "sine", freqStart: 1320, freqEnd: 1320, gainPeak: 0.11 });
        playTone(ctx, { delay: 0.12, duration: 0.12, type: "sine", freqStart: 1760, freqEnd: 1760, gainPeak: 0.12 });
        playHeavyBoomLayer(ctx, {
          delay: 0.06,
          duration: 0.48,
          subStartHz: 150,
          subEndHz: 42,
          noiseStartHz: 1700,
          noiseEndHz: 160,
          gainPeak: 0.24
        });
        break;

      case "hopper":
        playHeavyBoomLayer(ctx, {
          duration: 0.34,
          subStartHz: 160,
          subEndHz: 48,
          noiseStartHz: 1400,
          noiseEndHz: 180,
          gainPeak: 0.24
        });
        playTone(ctx, { duration: 0.22, type: "sine", freqStart: 280, freqEnd: 760, gainPeak: 0.16 });
        break;

      case "laser_beam":
        playTone(ctx, { duration: 0.42, type: "sawtooth", freqStart: 2150, freqEnd: 260, gainPeak: 0.22 });
        playTone(ctx, { duration: 0.38, type: "sine", freqStart: 2800, freqEnd: 480, gainPeak: 0.16 });
        playNoiseBurst(ctx, { duration: 0.3, filterType: "highpass", freqStart: 2400, freqEnd: 950, gainPeak: 0.16 });
        break;

      case "pineapple":
        playHeavyBoomLayer(ctx, {
          duration: 0.48,
          subStartHz: 165,
          subEndHz: 40,
          noiseStartHz: 1950,
          noiseEndHz: 150,
          gainPeak: 0.3
        });
        playTone(ctx, { delay: 0.04, duration: 0.16, type: "sine", freqStart: 1560, freqEnd: 880, gainPeak: 0.08 });
        break;

      case "cluster_bomb":
        playHeavyBoomLayer(ctx, {
          duration: 0.65,
          subStartHz: 138,
          subEndHz: 32,
          noiseStartHz: 1850,
          noiseEndHz: 110,
          gainPeak: 0.34
        });
        break;

      case "plasma_orb":
        playTone(ctx, { duration: 0.46, type: "sawtooth", freqStart: 170, freqEnd: 560, gainPeak: 0.18 });
        playTone(ctx, { duration: 0.46, type: "sine", freqStart: 680, freqEnd: 1240, gainPeak: 0.16 });
        playNoiseBurst(ctx, { duration: 0.34, filterType: "bandpass", freqStart: 1900, freqEnd: 820, q: 2.0, gainPeak: 0.16 });
        break;

      case "roller":
        playHeavyBoomLayer(ctx, {
          duration: 0.45,
          subStartHz: 150,
          subEndHz: 42,
          noiseStartHz: 1600,
          noiseEndHz: 180,
          gainPeak: 0.26
        });
        playTone(ctx, { duration: 0.34, type: "sawtooth", freqStart: 175, freqEnd: 380, gainPeak: 0.14 });
        break;

      case "jackhammer":
        for (let i = 0; i < 3; i++) {
          playHeavyBoomLayer(ctx, {
            delay: i * 0.08,
            duration: 0.22,
            subStartHz: 185,
            subEndHz: 52,
            noiseStartHz: 1750,
            noiseEndHz: 220,
            gainPeak: 0.22
          });
        }
        break;

      case "spider_mine":
        playHeavyBoomLayer(ctx, {
          duration: 0.35,
          subStartHz: 165,
          subEndHz: 52,
          noiseStartHz: 1500,
          noiseEndHz: 220,
          gainPeak: 0.22
        });
        playTone(ctx, { delay: 0.08, duration: 0.09, type: "sine", freqStart: 1220, freqEnd: 1580, gainPeak: 0.1 });
        playTone(ctx, { delay: 0.17, duration: 0.09, type: "sine", freqStart: 1580, freqEnd: 1940, gainPeak: 0.1 });
        break;

      case "heat_seeker":
        playTone(ctx, { duration: 0.1, type: "square", freqStart: 1020, freqEnd: 1180, gainPeak: 0.08 });
        playTone(ctx, { delay: 0.11, duration: 0.12, type: "square", freqStart: 1420, freqEnd: 1680, gainPeak: 0.09 });
        playHeavyBoomLayer(ctx, {
          delay: 0.06,
          duration: 0.56,
          subStartHz: 145,
          subEndHz: 38,
          noiseStartHz: 2200,
          noiseEndHz: 180,
          gainPeak: 0.28
        });
        break;

      case "sand_worm":
        playHeavyBoomLayer(ctx, {
          duration: 0.62,
          subStartHz: 118,
          subEndHz: 32,
          noiseStartHz: 1150,
          noiseEndHz: 95,
          gainPeak: 0.32
        });
        break;

      case "mega_nuke":
        playTone(ctx, { duration: 0.18, type: "sawtooth", freqStart: 520, freqEnd: 780, gainPeak: 0.13 });
        playHeavyBoomLayer(ctx, {
          delay: 0.06,
          duration: 1.05,
          subStartHz: 112,
          subEndHz: 22,
          noiseStartHz: 1900,
          noiseEndHz: 68,
          gainPeak: 0.44
        });
        break;

      case "thermobaric":
        playHeavyBoomLayer(ctx, {
          duration: 0.86,
          subStartHz: 124,
          subEndHz: 26,
          noiseStartHz: 2200,
          noiseEndHz: 85,
          gainPeak: 0.4
        });
        break;

      case "meteor_shower":
        playTone(ctx, { duration: 0.12, type: "sine", freqStart: 1180, freqEnd: 1640, gainPeak: 0.1 });
        playHeavyBoomLayer(ctx, {
          delay: 0.04,
          duration: 0.62,
          subStartHz: 150,
          subEndHz: 36,
          noiseStartHz: 2300,
          noiseEndHz: 150,
          gainPeak: 0.3
        });
        break;

      case "ion_cannon":
        playTone(ctx, { duration: 0.16, type: "sine", freqStart: 880, freqEnd: 1760, gainPeak: 0.13 });
        playTone(ctx, { delay: 0.14, duration: 0.32, type: "sawtooth", freqStart: 440, freqEnd: 1560, gainPeak: 0.12 });
        playNoiseBurst(ctx, { delay: 0.08, duration: 0.34, filterType: "highpass", freqStart: 2200, freqEnd: 950, gainPeak: 0.14 });
        break;

      case "seismic_quake":
        playHeavyBoomLayer(ctx, {
          duration: 0.78,
          subStartHz: 108,
          subEndHz: 25,
          noiseStartHz: 950,
          noiseEndHz: 65,
          gainPeak: 0.38
        });
        break;

      case "acid_rain":
        playHeavyBoomLayer(ctx, {
          duration: 0.45,
          subStartHz: 155,
          subEndHz: 46,
          noiseStartHz: 2400,
          noiseEndHz: 260,
          gainPeak: 0.24
        });
        playNoiseBurst(ctx, { delay: 0.05, duration: 0.36, filterType: "highpass", freqStart: 2600, freqEnd: 1300, gainPeak: 0.16 });
        break;
    }
  } catch {
    // Ignore mobile audio restrictions
  }
}

export function playWeaponSpecialCue(cue: WeaponSpecialCue): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (cue) {
      case "bounce":
        playTone(ctx, { duration: 0.18, type: "sine", freqStart: 300, freqEnd: 780, gainPeak: 0.18 });
        playNoiseBurst(ctx, { duration: 0.1, filterType: "bandpass", freqStart: 950, freqEnd: 420, gainPeak: 0.12 });
        break;
      case "split":
        playHeavyBoomLayer(ctx, {
          duration: 0.34,
          subStartHz: 190,
          subEndHz: 55,
          noiseStartHz: 2800,
          noiseEndHz: 320,
          gainPeak: 0.26
        });
        break;
      case "burrow":
        playHeavyBoomLayer(ctx, {
          duration: 0.46,
          subStartHz: 120,
          subEndHz: 40,
          noiseStartHz: 850,
          noiseEndHz: 110,
          gainPeak: 0.26
        });
        break;
      case "drill":
        playHeavyBoomLayer(ctx, {
          duration: 0.22,
          subStartHz: 175,
          subEndHz: 55,
          noiseStartHz: 1600,
          noiseEndHz: 280,
          gainPeak: 0.25
        });
        break;
      case "hopper":
        playTone(ctx, { duration: 0.18, type: "sine", freqStart: 280, freqEnd: 720, gainPeak: 0.16 });
        break;
      case "ion_strike":
        playHeavyBoomLayer(ctx, {
          duration: 0.85,
          subStartHz: 135,
          subEndHz: 28,
          noiseStartHz: 3200,
          noiseEndHz: 140,
          gainPeak: 0.38
        });
        playTone(ctx, { duration: 0.56, type: "sawtooth", freqStart: 2200, freqEnd: 180, gainPeak: 0.22 });
        break;
      case "mine_plant":
        playTone(ctx, { duration: 0.08, type: "sine", freqStart: 1280, freqEnd: 1620, gainPeak: 0.11 });
        playTone(ctx, { delay: 0.1, duration: 0.08, type: "sine", freqStart: 1620, freqEnd: 1980, gainPeak: 0.11 });
        break;
      case "knockback":
        playNoiseBurst(ctx, { duration: 0.24, filterType: "bandpass", freqStart: 920, freqEnd: 260, gainPeak: 0.16 });
        break;
    }
  } catch {
    // Ignore
  }
}

/**
 * Heavy multi-stage explosion & blast impact SFX (sub-bass shockwave + saturated fireball rumble + debris crackle + armor clang on hit).
 */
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
      playHeavyBoomLayer(ctx, {
        duration: 0.58,
        subStartHz: 145,
        subEndHz: 48,
        noiseStartHz: 850,
        noiseEndHz: 135,
        gainPeak: 0.3,
        drive: false
      });
      playTone(ctx, { duration: 0.28, type: "sine", freqStart: 210, freqEnd: 74, gainPeak: 0.22 });
    } else if (mode === "dirt") {
      playHeavyBoomLayer(ctx, {
        duration: 0.62,
        subStartHz: 130,
        subEndHz: 36,
        noiseStartHz: 1050,
        noiseEndHz: 95,
        gainPeak: 0.34
      });
      // Falling rock/dirt clod scatter
      playNoiseBurst(ctx, { delay: 0.16, duration: 0.32, filterType: "bandpass", freqStart: 1200, freqEnd: 420, gainPeak: 0.14 });
    } else if (
      weaponId === "mega_nuke" ||
      weaponId === "thermobaric" ||
      weaponId === "big_bertha" ||
      radius >= 44
    ) {
      // Massive nuclear / thermobaric blast + double rolling echo + debris rain
      playHeavyBoomLayer(ctx, {
        duration: 1.65,
        subStartHz: 108,
        subEndHz: 20,
        noiseStartHz: 2400,
        noiseEndHz: 55,
        gainPeak: 0.48
      });
      playHeavyBoomLayer(ctx, {
        delay: 0.18,
        duration: 1.35,
        subStartHz: 82,
        subEndHz: 24,
        noiseStartHz: 1200,
        noiseEndHz: 60,
        gainPeak: 0.28
      });
      playNoiseBurst(ctx, { delay: 0.35, duration: 0.55, filterType: "bandpass", freqStart: 1900, freqEnd: 360, gainPeak: 0.16 });
    } else if (
      weaponId === "laser_beam" ||
      weaponId === "ion_cannon" ||
      weaponId === "plasma_orb"
    ) {
      playHeavyBoomLayer(ctx, {
        duration: 0.72,
        subStartHz: 145,
        subEndHz: 34,
        noiseStartHz: 2800,
        noiseEndHz: 120,
        gainPeak: 0.34
      });
      playTone(ctx, { duration: 0.34, type: "sawtooth", freqStart: 1550, freqEnd: 145, gainPeak: 0.19 });
    } else if (weaponId === "acid_rain") {
      playHeavyBoomLayer(ctx, {
        duration: 0.46,
        subStartHz: 155,
        subEndHz: 46,
        noiseStartHz: 2200,
        noiseEndHz: 220,
        gainPeak: 0.22
      });
      playNoiseBurst(ctx, { delay: 0.08, duration: 0.48, filterType: "highpass", freqStart: 2500, freqEnd: 950, gainPeak: 0.18 });
    } else if (weaponId === "seismic_quake") {
      playHeavyBoomLayer(ctx, {
        duration: 1.1,
        subStartHz: 96,
        subEndHz: 22,
        noiseStartHz: 980,
        noiseEndHz: 58,
        gainPeak: 0.42
      });
    } else if (weaponId === "spider_mine") {
      playHeavyBoomLayer(ctx, {
        duration: 0.4,
        subStartHz: 175,
        subEndHz: 48,
        noiseStartHz: 1450,
        noiseEndHz: 160,
        gainPeak: 0.24
      });
      playWeaponSpecialCue("mine_plant");
    } else {
      // Standard high-explosive artillery shell blast + rolling echo + shrapnel dirt shower
      playHeavyBoomLayer(ctx, {
        duration: 0.92,
        subStartHz: 132,
        subEndHz: 28,
        noiseStartHz: 2150,
        noiseEndHz: 85,
        gainPeak: 0.38
      });
      playNoiseBurst(ctx, { delay: 0.18, duration: 0.38, filterType: "bandpass", freqStart: 1550, freqEnd: 380, gainPeak: 0.14 });
    }

    // Steel tank armor clang + hit confirm ping when damage actually lands on a tank
    if (didHit) {
      playTone(ctx, { delay: 0.02, duration: 0.22, type: "triangle", freqStart: 940, freqEnd: 410, gainPeak: 0.18 });
      playTone(ctx, { delay: 0.08, duration: 0.18, type: "sine", freqStart: 784, freqEnd: 1175, gainPeak: 0.13 });
    }
  } catch {
    // Ignore
  }
}
