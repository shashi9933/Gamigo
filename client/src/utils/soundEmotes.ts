import { getAudioContext } from "./sound";

export type SoundEmoteId =
  | "devil_laugh"
  | "funky_laugh"
  | "hii"
  | "hooyaa"
  | "booyaa"
  | "yeahh"
  | "clapping"
  | "drum"
  | "wow"
  | "oops"
  | "airhorn"
  | "gg";

export interface SoundEmoteSpec {
  id: SoundEmoteId;
  emoji: string;
  name: string;
  callout: string;
  quickBar?: boolean;
}

export const SOUND_EMOTES: readonly SoundEmoteSpec[] = [
  { id: "devil_laugh", emoji: "😈", name: "Devil Laugh", callout: "MUHAHAHA!", quickBar: true },
  { id: "funky_laugh", emoji: "😂", name: "Funky Laugh", callout: "AHAHAHA!", quickBar: true },
  { id: "hii", emoji: "👋", name: "Hiii!", callout: "HIII~!", quickBar: true },
  { id: "hooyaa", emoji: "🥋", name: "Hooyaaa!", callout: "HOOYAAA!" },
  { id: "booyaa", emoji: "🔥", name: "Booyaaa!", callout: "BOOYAH!", quickBar: true },
  { id: "yeahh", emoji: "😎", name: "Yeahhh!", callout: "YEAHHH!" },
  { id: "clapping", emoji: "👏", name: "Clapping", callout: "CLAP! CLAP!" },
  { id: "drum", emoji: "🥁", name: "Drum Roll", callout: "BA-DUM-TSS!" },
  { id: "wow", emoji: "🤩", name: "Woooow!", callout: "OOOOH!" },
  { id: "oops", emoji: "💀", name: "Fail Horn", callout: "WOMP WOMP" },
  { id: "airhorn", emoji: "📢", name: "Airhorn", callout: "BRRRAP!" },
  { id: "gg", emoji: "🏆", name: "Victory!", callout: "GG! WP!" }
];

function scheduleTone(
  ctx: AudioContext,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  peakGain = 0.14,
  filterHz?: number
) {
  const t0 = ctx.currentTime + startOffset;
  const t1 = t0 + duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, freqStart), t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t1);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.025, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0008, t1);

  if (filterHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterHz, t0);
    filter.Q.setValueAtTime(2.4, t0);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(ctx.destination);

  osc.start(t0);
  osc.stop(t1 + 0.015);
}

function scheduleNoise(
  ctx: AudioContext,
  startOffset: number,
  duration: number,
  bandHz: number,
  q: number,
  peakGain = 0.16
) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const t0 = ctx.currentTime + startOffset;
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(bandHz, t0);
  filter.Q.setValueAtTime(q, t0);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, t0);
  gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + duration + 0.01);
}

/**
 * Plays rich multi-layered Web Audio comedic/party sound emotes.
 */
export function playSoundEmote(id: string): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (id as SoundEmoteId) {
    case "devil_laugh": {
      // Sinister descending "MU-HA-HA-HAAA" bursts with deep growl
      const steps = [
        [0.0, 0.13, 210, 145],
        [0.15, 0.13, 185, 130],
        [0.30, 0.13, 165, 115],
        [0.45, 0.34, 150, 82]
      ] as const;
      for (const [off, dur, f0, f1] of steps) {
        scheduleTone(ctx, off, dur, "sawtooth", f0, f1, 0.13, 620);
        scheduleTone(ctx, off, dur, "triangle", f0 * 0.5, f1 * 0.5, 0.11);
      }
      break;
    }

    case "funky_laugh": {
      // Bouncy upbeat disco chuckle arpeggio
      const steps = [
        [0.0, 0.09, 360, 520],
        [0.10, 0.09, 440, 620],
        [0.20, 0.09, 390, 560],
        [0.30, 0.09, 490, 690],
        [0.41, 0.22, 540, 820]
      ] as const;
      for (const [off, dur, f0, f1] of steps) {
        scheduleTone(ctx, off, dur, "triangle", f0, f1, 0.14, 1100);
        scheduleTone(ctx, off, dur, "sine", f0 * 1.5, f1 * 1.5, 0.07);
      }
      break;
    }

    case "hii": {
      // Bright cheerful two-syllable greeting ("Hi-ii~!")
      scheduleTone(ctx, 0.0, 0.14, "sine", 587.33, 783.99, 0.16);
      scheduleTone(ctx, 0.13, 0.28, "sine", 783.99, 1046.5, 0.17);
      scheduleTone(ctx, 0.13, 0.28, "triangle", 1567.98, 2093.0, 0.05);
      break;
    }

    case "hooyaa": {
      // Energetic karate whoosh + impact punch ("Hoo-YAAA!")
      scheduleNoise(ctx, 0.0, 0.18, 900, 1.4, 0.14);
      scheduleTone(ctx, 0.02, 0.16, "sawtooth", 220, 480, 0.11, 950);
      scheduleTone(ctx, 0.18, 0.34, "sawtooth", 740, 440, 0.16, 1300);
      scheduleTone(ctx, 0.18, 0.22, "sine", 140, 55, 0.22);
      break;
    }

    case "booyaa": {
      // Big explosive "BOO-YAAAH!" brass chord blast
      scheduleTone(ctx, 0.0, 0.16, "sawtooth", 261.63, 293.66, 0.14, 1200);
      scheduleTone(ctx, 0.0, 0.16, "triangle", 130.81, 146.83, 0.15);
      scheduleTone(ctx, 0.18, 0.45, "sawtooth", 523.25, 587.33, 0.15, 1700);
      scheduleTone(ctx, 0.18, 0.45, "sawtooth", 659.25, 783.99, 0.12, 1800);
      scheduleTone(ctx, 0.18, 0.45, "sine", 1046.5, 1174.66, 0.08);
      break;
    }

    case "yeahh": {
      // Smooth groovy "Yeeeaaah!" rising slide into bright major chord
      scheduleTone(ctx, 0.0, 0.26, "sawtooth", 280, 587.33, 0.12, 1400);
      scheduleTone(ctx, 0.22, 0.38, "triangle", 587.33, 587.33, 0.14);
      scheduleTone(ctx, 0.22, 0.38, "sine", 739.99, 739.99, 0.11);
      scheduleTone(ctx, 0.22, 0.38, "sine", 880, 880, 0.1);
      break;
    }

    case "clapping": {
      // Rapid multi-hand clapping applause bursts
      const claps = [0.0, 0.08, 0.15, 0.22, 0.3, 0.37, 0.45, 0.53, 0.62];
      claps.forEach((off, idx) => {
        const decay = 1 - idx * 0.06;
        scheduleNoise(ctx, off, 0.09, 1750 + (idx % 3) * 320, 1.2, 0.18 * decay);
      });
      break;
    }

    case "drum": {
      // Classic comedy "Ba-Dum-Tss!" drum punchline
      scheduleTone(ctx, 0.0, 0.12, "sine", 150, 52, 0.24);
      scheduleTone(ctx, 0.15, 0.15, "sine", 210, 78, 0.22);
      scheduleNoise(ctx, 0.15, 0.09, 950, 1.5, 0.1);
      scheduleNoise(ctx, 0.32, 0.42, 6200, 0.85, 0.22);
      break;
    }

    case "wow": {
      // Rising wonder shimmer ("Oooooh!")
      scheduleTone(ctx, 0.0, 0.45, "sine", 329.63, 659.25, 0.13);
      scheduleTone(ctx, 0.04, 0.45, "triangle", 415.3, 830.61, 0.1);
      scheduleTone(ctx, 0.08, 0.45, "sine", 493.88, 987.77, 0.09);
      break;
    }

    case "oops": {
      // Classic comedic sad trombone ("Womp-Womp-Woooomp")
      scheduleTone(ctx, 0.0, 0.2, "sawtooth", 311.13, 293.66, 0.12, 750);
      scheduleTone(ctx, 0.24, 0.2, "sawtooth", 277.18, 261.63, 0.12, 700);
      scheduleTone(ctx, 0.48, 0.48, "sawtooth", 246.94, 174.61, 0.14, 620);
      break;
    }

    case "airhorn": {
      // Triple hype stadium airhorn ("BRR-BRR-BRRRAP!")
      const hits = [
        [0.0, 0.11],
        [0.14, 0.11],
        [0.28, 0.36]
      ] as const;
      for (const [off, dur] of hits) {
        scheduleTone(ctx, off, dur, "sawtooth", 466.16, 458, 0.11, 1800);
        scheduleTone(ctx, off, dur, "sawtooth", 587.33, 578, 0.11, 1800);
      }
      break;
    }

    case "gg": {
      // Heroic 4-note arcade victory cheer
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((hz, i) => {
        scheduleTone(ctx, i * 0.09, i === 3 ? 0.36 : 0.12, "triangle", hz, hz * 1.01, 0.14);
      });
      break;
    }
  }
}
