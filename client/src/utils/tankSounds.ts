import type { PocketWeaponId } from "@shared/games/pocket-tanks/types";
import { getAudioContext } from "./sound";

export type WeaponSpecialCue =
  | "bounce"
  | "split"
  | "burrow"
  | "drill"
  | "hopper"
  | "ion_strike"
  | "mine_plant"
  | "knockback"
  | "lightning"
  | "vortex"
  | "freeze"
  | "sonic";

interface AudioBusNodes {
  compressor: DynamicsCompressorNode;
  reverbSend: GainNode;
  driveCurve: Float32Array<ArrayBuffer>;
}

const busCache = new WeakMap<AudioContext, AudioBusNodes>();

function createDriveCurve(): Float32Array<ArrayBuffer> {
  const samples = 512;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  // Asymmetric warm propellant/tube saturation
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = x >= 0 ? Math.tanh(x * 3.8) : Math.tanh(x * 2.9);
  }
  return curve;
}

function getBattlefieldBus(ctx: AudioContext): AudioBusNodes {
  const existing = busCache.get(ctx);
  if (existing) return existing;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-13, ctx.currentTime);
  compressor.knee.setValueAtTime(10, ctx.currentTime);
  compressor.ratio.setValueAtTime(6, ctx.currentTime);
  compressor.attack.setValueAtTime(0.002, ctx.currentTime);
  compressor.release.setValueAtTime(0.24, ctx.currentTime);
  compressor.connect(ctx.destination);

  // Synthesize outdoor valley / canyon impulse response (early ridge echoes + warm tail)
  const irDur = 1.65;
  const irLen = Math.max(1, Math.floor(ctx.sampleRate * irDur));
  const irBuffer = ctx.createBuffer(2, irLen, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const chan = irBuffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < irLen; i++) {
      const t = i / ctx.sampleRate;
      const decay = Math.exp(-t * 3.2);
      const raw = (Math.random() * 2 - 1) * decay;
      lp = lp * 0.72 + raw * 0.28;
      // Sparse canyon slapback peaks around ~55ms, ~115ms, ~210ms
      const echo =
        (Math.abs(t - 0.055) < 0.004 ? 0.55 : 0) +
        (Math.abs(t - 0.118) < 0.005 ? 0.35 : 0) +
        (Math.abs(t - 0.215) < 0.006 ? 0.2 : 0);
      chan[i] = (lp + echo * (Math.random() * 2 - 1)) * 0.42;
    }
  }

  const convolver = ctx.createConvolver();
  convolver.buffer = irBuffer;

  const reverbLowpass = ctx.createBiquadFilter();
  reverbLowpass.type = "lowpass";
  reverbLowpass.frequency.setValueAtTime(980, ctx.currentTime);

  const reverbSend = ctx.createGain();
  reverbSend.gain.setValueAtTime(0.42, ctx.currentTime);

  reverbSend.connect(convolver);
  convolver.connect(reverbLowpass);
  reverbLowpass.connect(compressor);

  const nodes: AudioBusNodes = {
    compressor,
    reverbSend,
    driveCurve: createDriveCurve()
  };
  busCache.set(ctx, nodes);
  return nodes;
}

function createSculptedNoiseBuffer(
  ctx: AudioContext,
  duration: number,
  color: "white" | "brown" | "crackle"
): AudioBuffer {
  const count = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buf = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < count; i++) {
    const w = Math.random() * 2 - 1;
    if (color === "white") {
      data[i] = w;
    } else if (color === "brown") {
      brown = (brown + 0.075 * w) / 1.075;
      data[i] = brown * 2.4 + w * 0.18;
    } else {
      // Crackle / shrapnel spikes
      data[i] = Math.random() < 0.06 ? (Math.random() * 2 - 1) * 1.4 : w * 0.16;
    }
  }
  return buf;
}

function playFilteredNoise(
  ctx: AudioContext,
  options: {
    delay?: number;
    duration: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd: number;
    q?: number;
    gainPeak: number;
    color?: "white" | "brown" | "crackle";
    drive?: boolean;
    reverbMix?: number;
    attack?: number;
  }
): void {
  const bus = getBattlefieldBus(ctx);
  const delay = options.delay ?? 0;
  const dur = Math.max(0.015, options.duration);
  const t0 = ctx.currentTime + delay;

  const src = ctx.createBufferSource();
  src.buffer = createSculptedNoiseBuffer(ctx, dur + 0.02, options.color ?? "brown");

  const filter = ctx.createBiquadFilter();
  filter.type = options.filterType;
  filter.frequency.setValueAtTime(Math.max(30, options.freqStart), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(30, options.freqEnd), t0 + dur);
  filter.Q.setValueAtTime(options.q ?? 0.9, t0);

  const gain = ctx.createGain();
  const atk = Math.min(options.attack ?? 0.008, dur * 0.35);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(options.gainPeak, t0 + atk);
  gain.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);

  if (options.drive) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = bus.driveCurve;
    shaper.oversample = "2x";
    src.connect(shaper);
    shaper.connect(filter);
  } else {
    src.connect(filter);
  }

  filter.connect(gain);
  gain.connect(bus.compressor);

  const rMix = options.reverbMix ?? 0.35;
  if (rMix > 0) {
    const revTap = ctx.createGain();
    revTap.gain.setValueAtTime(rMix, t0);
    gain.connect(revTap);
    revTap.connect(bus.reverbSend);
  }

  src.start(t0);
  src.stop(t0 + dur + 0.025);
}

function playSubPressureThump(
  ctx: AudioContext,
  options: {
    delay?: number;
    duration: number;
    startHz: number;
    endHz: number;
    gainPeak: number;
  }
): void {
  const bus = getBattlefieldBus(ctx);
  const dur = Math.max(0.04, options.duration);
  const t0 = ctx.currentTime + (options.delay ?? 0);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(options.startHz, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(18, options.endHz), t0 + dur * 0.85);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(options.gainPeak, t0 + 0.007);
  gain.gain.exponentialRampToValueAtTime(0.0004, t0 + dur);

  osc.connect(gain);
  gain.connect(bus.compressor);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/**
 * Physical 120mm tank cannon muzzle blast + mechanical breech snap + valley echo.
 */
function playRealCannonShot(
  ctx: AudioContext,
  options: {
    delay?: number;
    caliber?: "light" | "standard" | "heavy" | "super";
  } = {}
): void {
  const d = options.delay ?? 0;
  const cal = options.caliber ?? "standard";
  const tailDur = cal === "super" ? 1.25 : cal === "heavy" ? 0.98 : cal === "light" ? 0.42 : 0.72;
  const gainScale = cal === "super" ? 1.15 : cal === "heavy" ? 1.0 : cal === "light" ? 0.72 : 0.9;

  // 1. Heavy steel breech lock transient (no pitch-toy chirp)
  playFilteredNoise(ctx, {
    delay: d,
    duration: 0.022,
    filterType: "bandpass",
    freqStart: 460,
    freqEnd: 290,
    q: 2.8,
    gainPeak: 0.24 * gainScale,
    color: "white",
    reverbMix: 0.08,
    attack: 0.002
  });

  // 2. Sharp propellant supersonic crack
  playFilteredNoise(ctx, {
    delay: d + 0.005,
    duration: 0.085,
    filterType: "bandpass",
    freqStart: 2800,
    freqEnd: 340,
    q: 0.7,
    gainPeak: 0.42 * gainScale,
    color: "white",
    drive: true,
    reverbMix: 0.55,
    attack: 0.002
  });

  // 3. Chest recoil pressure thump + canyon blast roar
  playSubPressureThump(ctx, {
    delay: d + 0.004,
    duration: cal === "light" ? 0.16 : 0.28,
    startHz: cal === "super" ? 84 : cal === "heavy" ? 92 : 108,
    endHz: 22,
    gainPeak: 0.46 * gainScale
  });
  playFilteredNoise(ctx, {
    delay: d + 0.006,
    duration: tailDur,
    filterType: "lowpass",
    freqStart: cal === "super" ? 1150 : 1450,
    freqEnd: 52,
    q: 0.8,
    gainPeak: 0.42 * gainScale,
    color: "brown",
    drive: true,
    reverbMix: 0.72,
    attack: 0.004
  });
}

/**
 * Inharmonic steel armor ring when an AP/HE shell physically strikes a tank hull.
 */
function playArmorHitClang(ctx: AudioContext): void {
  const bus = getBattlefieldBus(ctx);
  const t0 = ctx.currentTime + 0.015;

  // Metallic armor crack transient
  playFilteredNoise(ctx, {
    delay: 0.012,
    duration: 0.045,
    filterType: "bandpass",
    freqStart: 2100,
    freqEnd: 780,
    q: 2.2,
    gainPeak: 0.26,
    color: "white",
    drive: true,
    reverbMix: 0.3,
    attack: 0.002
  });

  // Inharmonic damped steel hull resonance partials (no major/minor chord!)
  for (const [hz, amp, len] of [
    [227, 0.14, 0.22],
    [543, 0.11, 0.18],
    [889, 0.07, 0.13]
  ] as const) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0004, t0 + len);
    osc.connect(g);
    g.connect(bus.compressor);
    osc.start(t0);
    osc.stop(t0 + len + 0.015);
  }
}

/**
 * Authentic artillery / launcher firing SFX for all 30 weapons (zero arcade chirps).
 */
export function playWeaponLaunchSound(weaponId: PocketWeaponId): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (weaponId) {
      case "single_shot":
      case "cluster_bomb":
      case "pineapple":
      case "bouncer":
      case "hopper":
      case "spider_mine":
      case "chain_mine":
      case "ricochet_star":
      case "sawblade":
        playRealCannonShot(ctx, { caliber: "standard" });
        break;

      case "three_shot":
      case "mirv_pod":
        for (let i = 0; i < 3; i++) {
          playRealCannonShot(ctx, { delay: i * 0.1, caliber: "light" });
        }
        break;

      case "five_shot":
      case "acid_rain":
      case "flare_volley":
        for (let i = 0; i < 4; i++) {
          playRealCannonShot(ctx, { delay: i * 0.075, caliber: "light" });
        }
        break;

      case "big_bertha":
      case "thermobaric":
      case "seismic_quake":
      case "mortar_barrage":
      case "bunker_buster":
      case "tornado_shell":
        playRealCannonShot(ctx, { caliber: "heavy" });
        break;

      case "mega_nuke":
      case "solar_flare":
        playRealCannonShot(ctx, { caliber: "super" });
        break;

      case "railgun":
      case "lightning_rod":
        // Electromagnetic rail discharge crack + capacitor discharge
        playFilteredNoise(ctx, {
          duration: 0.11,
          filterType: "bandpass",
          freqStart: 4800,
          freqEnd: 480,
          q: 0.9,
          gainPeak: 0.46,
          color: "white",
          drive: true,
          reverbMix: 0.65,
          attack: 0.001
        });
        playSubPressureThump(ctx, { duration: 0.24, startHz: 118, endHz: 26, gainPeak: 0.38 });
        break;

      case "black_hole":
      case "phantom_shell":
        // Sub-harmonic warp launch
        playSubPressureThump(ctx, { duration: 0.38, startHz: 66, endHz: 24, gainPeak: 0.42 });
        playFilteredNoise(ctx, {
          duration: 0.34,
          filterType: "bandpass",
          freqStart: 920,
          freqEnd: 240,
          q: 2.2,
          gainPeak: 0.28,
          color: "brown",
          reverbMix: 0.62
        });
        break;

      case "sonic_boom":
      case "emp_blast":
        // Punchy acoustic shock pulse
        playSubPressureThump(ctx, { duration: 0.28, startHz: 112, endHz: 24, gainPeak: 0.44 });
        playFilteredNoise(ctx, {
          duration: 0.14,
          filterType: "bandpass",
          freqStart: 2200,
          freqEnd: 320,
          q: 1.4,
          gainPeak: 0.34,
          color: "white",
          drive: true,
          reverbMix: 0.5
        });
        break;

      case "frost_bite":
        playRealCannonShot(ctx, { caliber: "light" });
        playFilteredNoise(ctx, {
          delay: 0.02,
          duration: 0.22,
          filterType: "highpass",
          freqStart: 2800,
          freqEnd: 1100,
          q: 1.6,
          gainPeak: 0.22,
          color: "crackle",
          reverbMix: 0.48
        });
        break;

      case "lava_bomb":
      case "carpet_bomb":
        playRealCannonShot(ctx, { caliber: "standard" });
        playFilteredNoise(ctx, {
          delay: 0.03,
          duration: 0.5,
          filterType: "bandpass",
          freqStart: 1350,
          freqEnd: 260,
          q: 1.1,
          gainPeak: 0.32,
          color: "brown",
          reverbMix: 0.48
        });
        break;

      case "quicksand":
      case "earth_pillar":
        playSubPressureThump(ctx, { duration: 0.26, startHz: 90, endHz: 28, gainPeak: 0.4 });
        playFilteredNoise(ctx, {
          duration: 0.42,
          filterType: "lowpass",
          freqStart: 680,
          freqEnd: 95,
          gainPeak: 0.34,
          color: "brown",
          reverbMix: 0.35
        });
        break;

      case "sniper":
        // Sharp high-velocity AP sabot rifle crack
        playFilteredNoise(ctx, {
          duration: 0.06,
          filterType: "bandpass",
          freqStart: 4200,
          freqEnd: 620,
          q: 0.75,
          gainPeak: 0.45,
          color: "white",
          drive: true,
          reverbMix: 0.65,
          attack: 0.001
        });
        playRealCannonShot(ctx, { delay: 0.004, caliber: "light" });
        break;

      case "digger":
      case "sand_worm":
      case "roller":
      case "dirt_mover":
      case "dirt_ball":
        // Deep muffled mortar thump
        playFilteredNoise(ctx, {
          duration: 0.56,
          filterType: "lowpass",
          freqStart: 780,
          freqEnd: 58,
          gainPeak: 0.44,
          color: "brown",
          drive: true,
          reverbMix: 0.55,
          attack: 0.006
        });
        playSubPressureThump(ctx, { duration: 0.24, startHz: 88, endHz: 26, gainPeak: 0.4 });
        break;

      case "mud_splash":
      case "mud_geyser":
      case "mud_tsunami":
        // Pressurized pneumatic sludge launcher thump
        playSubPressureThump(ctx, { duration: 0.22, startHz: 96, endHz: 32, gainPeak: 0.38 });
        playFilteredNoise(ctx, {
          duration: 0.38,
          filterType: "bandpass",
          freqStart: 620,
          freqEnd: 140,
          q: 1.8,
          gainPeak: 0.36,
          color: "brown",
          reverbMix: 0.32,
          attack: 0.008
        });
        break;

      case "napalm":
        // Incendiary rocket whoosh + propellant roar
        playRealCannonShot(ctx, { caliber: "standard" });
        playFilteredNoise(ctx, {
          delay: 0.03,
          duration: 0.48,
          filterType: "bandpass",
          freqStart: 1200,
          freqEnd: 290,
          q: 1.1,
          gainPeak: 0.28,
          color: "white",
          reverbMix: 0.4
        });
        break;

      case "air_strike":
      case "meteor_shower":
      case "heat_seeker":
        // Tactical rocket tube launch whoosh + crisp ignition
        playFilteredNoise(ctx, {
          duration: 0.055,
          filterType: "bandpass",
          freqStart: 1850,
          freqEnd: 520,
          q: 1.2,
          gainPeak: 0.32,
          color: "white",
          drive: true,
          reverbMix: 0.45,
          attack: 0.002
        });
        playFilteredNoise(ctx, {
          delay: 0.02,
          duration: 0.52,
          filterType: "bandpass",
          freqStart: 980,
          freqEnd: 240,
          q: 1.3,
          gainPeak: 0.34,
          color: "brown",
          reverbMix: 0.55
        });
        break;

      case "jackhammer":
        for (let i = 0; i < 3; i++) {
          playRealCannonShot(ctx, { delay: i * 0.09, caliber: "light" });
        }
        break;

      case "laser_beam":
      case "ion_cannon":
      case "plasma_orb":
        // High-energy capacitor discharge snap + sub-bass air ionization crack
        playFilteredNoise(ctx, {
          duration: 0.14,
          filterType: "bandpass",
          freqStart: 3200,
          freqEnd: 260,
          q: 1.1,
          gainPeak: 0.42,
          color: "white",
          drive: true,
          reverbMix: 0.55,
          attack: 0.002
        });
        playSubPressureThump(ctx, { duration: 0.26, startHz: 115, endHz: 28, gainPeak: 0.36 });
        playFilteredNoise(ctx, {
          delay: 0.03,
          duration: 0.42,
          filterType: "lowpass",
          freqStart: 880,
          freqEnd: 110,
          gainPeak: 0.3,
          color: "brown",
          reverbMix: 0.65
        });
        break;
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export function playWeaponSpecialCue(cue: WeaponSpecialCue): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (cue) {
      case "bounce":
      case "hopper":
        // Crisp metallic rock/shell ricochet transient (no rubber boing)
        playFilteredNoise(ctx, {
          duration: 0.08,
          filterType: "bandpass",
          freqStart: 1650,
          freqEnd: 540,
          q: 3.4,
          gainPeak: 0.24,
          color: "white",
          drive: true,
          reverbMix: 0.35,
          attack: 0.002
        });
        break;
      case "split":
        // Crisp mid-air flak/airburst detonation crack
        playFilteredNoise(ctx, {
          duration: 0.16,
          filterType: "bandpass",
          freqStart: 2400,
          freqEnd: 320,
          q: 0.9,
          gainPeak: 0.3,
          color: "white",
          drive: true,
          reverbMix: 0.5,
          attack: 0.002
        });
        playSubPressureThump(ctx, { duration: 0.12, startHz: 98, endHz: 34, gainPeak: 0.24 });
        break;
      case "burrow":
      case "drill":
        // Subterranean muffled seismic thump
        playSubPressureThump(ctx, { duration: 0.24, startHz: 85, endHz: 26, gainPeak: 0.34 });
        playFilteredNoise(ctx, {
          duration: 0.36,
          filterType: "lowpass",
          freqStart: 420,
          freqEnd: 70,
          gainPeak: 0.28,
          color: "brown",
          reverbMix: 0.25
        });
        break;
      case "ion_strike":
        // Thunderclap atmospheric strike
        playFilteredNoise(ctx, {
          duration: 0.14,
          filterType: "bandpass",
          freqStart: 3600,
          freqEnd: 420,
          q: 0.8,
          gainPeak: 0.46,
          color: "white",
          drive: true,
          reverbMix: 0.72,
          attack: 0.002
        });
        playSubPressureThump(ctx, { duration: 0.42, startHz: 94, endHz: 21, gainPeak: 0.46 });
        playFilteredNoise(ctx, {
          delay: 0.04,
          duration: 1.15,
          filterType: "lowpass",
          freqStart: 950,
          freqEnd: 52,
          gainPeak: 0.36,
          color: "brown",
          reverbMix: 0.75
        });
        break;
      case "mine_plant":
        // Heavy mechanical latch click
        playFilteredNoise(ctx, {
          duration: 0.025,
          filterType: "bandpass",
          freqStart: 1200,
          freqEnd: 480,
          q: 2.5,
          gainPeak: 0.18,
          color: "white",
          reverbMix: 0.1,
          attack: 0.001
        });
        break;
      case "knockback":
        playFilteredNoise(ctx, {
          duration: 0.26,
          filterType: "lowpass",
          freqStart: 560,
          freqEnd: 110,
          gainPeak: 0.2,
          color: "brown",
          reverbMix: 0.4
        });
        break;
      case "lightning":
        // Whipping high-voltage arc snap + crisp thunder roll
        playFilteredNoise(ctx, {
          duration: 0.14,
          filterType: "bandpass",
          freqStart: 4600,
          freqEnd: 420,
          q: 0.85,
          gainPeak: 0.48,
          color: "white",
          drive: true,
          reverbMix: 0.72,
          attack: 0.001
        });
        playSubPressureThump(ctx, { delay: 0.03, duration: 0.48, startHz: 84, endHz: 20, gainPeak: 0.44 });
        break;
      case "vortex":
        // Reverse pressure pull + deep sub-bass drop
        playSubPressureThump(ctx, { duration: 0.55, startHz: 44, endHz: 110, gainPeak: 0.42 });
        playFilteredNoise(ctx, {
          duration: 0.48,
          filterType: "bandpass",
          freqStart: 320,
          freqEnd: 1150,
          q: 2.0,
          gainPeak: 0.28,
          color: "brown",
          reverbMix: 0.65
        });
        break;
      case "freeze":
        // Crisp crystalline shatter + frost burst
        playFilteredNoise(ctx, {
          duration: 0.22,
          filterType: "highpass",
          freqStart: 2400,
          freqEnd: 4800,
          q: 2.2,
          gainPeak: 0.34,
          color: "crackle",
          reverbMix: 0.52,
          attack: 0.002
        });
        playSubPressureThump(ctx, { duration: 0.18, startHz: 95, endHz: 32, gainPeak: 0.26 });
        break;
      case "sonic":
        // Deep punchy acoustic wave + pressure ring
        playSubPressureThump(ctx, { duration: 0.38, startHz: 118, endHz: 22, gainPeak: 0.46 });
        playFilteredNoise(ctx, {
          duration: 0.28,
          filterType: "bandpass",
          freqStart: 1600,
          freqEnd: 240,
          q: 1.5,
          gainPeak: 0.34,
          color: "white",
          drive: true,
          reverbMix: 0.58,
          attack: 0.002
        });
        break;
    }
  } catch {
    // Ignore
  }
}

/**
 * Physical multi-stage explosion & impact acoustics (shockwave crack + canyon sub-rumble + falling dirt/debris + steel armor clang on hit).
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
      // Heavy dense wet mud slam + viscous squelch + dripping sludge fallout
      playSubPressureThump(ctx, { duration: 0.24, startHz: 78, endHz: 26, gainPeak: 0.42 });
      playFilteredNoise(ctx, {
        duration: 0.44,
        filterType: "bandpass",
        freqStart: 780,
        freqEnd: 145,
        q: 3.4,
        gainPeak: 0.4,
        color: "brown",
        reverbMix: 0.28,
        attack: 0.006
      });
      for (let s = 0; s < 3; s++) {
        playFilteredNoise(ctx, {
          delay: 0.1 + s * 0.095,
          duration: 0.12,
          filterType: "bandpass",
          freqStart: 580 - s * 90,
          freqEnd: 180,
          q: 4.0,
          gainPeak: 0.18 - s * 0.03,
          color: "white",
          reverbMix: 0.18,
          attack: 0.004
        });
      }
    } else if (mode === "dirt") {
      // Deep packed earth detonation + cascading rock/soil shower
      playSubPressureThump(ctx, { duration: 0.34, startHz: 86, endHz: 24, gainPeak: 0.44 });
      playFilteredNoise(ctx, {
        duration: 0.72,
        filterType: "lowpass",
        freqStart: 920,
        freqEnd: 62,
        gainPeak: 0.42,
        color: "brown",
        drive: true,
        reverbMix: 0.55,
        attack: 0.004
      });
      playFilteredNoise(ctx, {
        delay: 0.16,
        duration: 0.54,
        filterType: "bandpass",
        freqStart: 1350,
        freqEnd: 320,
        q: 1.2,
        gainPeak: 0.22,
        color: "crackle",
        reverbMix: 0.35
      });
    } else if (
      weaponId === "mega_nuke" ||
      weaponId === "solar_flare" ||
      weaponId === "thermobaric" ||
      weaponId === "big_bertha" ||
      radius >= 44
    ) {
      // Massive heavy warhead blast + double shockwave crack + long rolling valley rumble + shrapnel fallout
      playFilteredNoise(ctx, {
        duration: 0.12,
        filterType: "bandpass",
        freqStart: 3000,
        freqEnd: 360,
        q: 0.7,
        gainPeak: 0.48,
        color: "white",
        drive: true,
        reverbMix: 0.75,
        attack: 0.002
      });
      playSubPressureThump(ctx, { duration: 0.65, startHz: 86, endHz: 18, gainPeak: 0.52 });
      playFilteredNoise(ctx, {
        delay: 0.01,
        duration: 1.85,
        filterType: "lowpass",
        freqStart: 1350,
        freqEnd: 44,
        q: 0.85,
        gainPeak: 0.5,
        color: "brown",
        drive: true,
        reverbMix: 0.82,
        attack: 0.004
      });
      playSubPressureThump(ctx, {
        delay: 0.2,
        duration: 0.55,
        startHz: 68,
        endHz: 20,
        gainPeak: 0.34
      });
      // Debris & rock rain
      for (let d = 0; d < 5; d++) {
        playFilteredNoise(ctx, {
          delay: 0.3 + d * 0.14,
          duration: 0.18,
          filterType: "bandpass",
          freqStart: 1700 - d * 180,
          freqEnd: 380,
          q: 1.4,
          gainPeak: 0.15,
          color: "crackle",
          reverbMix: 0.45,
          attack: 0.003
        });
      }
    } else if (weaponId === "seismic_quake") {
      playSubPressureThump(ctx, { duration: 0.68, startHz: 74, endHz: 19, gainPeak: 0.5 });
      playFilteredNoise(ctx, {
        duration: 1.25,
        filterType: "lowpass",
        freqStart: 540,
        freqEnd: 42,
        gainPeak: 0.46,
        color: "brown",
        drive: true,
        reverbMix: 0.62,
        attack: 0.005
      });
    } else {
      // Standard HE artillery shell detonation + canyon boom + scattered dirt/shrapnel crackle
      playFilteredNoise(ctx, {
        duration: 0.075,
        filterType: "bandpass",
        freqStart: 2500,
        freqEnd: 380,
        q: 0.8,
        gainPeak: 0.4,
        color: "white",
        drive: true,
        reverbMix: 0.65,
        attack: 0.002
      });
      playSubPressureThump(ctx, { duration: 0.42, startHz: 94, endHz: 22, gainPeak: 0.45 });
      playFilteredNoise(ctx, {
        delay: 0.01,
        duration: 1.05,
        filterType: "lowpass",
        freqStart: 1180,
        freqEnd: 52,
        q: 0.85,
        gainPeak: 0.42,
        color: "brown",
        drive: true,
        reverbMix: 0.72,
        attack: 0.004
      });
      playFilteredNoise(ctx, {
        delay: 0.2,
        duration: 0.45,
        filterType: "bandpass",
        freqStart: 1500,
        freqEnd: 360,
        q: 1.3,
        gainPeak: 0.18,
        color: "crackle",
        reverbMix: 0.42
      });
    }

    if (didHit) {
      playArmorHitClang(ctx);
    }
  } catch {
    // Ignore
  }
}
