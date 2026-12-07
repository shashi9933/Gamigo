let audioCtx: AudioContext | null = null;
let soundEnabledGlobal = true;
let hapticsEnabledGlobal = true;
let listenersBound = false;
const lastPlayedAt = new Map<string, number>();

export function setSoundEnabled(enabled: boolean): void {
  soundEnabledGlobal = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabledGlobal;
}

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabledGlobal = enabled;
}

function bindAudioResumeListeners(): void {
  if (listenersBound || typeof document === "undefined") return;
  listenersBound = true;

  const tryResume = () => {
    if (!soundEnabledGlobal) return;
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) audioCtx = new Ctor();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      void audioCtx.resume().catch(() => {});
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      tryResume();
    }
  });
  window.addEventListener("pointerdown", tryResume, { passive: true });
  window.addEventListener("keydown", tryResume, { passive: true });
}

export function getAudioContext(): AudioContext | null {
  if (!soundEnabledGlobal || typeof window === "undefined") return null;
  bindAudioResumeListeners();
  if (!audioCtx) {
    const nav = navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } };
    if (nav.userActivation && !nav.userActivation.hasBeenActive) {
      return null;
    }
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type SoundEffect =
  | "card"
  | "chip"
  | "tile"
  | "wood_tap"
  | "tick"
  | "tick_urgent"
  | "dice_roll"
  | "chat"
  | "turn"
  | "invite"
  | "uno"
  | "win"
  | "loss"
  | "draw"
  | "error"
  | "night"
  | "dawn"
  | "howl"
  | "gavel"
  | "select"
  | "move"
  | "capture"
  | "explosion"
  | "splash"
  | "hit"
  | "miss"
  | "penalty"
  | "score"
  | "reaction"
  | "start"
  | "ready"
  | "tank_move"
  | "whoosh";

export function playNoiseBurst(
  ctx: AudioContext,
  options: {
    delay?: number;
    duration: number;
    filterType?: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    gainPeak: number;
  }
): void {
  const delay = options.delay ?? 0;
  const dur = Math.max(0.02, options.duration);
  const count = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < count; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = options.filterType ?? "bandpass";
  filter.frequency.setValueAtTime(Math.max(40, options.freqStart), t0);
  if (options.freqEnd !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, options.freqEnd), t0 + dur);
  }
  filter.Q.setValueAtTime(options.q ?? 1.2, t0);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, t0);
  gain.gain.linearRampToValueAtTime(options.gainPeak, t0 + Math.min(0.015, dur * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.015);
}

export function playTone(
  ctx: AudioContext,
  options: {
    delay?: number;
    duration: number;
    type?: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    gainPeak: number;
  }
): void {
  const delay = options.delay ?? 0;
  const dur = Math.max(0.02, options.duration);
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = options.type ?? "sine";
  osc.frequency.setValueAtTime(Math.max(25, options.freqStart), t0);
  if (options.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, options.freqEnd), t0 + dur);
  }
  gain.gain.setValueAtTime(0.0008, t0);
  gain.gain.linearRampToValueAtTime(options.gainPeak, t0 + Math.min(0.012, dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.015);
}

export function playSound(effect: SoundEffect): void {
  try {
    const nowPerf = typeof performance !== "undefined" ? performance.now() : Date.now();
    const minGapMs = effect === "tick" || effect === "tick_urgent" ? 200 : 55;
    const prev = lastPlayedAt.get(effect) ?? 0;
    if (nowPerf - prev < minGapMs) return;
    lastPlayedAt.set(effect, nowPerf);

    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (effect) {
      case "card":
        playNoiseBurst(ctx, { duration: 0.06, filterType: "highpass", freqStart: 1800, freqEnd: 900, gainPeak: 0.08 });
        playTone(ctx, { duration: 0.065, type: "triangle", freqStart: 360, freqEnd: 175, gainPeak: 0.12 });
        break;
      case "chip":
        playTone(ctx, { duration: 0.055, type: "sine", freqStart: 1620, freqEnd: 1080, gainPeak: 0.1 });
        playTone(ctx, { delay: 0.028, duration: 0.055, type: "triangle", freqStart: 2240, freqEnd: 1450, gainPeak: 0.05 });
        break;
      case "tile":
        playTone(ctx, { duration: 0.055, type: "sine", freqStart: 540, freqEnd: 740, gainPeak: 0.09 });
        break;
      case "select":
        playTone(ctx, { duration: 0.04, type: "sine", freqStart: 660, freqEnd: 880, gainPeak: 0.065 });
        break;
      case "move":
        playTone(ctx, { duration: 0.055, type: "triangle", freqStart: 310, freqEnd: 420, gainPeak: 0.08 });
        break;
      case "wood_tap":
        playTone(ctx, { duration: 0.045, type: "triangle", freqStart: 260, freqEnd: 118, gainPeak: 0.13 });
        playTone(ctx, { duration: 0.026, type: "sine", freqStart: 690, freqEnd: 320, gainPeak: 0.06 });
        break;
      case "capture":
        playNoiseBurst(ctx, { duration: 0.08, filterType: "bandpass", freqStart: 1100, freqEnd: 420, gainPeak: 0.12 });
        playTone(ctx, { duration: 0.09, type: "triangle", freqStart: 420, freqEnd: 150, gainPeak: 0.16 });
        playTone(ctx, { delay: 0.045, duration: 0.11, type: "sine", freqStart: 640, freqEnd: 920, gainPeak: 0.09 });
        break;
      case "explosion":
        playNoiseBurst(ctx, { duration: 0.42, filterType: "lowpass", freqStart: 1200, freqEnd: 140, gainPeak: 0.28 });
        playTone(ctx, { duration: 0.34, type: "sine", freqStart: 135, freqEnd: 34, gainPeak: 0.28 });
        playTone(ctx, { duration: 0.18, type: "sawtooth", freqStart: 190, freqEnd: 52, gainPeak: 0.11 });
        break;
      case "splash":
        playNoiseBurst(ctx, { duration: 0.26, filterType: "bandpass", freqStart: 1600, freqEnd: 420, q: 1.5, gainPeak: 0.18 });
        playTone(ctx, { duration: 0.14, type: "sine", freqStart: 380, freqEnd: 150, gainPeak: 0.08 });
        break;
      case "hit":
        playNoiseBurst(ctx, { duration: 0.16, filterType: "bandpass", freqStart: 1400, freqEnd: 360, gainPeak: 0.18 });
        playTone(ctx, { duration: 0.15, type: "triangle", freqStart: 220, freqEnd: 65, gainPeak: 0.2 });
        playTone(ctx, { delay: 0.03, duration: 0.12, type: "sine", freqStart: 780, freqEnd: 520, gainPeak: 0.09 });
        break;
      case "miss":
        playNoiseBurst(ctx, { duration: 0.14, filterType: "bandpass", freqStart: 700, freqEnd: 260, q: 2.0, gainPeak: 0.08 });
        playTone(ctx, { duration: 0.1, type: "sine", freqStart: 310, freqEnd: 190, gainPeak: 0.05 });
        break;
      case "penalty":
        playTone(ctx, { duration: 0.12, type: "sawtooth", freqStart: 420, freqEnd: 320, gainPeak: 0.09 });
        playTone(ctx, { delay: 0.1, duration: 0.16, type: "sawtooth", freqStart: 310, freqEnd: 185, gainPeak: 0.09 });
        break;
      case "score":
        playTone(ctx, { duration: 0.09, type: "triangle", freqStart: 659.25, freqEnd: 783.99, gainPeak: 0.11 });
        playTone(ctx, { delay: 0.07, duration: 0.14, type: "sine", freqStart: 987.77, freqEnd: 1174.66, gainPeak: 0.1 });
        break;
      case "whoosh":
        playNoiseBurst(ctx, { duration: 0.16, filterType: "bandpass", freqStart: 520, freqEnd: 1850, q: 1.8, gainPeak: 0.1 });
        break;
      case "tank_move": {
        // Real heavy armored diesel engine lowpass growl + steel track link & earth crunch (zero synth beeps)
        const lpEngine = ctx.createBiquadFilter();
        lpEngine.type = "lowpass";
        lpEngine.frequency.setValueAtTime(115, now);
        lpEngine.Q.setValueAtTime(1.4, now);
        const engGain = ctx.createGain();
        engGain.gain.setValueAtTime(0.001, now);
        engGain.gain.linearRampToValueAtTime(0.16, now + 0.045);
        engGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        lpEngine.connect(engGain);
        engGain.connect(ctx.destination);
        for (const hz of [36, 40]) {
          const osc = ctx.createOscillator();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(hz + 6, now);
          osc.frequency.linearRampToValueAtTime(hz, now + 0.46);
          osc.connect(lpEngine);
          osc.start(now);
          osc.stop(now + 0.49);
        }
        // Gravel/soil track roll
        playNoiseBurst(ctx, { duration: 0.44, filterType: "lowpass", freqStart: 360, freqEnd: 150, gainPeak: 0.14 });
        // Mechanical steel track-link clatter transients
        for (let t = 0; t < 4; t++) {
          playNoiseBurst(ctx, {
            delay: 0.03 + t * 0.105,
            duration: 0.022,
            filterType: "bandpass",
            freqStart: 640 + (t % 2) * 180,
            freqEnd: 290,
            q: 3.2,
            gainPeak: 0.12
          });
        }
        break;
      }
      case "tick":
        playTone(ctx, { duration: 0.032, type: "sine", freqStart: 880, freqEnd: 640, gainPeak: 0.04 });
        break;
      case "tick_urgent":
        playTone(ctx, { duration: 0.042, type: "triangle", freqStart: 1180, freqEnd: 860, gainPeak: 0.065 });
        break;
      case "dice_roll": {
        const clicks = [0, 0.14, 0.3, 0.5, 0.74, 1.04, 1.48];
        clicks.forEach((offset, idx) => {
          const isFinal = idx === clicks.length - 1;
          playTone(ctx, {
            delay: offset,
            duration: 0.055,
            type: isFinal ? "triangle" : "sine",
            freqStart: isFinal ? 210 : 620 + (idx % 3) * 140,
            freqEnd: isFinal ? 95 : 290,
            gainPeak: isFinal ? 0.14 : 0.065
          });
        });
        break;
      }
      case "chat":
        playTone(ctx, { duration: 0.12, type: "sine", freqStart: 740, freqEnd: 1046.5, gainPeak: 0.06 });
        break;
      case "reaction":
        playTone(ctx, { duration: 0.08, type: "sine", freqStart: 620, freqEnd: 960, gainPeak: 0.08 });
        playTone(ctx, { delay: 0.055, duration: 0.12, type: "triangle", freqStart: 960, freqEnd: 1320, gainPeak: 0.075 });
        break;
      case "ready":
        playTone(ctx, { duration: 0.07, type: "sine", freqStart: 587.33, freqEnd: 783.99, gainPeak: 0.09 });
        playTone(ctx, { delay: 0.06, duration: 0.11, type: "triangle", freqStart: 880, freqEnd: 1046.5, gainPeak: 0.08 });
        break;
      case "start":
        playTone(ctx, { duration: 0.09, type: "triangle", freqStart: 523.25, gainPeak: 0.11 });
        playTone(ctx, { delay: 0.08, duration: 0.1, type: "triangle", freqStart: 659.25, gainPeak: 0.11 });
        playTone(ctx, { delay: 0.16, duration: 0.18, type: "triangle", freqStart: 1046.5, gainPeak: 0.13 });
        break;
      case "turn": {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
        break;
      }
      case "invite": {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.setValueAtTime(880, now + 0.09);
        osc.frequency.setValueAtTime(1174.66, now + 0.18);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.start(now);
        osc.stop(now + 0.44);
        break;
      }
      case "uno": {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "square";
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.setValueAtTime(990, now + 0.09);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      }
      case "win":
        playTone(ctx, { duration: 0.11, type: "triangle", freqStart: 523.25, gainPeak: 0.13 });
        playTone(ctx, { delay: 0.09, duration: 0.12, type: "triangle", freqStart: 659.25, gainPeak: 0.13 });
        playTone(ctx, { delay: 0.18, duration: 0.26, type: "triangle", freqStart: 783.99, freqEnd: 1046.5, gainPeak: 0.15 });
        break;
      case "loss":
        playTone(ctx, { duration: 0.14, type: "triangle", freqStart: 392, freqEnd: 349.23, gainPeak: 0.1 });
        playTone(ctx, { delay: 0.13, duration: 0.24, type: "sine", freqStart: 311.13, freqEnd: 220, gainPeak: 0.11 });
        break;
      case "draw":
        playTone(ctx, { duration: 0.14, type: "triangle", freqStart: 440, gainPeak: 0.09 });
        playTone(ctx, { delay: 0.11, duration: 0.2, type: "triangle", freqStart: 523.25, gainPeak: 0.09 });
        break;
      case "error":
        playTone(ctx, { duration: 0.13, type: "sawtooth", freqStart: 220, freqEnd: 150, gainPeak: 0.08 });
        break;
      case "night":
        playTone(ctx, { duration: 0.25, type: "sine", freqStart: 329.63, freqEnd: 220, gainPeak: 0.07 });
        break;
      case "dawn":
        playTone(ctx, { duration: 0.11, type: "triangle", freqStart: 523.25, gainPeak: 0.08 });
        playTone(ctx, { delay: 0.1, duration: 0.2, type: "triangle", freqStart: 783.99, gainPeak: 0.08 });
        break;
      case "howl": {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(230, now);
        osc.frequency.linearRampToValueAtTime(430, now + 0.16);
        osc.frequency.linearRampToValueAtTime(270, now + 0.34);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.38);
        break;
      }
      case "gavel":
        playTone(ctx, { duration: 0.11, type: "triangle", freqStart: 190, freqEnd: 115, gainPeak: 0.12 });
        break;
    }
  } catch {
    // Never let mobile WebAudio restrictions break gameplay or animation loops
  }
}

export function triggerHaptic(pattern: number | number[] = 15): void {
  if (!hapticsEnabledGlobal) return;
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}
