import { getAudioContext } from "./sound";

export type SoundEmoteId =
  | "devil_laugh"
  | "funky_laugh"
  | "wicked_laugh"
  | "hehe_boy"
  | "clapping"
  | "cheer"
  | "hii"
  | "hooyaa"
  | "booyaa"
  | "yeahh"
  | "drum"
  | "gg";

export interface SoundEmoteSpec {
  id: SoundEmoteId;
  emoji: string;
  name: string;
  callout: string;
  audioUrl?: string;
  quickBar?: boolean;
}

const MAX_CLIP_SECONDS = 2.9;

export const SOUND_EMOTES: readonly SoundEmoteSpec[] = [
  {
    id: "devil_laugh",
    emoji: "😈",
    name: "Devil Laugh",
    callout: "MUHAHAHA!",
    audioUrl: "/assets/sounds/devil_laugh.mp3",
    quickBar: true
  },
  {
    id: "funky_laugh",
    emoji: "😂",
    name: "Funky Laugh",
    callout: "AHAHAHA!",
    audioUrl: "/assets/sounds/funky_laugh.mp3",
    quickBar: true
  },
  {
    id: "hehe_boy",
    emoji: "😏",
    name: "Hehe Boy",
    callout: "HEHE BOY!",
    audioUrl: "/assets/sounds/hehe_boy.mp3",
    quickBar: true
  },
  {
    id: "wicked_laugh",
    emoji: "🧙",
    name: "Wicked Laugh",
    callout: "KEKEKE!",
    audioUrl: "/assets/sounds/wicked_laugh.mp3"
  },
  {
    id: "clapping",
    emoji: "👏",
    name: "Clapping",
    callout: "CLAP! CLAP!",
    audioUrl: "/assets/sounds/clapping.mp3",
    quickBar: true
  },
  {
    id: "cheer",
    emoji: "🎉",
    name: "Crowd Cheer",
    callout: "WOOOHOOO!",
    audioUrl: "/assets/sounds/cheer.mp3"
  },
  { id: "hii", emoji: "👋", name: "Hiii!", callout: "HIII~!" },
  { id: "hooyaa", emoji: "🥋", name: "Hooyaaa!", callout: "HOOYAAA!" },
  { id: "booyaa", emoji: "🔥", name: "Booyaaa!", callout: "BOOYAH!" },
  { id: "yeahh", emoji: "😎", name: "Yeahhh!", callout: "YEAHHH!" },
  { id: "drum", emoji: "🥁", name: "Drum Roll", callout: "BA-DUM-TSS!" },
  { id: "gg", emoji: "🏆", name: "Victory!", callout: "GG! WP!" }
];

const decodedBufferCache = new Map<string, Promise<AudioBuffer | null>>();
const fetchedAudioCache = new Set<string>();
let allEmotesPreloaded = false;

/**
 * Pre-fetches and decodes all MP3 emote clips into memory before a match starts
 * so playing reactions/sounds has zero audio startup lag.
 */
export async function preloadSoundEmotes(): Promise<void> {
  if (typeof window === "undefined") return;
  const urls = SOUND_EMOTES.map((e) => e.audioUrl).filter((u): u is string => Boolean(u));
  if (urls.length === 0) return;

  const ctx = getAudioContext();
  if (ctx && !allEmotesPreloaded) {
    allEmotesPreloaded = true;
    await Promise.allSettled(urls.map((u) => loadDecodedAudio(ctx, u)));
    return;
  }

  // Even before first user gesture, warm HTTP/SW cache for every MP3
  await Promise.allSettled(
    urls
      .filter((u) => !fetchedAudioCache.has(u))
      .map((u) => {
        fetchedAudioCache.add(u);
        return fetch(u).catch(() => {});
      })
  );
}

async function loadDecodedAudio(
  ctx: AudioContext,
  url: string
): Promise<AudioBuffer | null> {
  const cached = decodedBufferCache.get(url);
  if (cached) return cached;

  const promise = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      decodedBufferCache.delete(url);
      return null;
    }
  })();

  decodedBufferCache.set(url, promise);
  return promise;
}

function playAudioElementFallback(url: string) {
  if (typeof Audio === "undefined") return;
  const audio = new Audio(url);
  audio.volume = 0.78;
  void audio.play().catch(() => {
    // Ignore autoplay restriction errors
  });
  window.setTimeout(() => {
    audio.pause();
    audio.currentTime = 0;
  }, MAX_CLIP_SECONDS * 1000);
}

async function playClipWithFade(ctx: AudioContext, url: string): Promise<void> {
  const buf = await loadDecodedAudio(ctx, url);
  if (!buf) {
    playAudioElementFallback(url);
    return;
  }

  const playDur = Math.min(buf.duration, MAX_CLIP_SECONDS);
  const fadeStart = Math.max(0, playDur - 0.24);
  const t0 = ctx.currentTime;

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.82, t0);
  if (playDur > 0.3) {
    gain.gain.setValueAtTime(0.82, t0 + fadeStart);
    gain.gain.linearRampToValueAtTime(0.001, t0 + playDur);
  }

  src.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0, 0, playDur);
}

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
 * Plays real MP3 clips (strictly <= 2.9s with smooth fade-out) for uploaded
 * emotes and crisp Web Audio effects for quick vocal/arcade emotes.
 */
export function playSoundEmote(id: string): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const spec = SOUND_EMOTES.find((e) => e.id === id);
  if (spec?.audioUrl) {
    void playClipWithFade(ctx, spec.audioUrl);
    return;
  }

  switch (id as SoundEmoteId) {
    case "hii": {
      scheduleTone(ctx, 0.0, 0.14, "sine", 587.33, 783.99, 0.16);
      scheduleTone(ctx, 0.13, 0.28, "sine", 783.99, 1046.5, 0.17);
      scheduleTone(ctx, 0.13, 0.28, "triangle", 1567.98, 2093.0, 0.05);
      break;
    }
    case "hooyaa": {
      scheduleNoise(ctx, 0.0, 0.18, 900, 1.4, 0.14);
      scheduleTone(ctx, 0.02, 0.16, "sawtooth", 220, 480, 0.11, 950);
      scheduleTone(ctx, 0.18, 0.34, "sawtooth", 740, 440, 0.16, 1300);
      scheduleTone(ctx, 0.18, 0.22, "sine", 140, 55, 0.22);
      break;
    }
    case "booyaa": {
      scheduleTone(ctx, 0.0, 0.16, "sawtooth", 261.63, 293.66, 0.14, 1200);
      scheduleTone(ctx, 0.0, 0.16, "triangle", 130.81, 146.83, 0.15);
      scheduleTone(ctx, 0.18, 0.45, "sawtooth", 523.25, 587.33, 0.15, 1700);
      scheduleTone(ctx, 0.18, 0.45, "sawtooth", 659.25, 783.99, 0.12, 1800);
      scheduleTone(ctx, 0.18, 0.45, "sine", 1046.5, 1174.66, 0.08);
      break;
    }
    case "yeahh": {
      scheduleTone(ctx, 0.0, 0.26, "sawtooth", 280, 587.33, 0.12, 1400);
      scheduleTone(ctx, 0.22, 0.38, "triangle", 587.33, 587.33, 0.14);
      scheduleTone(ctx, 0.22, 0.38, "sine", 739.99, 739.99, 0.11);
      scheduleTone(ctx, 0.22, 0.38, "sine", 880, 880, 0.1);
      break;
    }
    case "drum": {
      scheduleTone(ctx, 0.0, 0.12, "sine", 150, 52, 0.24);
      scheduleTone(ctx, 0.15, 0.15, "sine", 210, 78, 0.22);
      scheduleNoise(ctx, 0.15, 0.09, 950, 1.5, 0.1);
      scheduleNoise(ctx, 0.32, 0.42, 6200, 0.85, 0.22);
      break;
    }
    case "gg": {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((hz, i) => {
        scheduleTone(ctx, i * 0.09, i === 3 ? 0.36 : 0.12, "triangle", hz, hz * 1.01, 0.14);
      });
      break;
    }
  }
}
