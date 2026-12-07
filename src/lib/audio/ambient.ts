// ==========================================================
// ambient.ts: background sounds for focusing, made from scratch.
// Each one is rendered once (OfflineAudioContext) into a buffer that
// loops seamlessly, then played on repeat.
// ==========================================================
import {
  bell,
  burst,
  chain,
  filter,
  gainNode,
  hz,
  noiseBuffer,
  panner,
  play,
  random,
  tone,
  type NoiseColor,
} from "./synth";

/**
 * Extra seconds rendered before the loop is cut out, so that sounds from
 * the end of the loop (long fades, the echo) also sound at its start.
 */
const WARM_UP = 6;

/** Schedules sounds over one loop. */
interface Loop {
  seconds: number;
  /** Plays something at time t, and again one loop later if that's rendered. */
  at(t: number, sound: (t: number) => void): void;
  /** A steady noise for the whole render. */
  bed(color: NoiseColor, out: AudioNode): void;
}

type Build = (c: BaseAudioContext, out: AudioNode, loop: Loop) => void;

/** A steady noise colour, gently shaped. */
const plainNoise =
  (color: NoiseColor): Build =>
  (c, out, loop) =>
    loop.bed(color, chain(filter(c, "lowpass", 9000), out));

/**
 * A few fixed places across the stereo field. Sounds pick one at random
 * (one panner per sound would keep hundreds of nodes busy).
 */
function spots(
  c: BaseAudioContext,
  out: AudioNode,
  width = 0.9,
): () => AudioNode {
  const list = [-1, -0.6, -0.25, 0.25, 0.6, 1].map((x) => {
    const p = panner(c, x * width);
    p.connect(out);
    return p;
  });
  return () => list[Math.floor(Math.random() * list.length)];
}

/** A level that wanders up and down smoothly, repeating every loop. */
function wander(
  param: AudioParam,
  loop: Loop,
  { step, min, max }: { step: number; min: number; max: number },
): void {
  for (let t = 0; t < loop.seconds; t += step) {
    const value = min + (max - min) * Math.random() ** 2;
    loop.at(t, (s) => param.setTargetAtTime(value, s, step / 2));
  }
}

const rain: Build = (c, out, loop) => {
  loop.bed(
    "pink",
    chain(
      filter(c, "highpass", 400),
      filter(c, "lowpass", 8000),
      gainNode(c, 0.5),
      out,
    ),
  );
  loop.bed("brown", chain(filter(c, "lowpass", 900), gainNode(c, 0.35), out));
  // Drops: hundreds of tiny "plinks", written straight into a buffer that
  // wraps around, so they loop seamlessly (and render fast)
  const rate = c.sampleRate;
  const drops = c.createBuffer(2, Math.round(loop.seconds * rate), rate);
  const [left, right] = [drops.getChannelData(0), drops.getChannelData(1)];
  for (let i = 0; i < loop.seconds * 40; i++) {
    const at = Math.floor(random(0, left.length));
    const freq = random(1500, 6000);
    const fade = random(0.004, 0.015) * rate; // samples until it's quieter
    const peak = random(0.03, 0.2);
    const pan = random(0, 1);
    for (let k = 0; k < fade * 5; k++) {
      const x =
        peak * Math.exp(-k / fade) * Math.sin((2 * Math.PI * freq * k) / rate);
      const j = (at + k) % left.length;
      left[j] += x * (1 - pan);
      right[j] += x * pan;
    }
  }
  play(c, drops, out, 0, undefined, 0);
};

const forest: Build = (c, out, loop) => {
  // Wind in the trees, rising and falling
  const wind = gainNode(c, 0.25);
  loop.bed("brown", chain(filter(c, "lowpass", 500), wind, out));
  wander(wind.gain, loop, { step: 1.5, min: 0.1, max: 0.45 });
  const leaves = gainNode(c, 0.03);
  loop.bed("pink", chain(filter(c, "bandpass", 2500, 0.8), leaves, out));
  wander(leaves.gain, loop, { step: 1, min: 0.005, max: 0.06 });
  // Birds: little groups of rising chirps
  const spot = spots(c, out, 0.8);
  for (let g = 0; g < loop.seconds / 2; g++) {
    const where = spot();
    const base = random(2400, 4200);
    const chirps = Math.round(random(2, 5));
    const gap = random(0.12, 0.2);
    const rise = random(1.15, 1.5);
    loop.at(random(0, loop.seconds), (t) => {
      for (let i = 0; i < chirps; i++) {
        tone(c, where, {
          freq: base,
          endFreq: base * rise,
          start: t + i * gap,
          attack: 0.01,
          decay: 0.1,
          peak: 0.04,
        });
      }
    });
  }
};

const street: Build = (c, out, loop) => {
  loop.bed("brown", chain(filter(c, "lowpass", 160), gainNode(c, 0.6), out)); // distant traffic
  loop.bed("pink", chain(filter(c, "bandpass", 120, 2), gainNode(c, 0.1), out)); // the city's hum
  // Cars passing from one side to the other
  const engine = noiseBuffer(c, "pink", 2);
  for (const t of [random(0, 3), random(6, 9)]) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    const offset = random(0, 2);
    loop.at(t, (s) => {
      const f = filter(c, "lowpass", 250);
      const g = gainNode(c, 0);
      const p = panner(c, -0.9 * dir);
      chain(f, g, p, out);
      f.frequency.setValueAtTime(250, s);
      f.frequency.linearRampToValueAtTime(1400, s + 3);
      f.frequency.linearRampToValueAtTime(250, s + 6);
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.35, s + 3);
      g.gain.linearRampToValueAtTime(0, s + 6);
      p.pan.setValueAtTime(-0.9 * dir, s);
      p.pan.linearRampToValueAtTime(0.9 * dir, s + 6);
      play(c, engine, f, s, s + 6, offset);
    });
  }
  // Crickets, chirping in threes
  const spot = spots(c, out, 1);
  for (let i = 0; i < loop.seconds * 1.2; i++) {
    const where = spot();
    loop.at(random(0, loop.seconds), (t) => {
      for (let k = 0; k < 3; k++) {
        tone(c, where, {
          freq: 4500,
          start: t + k * 0.05,
          attack: 0.005,
          decay: 0.025,
          peak: 0.012,
        });
      }
    });
  }
};

const cafe: Build = (c, out, loop) => {
  loop.bed("brown", chain(filter(c, "lowpass", 300), gainNode(c, 0.35), out)); // the room
  // Voices: murmurs at speech pitch that come and go
  const murmur = noiseBuffer(c, "pink", 3);
  for (let v = 0; v < 7; v++) {
    const voice = gainNode(c, 0);
    const pitch = filter(c, "bandpass", random(350, 1100), 1.2);
    chain(pitch, voice, panner(c, random(-0.8, 0.8)), out);
    play(c, murmur, pitch, 0);
    wander(voice.gain, loop, { step: 0.25, min: 0, max: 0.5 });
  }
  // Cups and spoons
  const spot = spots(c, out);
  for (let i = 0; i < loop.seconds / 2.5; i++) {
    const where = spot();
    const freq = random(2800, 4200);
    loop.at(random(0, loop.seconds), (t) => bell(c, where, freq, t, 0.02, 0.4));
  }
};

/** An echo made from fading noise: the sound of a big, soft space. */
function hall(c: BaseAudioContext, seconds: number): ConvolverNode {
  const rate = c.sampleRate;
  const ir = c.createBuffer(2, Math.round(seconds * rate), rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    }
  }
  const conv = c.createConvolver();
  conv.buffer = ir;
  return conv;
}

const heavenly: Build = (c, out, loop) => {
  const bus = gainNode(c, 1);
  bus.connect(gainNode(c, 0.45)).connect(out); // dry
  chain(bus, hall(c, 3.5), gainNode(c, 0.55), out); // wet
  const chords = [
    [60, 64, 67, 71, 74], // Cmaj9
    [57, 60, 64, 67, 72], // Am9
    [53, 57, 60, 64, 69], // Fmaj7
    [55, 59, 62, 67, 71], // G
  ];
  const length = loop.seconds / chords.length;
  chords.forEach((notes, k) => {
    // Sparkles high above the chord, picked now so every loop sounds the same
    const sparkles = Array.from({ length: length * 2 }, (_, i) => ({
      note: notes[Math.floor(Math.random() * notes.length)] + 24,
      at: i * 0.5 + random(0, 0.3),
    }));
    loop.at(k * length, (t) => {
      for (const note of notes) {
        for (const cents of [-6, 6]) {
          // A soft, slow choir "aah": two detuned voices per note
          const osc = c.createOscillator();
          osc.type = "triangle";
          osc.frequency.value = hz(note);
          osc.detune.value = cents;
          const g = gainNode(c, 0);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.03, t + 1.5);
          g.gain.setValueAtTime(0.03, t + length);
          g.gain.linearRampToValueAtTime(0, t + length + 2);
          chain(osc, filter(c, "lowpass", 1500), g, bus);
          osc.start(t);
          osc.stop(t + length + 2.1);
        }
      }
      for (const { note, at } of sparkles) {
        tone(c, bus, {
          freq: hz(note),
          start: t + at,
          attack: 0.3,
          decay: 2.2,
          peak: 0.012,
        });
      }
    });
  });
};

const lofi: Build = (c, out, loop) => {
  const beat = loop.seconds / 16; // 4 bars of 4 beats
  const bus = gainNode(c, 1);
  chain(bus, filter(c, "lowpass", 2600), out); // the warm, muffled lofi sound
  const hiss = noiseBuffer(c, "white", 0.25);
  const chords = [
    [62, 65, 69, 72], // Dm7
    [67, 71, 74, 77], // G7
    [60, 64, 67, 71], // Cmaj7
    [57, 60, 64, 67], // Am7
  ];
  chords.forEach((notes, bar) => {
    const t0 = bar * 4 * beat;
    for (const [at, peak] of [
      [0, 0.035],
      [2.5, 0.022],
    ]) {
      loop.at(t0 + at * beat, (t) =>
        notes.forEach((note, i) => {
          // Electric piano: a soft tone plus a little bell-like tine
          tone(c, bus, {
            freq: hz(note),
            start: t + i * 0.015,
            decay: 2.6,
            peak,
          });
          tone(c, bus, {
            freq: hz(note) * 2,
            start: t + i * 0.015,
            decay: 0.6,
            peak: peak / 4,
          });
        }),
      );
      loop.at(t0 + at * beat, (t) =>
        tone(c, bus, {
          freq: hz(notes[0] - 12),
          start: t,
          decay: 0.7,
          peak: 0.12,
        }),
      ); // bass
    }
  });
  for (let b = 0; b < 16; b++) {
    const t0 = b * beat;
    // Kick on beat 1 and, softer, on the "and" of beat 3
    if (b % 4 === 0) {
      loop.at(t0, (t) =>
        tone(c, bus, {
          freq: 110,
          endFreq: 45,
          start: t,
          attack: 0.005,
          decay: 0.35,
          peak: 0.3,
        }),
      );
    }
    if (b % 4 === 2) {
      loop.at(t0 + 0.5 * beat, (t) =>
        tone(c, bus, {
          freq: 110,
          endFreq: 45,
          start: t,
          attack: 0.005,
          decay: 0.3,
          peak: 0.2,
        }),
      );
    }
    if (b % 2 === 1) {
      loop.at(t0, (t) => {
        burst(c, bus, hiss, {
          start: t,
          decay: 0.18,
          peak: 0.15,
          type: "bandpass",
          freq: 1800,
          q: 0.8,
        }); // snare
        tone(c, bus, {
          type: "triangle",
          freq: 190,
          start: t,
          decay: 0.08,
          peak: 0.08,
        });
      });
    }
    // Hats on every 8th note, the off-beat a little late (swing)
    for (const at of [0, 0.58]) {
      loop.at(t0 + at * beat, (t) =>
        burst(c, out, hiss, {
          start: t,
          decay: 0.04,
          peak: at ? 0.035 : 0.05,
          type: "highpass",
          freq: 7000,
        }),
      );
    }
  }
  // Vinyl: hiss and crackle
  loop.bed("pink", chain(filter(c, "lowpass", 5000), gainNode(c, 0.02), out));
  for (let i = 0; i < loop.seconds * 6; i++) {
    const click = {
      decay: 0.004,
      peak: random(0.01, 0.04),
      type: "highpass" as const,
      freq: 2000,
      offset: random(0, 0.2),
    };
    loop.at(random(0, loop.seconds), (start) =>
      burst(c, out, hiss, { ...click, start }),
    );
  }
};

export const AMBIENTS = {
  white: { name: "White noise", seconds: 8, build: plainNoise("white") },
  pink: { name: "Pink noise", seconds: 8, build: plainNoise("pink") },
  brown: { name: "Brown noise", seconds: 8, build: plainNoise("brown") },
  rain: { name: "Rain", seconds: 12, build: rain },
  forest: { name: "Forest", seconds: 16, build: forest },
  street: { name: "Night street", seconds: 12, build: street },
  cafe: { name: "Café", seconds: 12, build: cafe },
  heavenly: { name: "Heavenly", seconds: 16, build: heavenly },
  lofi: { name: "Lofi", seconds: 12.8, build: lofi }, // 4 bars at 75 bpm
} satisfies Record<string, { name: string; seconds: number; build: Build }>;

export type AmbientSound = keyof typeof AMBIENTS;

/** All ambient sounds play at about the same loudness. */
const TARGET_RMS = 0.1;

/** Renders one ambient sound into a seamless loop. */
export async function renderAmbient(
  kind: AmbientSound,
  rate: number,
): Promise<AudioBuffer> {
  const { seconds, build } = AMBIENTS[kind];
  const total = seconds + WARM_UP;
  const c = new OfflineAudioContext(2, Math.round(total * rate), rate);
  const loop: Loop = {
    seconds,
    at(t, sound) {
      sound(t);
      if (t + seconds < total) sound(t + seconds);
    },
    bed(color, out) {
      play(c, noiseBuffer(c, color, seconds), out, 0); // loops every `seconds`
    },
  };
  build(c, c.destination, loop);
  const rendered = await c.startRendering();

  // Cut out one loop after the warm-up and even out the loudness
  const from = Math.round(WARM_UP * rate);
  const length = Math.round(seconds * rate);
  const channels = [0, 1].map((ch) =>
    rendered.getChannelData(ch).slice(from, from + length),
  );
  let sum = 0;
  let peak = 0;
  for (const data of channels) {
    for (const x of data) {
      sum += x * x;
      peak = Math.max(peak, Math.abs(x));
    }
  }
  const rms = Math.sqrt(sum / (2 * length)) || 1;
  const scale = Math.min(TARGET_RMS / rms, 0.95 / (peak || 1));
  const out = new AudioBuffer({
    numberOfChannels: 2,
    length,
    sampleRate: rate,
  });
  channels.forEach((data, ch) =>
    out.copyToChannel(
      data.map((x) => x * scale),
      ch,
    ),
  );
  return out;
}
