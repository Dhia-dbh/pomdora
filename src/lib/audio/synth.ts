// ==========================================================
// synth.ts: small building blocks for making sounds from scratch.
// They work on a live AudioContext and on an OfflineAudioContext.
// ==========================================================

type Ctx = BaseAudioContext;

/** One note: an oscillator with a quick attack and a fading tail. */
export function tone(
  c: Ctx,
  out: AudioNode,
  o: {
    freq: number;
    start: number;
    decay: number; // seconds to fade out
    peak: number; // loudness, 0 to 1
    attack?: number;
    type?: OscillatorType;
    endFreq?: number; // slide to this pitch while fading
  },
): void {
  const { start, decay, peak, attack = 0.01, type = "sine" } = o;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(o.freq, start);
  if (o.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(
      o.endFreq,
      start + attack + decay,
    );
  }
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + attack + decay + 0.05);
}

/** A struck bell: a few out-of-tune partials that fade at different speeds. */
export function bell(
  c: Ctx,
  out: AudioNode,
  freq: number,
  start: number,
  peak: number,
  length: number,
): void {
  const partials = [
    [1, 1],
    [2, 0.6],
    [2.76, 0.4],
    [5.4, 0.25],
    [8.93, 0.12],
  ];
  partials.forEach(([ratio, amp], i) =>
    tone(c, out, {
      freq: freq * ratio,
      start,
      attack: 0.003,
      decay: length / (1 + i * 0.7),
      peak: peak * amp,
    }),
  );
}

export type NoiseColor = "white" | "pink" | "brown";

/** Fills an array with noise. Pink and brown are softer, deeper hisses. */
export function fillNoise(data: Float32Array, color: NoiseColor): void {
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0; // pink filter state
  let last = 0; // brown state
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    if (color === "white") {
      data[i] = white * 0.5;
    } else if (color === "pink") {
      // Paul Kellet's pink noise filter
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    } else {
      last = (last + 0.02 * white) / 1.02; // a random walk that drifts back
      data[i] = last * 3.5;
    }
  }
}

/**
 * Turns the first `length` samples into a seamless loop by fading the
 * extra samples after them into the start.
 */
export function crossfadeLoop(
  data: Float32Array,
  length: number,
): Float32Array<ArrayBuffer> {
  const fade = data.length - length;
  const loop = data.slice(0, length);
  for (let i = 0; i < fade; i++) {
    const x = i / fade; // 0 -> 1
    // Equal-power fade: the level stays even through the seam
    loop[i] =
      data[i] * Math.sin((x * Math.PI) / 2) +
      data[length + i] * Math.cos((x * Math.PI) / 2);
  }
  return loop;
}

/** Stereo noise, `seconds` long, that loops with no click at the seam. */
export function noiseBuffer(
  c: Ctx,
  color: NoiseColor,
  seconds: number,
): AudioBuffer {
  const rate = c.sampleRate;
  const length = Math.round(seconds * rate);
  const buffer = c.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(
      length + Math.round(Math.min(0.5, seconds / 4) * rate),
    );
    fillNoise(raw, color);
    buffer.copyToChannel(crossfadeLoop(raw, length), ch);
  }
  return buffer;
}

/**
 * Plays a buffer, looping, from `start` until `stop`. It starts `offset`
 * seconds into the buffer (random by default, so copies don't sound alike).
 */
export function play(
  c: Ctx,
  buffer: AudioBuffer,
  out: AudioNode,
  start = 0,
  stop?: number,
  offset = Math.random() * buffer.duration,
): AudioBufferSourceNode {
  const source = c.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(out);
  source.start(start, offset);
  if (stop !== undefined) source.stop(stop);
  return source;
}

/** A short hiss with a sharp attack, through a filter: drops, hats, clicks. */
export function burst(
  c: Ctx,
  out: AudioNode,
  hiss: AudioBuffer,
  o: {
    start: number;
    decay: number;
    peak: number;
    type: BiquadFilterType;
    freq: number;
    q?: number;
    offset?: number; // where in the hiss to start
  },
): void {
  const gain = gainNode(c, 0);
  gain.gain.setValueAtTime(0, o.start);
  gain.gain.linearRampToValueAtTime(o.peak, o.start + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, o.start + 0.002 + o.decay);
  const f = filter(c, o.type, o.freq, o.q);
  f.connect(gain).connect(out);
  play(c, hiss, f, o.start, o.start + o.decay + 0.05, o.offset ?? 0);
}

/** A filter, e.g. filter(c, "lowpass", 800). */
export function filter(
  c: Ctx,
  type: BiquadFilterType,
  freq: number,
  q = 0.7,
): BiquadFilterNode {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

/** A volume knob. */
export function gainNode(c: Ctx, gain: number): GainNode {
  const g = c.createGain();
  g.gain.value = gain;
  return g;
}

/** Places a sound left (-1) or right (1). */
export function panner(c: Ctx, pan: number): StereoPannerNode {
  const p = c.createStereoPanner();
  p.pan.value = pan;
  return p;
}

/** Connects nodes one after another and returns the first one. */
export function chain(first: AudioNode, ...rest: AudioNode[]): AudioNode {
  rest.reduce<AudioNode>((from, to) => from.connect(to), first);
  return first;
}

/** A MIDI note number as a frequency: 69 -> 440 Hz. */
export const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export const random = (min: number, max: number) =>
  min + Math.random() * (max - min);
