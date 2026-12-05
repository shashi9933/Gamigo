let audioCtx: AudioContext | null = null;
let soundEnabledGlobal = true;
let hapticsEnabledGlobal = true;
let listenersBound = false;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabledGlobal = enabled;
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
  | "error"
  | "night"
  | "dawn"
  | "howl"
  | "gavel";

export function playSound(effect: SoundEffect): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    switch (effect) {
      case "card":
        osc.type = "triangle";
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.075);
        break;
      case "chip":
        osc.type = "sine";
        osc.frequency.setValueAtTime(1450, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.06);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.075);
        break;
      case "tile":
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.05);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.065);
        break;
      case "wood_tap": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(255, now);
        osc.frequency.exponentialRampToValueAtTime(118, now + 0.038);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.044);
        osc.start(now);
        osc.stop(now + 0.048);

        const knockOsc = ctx.createOscillator();
        const knockGain = ctx.createGain();
        knockOsc.type = "sine";
        knockOsc.frequency.setValueAtTime(690, now);
        knockOsc.frequency.exponentialRampToValueAtTime(320, now + 0.022);
        knockGain.gain.setValueAtTime(0.055, now);
        knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
        knockOsc.connect(knockGain);
        knockGain.connect(ctx.destination);
        knockOsc.start(now);
        knockOsc.stop(now + 0.03);
        break;
      }
      case "tick":
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.025);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
        osc.start(now);
        osc.stop(now + 0.035);
        break;
      case "tick_urgent":
        osc.type = "triangle";
        osc.frequency.setValueAtTime(1180, now);
        osc.frequency.exponentialRampToValueAtTime(860, now + 0.035);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      case "dice_roll": {
        // Multi-tap wooden dice rattle followed by a soft table settle thud
        osc.disconnect();
        gain.disconnect();
        const clicks = [0, 0.14, 0.3, 0.5, 0.74, 1.04, 1.48];
        clicks.forEach((offset, idx) => {
          const clickOsc = ctx.createOscillator();
          const clickGain = ctx.createGain();
          const t = now + offset;
          const isFinal = idx === clicks.length - 1;
          clickOsc.type = isFinal ? "triangle" : "sine";
          clickOsc.frequency.setValueAtTime(
            isFinal ? 210 : 620 + (idx % 3) * 140,
            t
          );
          clickOsc.frequency.exponentialRampToValueAtTime(isFinal ? 95 : 290, t + 0.045);
          clickGain.gain.setValueAtTime(isFinal ? 0.14 : 0.065, t);
          clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
          clickOsc.connect(clickGain);
          clickGain.connect(ctx.destination);
          clickOsc.start(t);
          clickOsc.stop(t + 0.06);
        });
        break;
      }
      case "chat":
        osc.type = "sine";
        osc.frequency.setValueAtTime(740, now);
        osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.08);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      case "turn":
        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
        break;
      case "invite": {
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
      case "uno":
        osc.type = "square";
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.setValueAtTime(990, now + 0.09);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      case "win":
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.09);
        osc.frequency.setValueAtTime(783.99, now + 0.18);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.42);
        break;
      case "error":
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(150, now + 0.12);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      case "night":
        osc.type = "sine";
        osc.frequency.setValueAtTime(329.63, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.24);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.start(now);
        osc.stop(now + 0.27);
        break;
      case "dawn":
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(783.99, now + 0.1);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      case "howl":
        osc.type = "triangle";
        osc.frequency.setValueAtTime(230, now);
        osc.frequency.linearRampToValueAtTime(430, now + 0.16);
        osc.frequency.linearRampToValueAtTime(270, now + 0.34);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.38);
        break;
      case "gavel":
        osc.type = "triangle";
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(115, now + 0.09);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.13);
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
