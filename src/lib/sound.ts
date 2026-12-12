// ==========================================================
// sound.ts: the alarm, the companion's crunch and the background sound.
// Nothing is downloaded: every sound is made in the browser (src/lib/audio).
// ==========================================================
import { ALARMS, type AlarmKind, type AlarmSound } from "./audio/alarms";
import { AMBIENTS, renderAmbient, type AmbientSound } from "./audio/ambient";
import { settings } from "./settings.svelte";

export { ALARMS, AMBIENTS, type AlarmSound, type AmbientSound };

/** One audio context for the whole app, made on the first click or key. */
let ctx: AudioContext | null = null;

/**
 * Browsers keep a page silent until the user interacts with it, so this
 * runs on every click and key press: the first one creates the context,
 * later ones wake it if the browser suspended it.
 */
export function unlockAudio(): void {
  if (ctx) {
    if (ctx.state === "suspended") void ctx.resume();
    return;
  }
  try {
    ctx = new AudioContext();
  } catch {
    // No Web Audio here: everything else still works, just quietly
  }
}

/** Volume sliders feel more natural when the level grows with the square. */
const loudness = (volume: number) => volume * volume;

/** Plays the chosen alarm sound once (or another one, to preview it). */
export function chime(kind: AlarmKind, sound?: AlarmSound): void {
  if (!ctx) return;
  const out = ctx.createGain();
  out.gain.value = loudness(settings.current.alarmVolume) * 2;
  out.connect(ctx.destination);
  ALARMS[sound ?? settings.current.alarmSound].play(
    ctx,
    out,
    ctx.currentTime + 0.02,
    kind,
  );
}

/** A short, grainy crunch: the companion chewing. Quieter than the alarm. */
export function crunch(): void {
  if (!ctx) return;
  const length = Math.floor(ctx.sampleRate * 0.09);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const grain = Math.random() < 0.3 ? 1 : 0.35; // crackles, not a hiss
    data[i] = (Math.random() * 2 - 1) * grain * (1 - i / length) ** 3;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1800 + Math.random() * 900; // each bite a bit different
  filter.Q.value = 0.9;
  const out = ctx.createGain();
  out.gain.value = loudness(settings.current.alarmVolume) * 0.8;
  source.connect(filter).connect(out).connect(ctx.destination);
  source.start(ctx.currentTime + 0.01);
}

/** Plays one background sound at a time, fading in and out. */
class Ambient {
  #playing: {
    kind: AmbientSound;
    source: AudioBufferSourceNode;
    gain: GainNode;
  } | null = null;
  #cache = new Map<AmbientSound, Promise<AudioBuffer>>();
  #request = 0; // only the latest request may start playing
  #previewTimer = 0;
  #wanted: AmbientSound | null = null; // what the timer asked for

  #buffer(kind: AmbientSound, rate: number): Promise<AudioBuffer> {
    let buffer = this.#cache.get(kind);
    if (!buffer) {
      buffer = renderAmbient(kind, rate);
      this.#cache.set(kind, buffer);
    }
    return buffer;
  }

  async #play(kind: AmbientSound | null): Promise<void> {
    const request = ++this.#request;
    if (this.#playing?.kind === kind) return;
    this.#fadeOut();
    if (!kind || !ctx) return;
    const audio = ctx; // still non-null after the await, for TypeScript
    const buffer = await this.#buffer(kind, audio.sampleRate);
    if (request !== this.#request) return; // something else was asked for meanwhile
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = audio.createGain();
    const now = audio.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(
      loudness(settings.current.ambientVolume),
      now + 2,
    );
    source.connect(gain).connect(audio.destination);
    source.start();
    this.#playing = { kind, source, gain };
  }

  #fadeOut(): void {
    if (!this.#playing || !ctx) return;
    const { source, gain } = this.#playing;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 1.2);
    source.stop(now + 1.3);
    this.#playing = null;
  }

  /** What should play now (null for silence). Called whenever it changes. */
  want(kind: AmbientSound | null): void {
    this.#wanted = kind;
    if (!this.#previewTimer) void this.#play(kind);
  }

  /** Plays a sound for a few seconds, then goes back to what's wanted. */
  preview(kind: AmbientSound): void {
    clearTimeout(this.#previewTimer);
    void this.#play(kind);
    this.#previewTimer = window.setTimeout(() => {
      this.#previewTimer = 0;
      void this.#play(this.#wanted);
    }, 5000);
  }

  setVolume(volume: number): void {
    if (!this.#playing || !ctx) return;
    this.#playing.gain.gain.setTargetAtTime(
      loudness(volume),
      ctx.currentTime,
      0.1,
    );
  }
}

export const ambient = new Ambient();
