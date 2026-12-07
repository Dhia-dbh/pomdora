// ==========================================================
// sound.ts: plays the alarm and the background sound.
// Every sound is made in the browser (see src/lib/audio): no files.
// ==========================================================
import { ALARMS, type AlarmKind, type AlarmSound } from "./audio/alarms";
import { AMBIENTS, renderAmbient, type AmbientSound } from "./audio/ambient";
import { settings } from "./settings.svelte";

export { ALARMS, AMBIENTS, type AlarmSound, type AmbientSound };

let audio: AudioContext | null = null;

/** Must be called from a click, because browsers block sound before that. */
export function unlockAudio(): void {
  try {
    if (!audio) audio = new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {
    audio = null; // no audio support: the app still works silently
  }
}

/** Volume sliders feel more natural when the level grows with the square. */
const loudness = (volume: number) => volume * volume;

/** Plays the chosen alarm sound once (or another one, to preview it). */
export function chime(kind: AlarmKind, sound?: AlarmSound): void {
  if (!audio) return;
  const out = audio.createGain();
  out.gain.value = loudness(settings.current.alarmVolume) * 2;
  out.connect(audio.destination);
  ALARMS[sound ?? settings.current.alarmSound].play(
    audio,
    out,
    audio.currentTime + 0.02,
    kind,
  );
}

/** A short, grainy crunch: the companion chewing. Quieter than the alarm. */
export function crunch(): void {
  if (!audio) return;
  const length = Math.floor(audio.sampleRate * 0.09);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const grain = Math.random() < 0.3 ? 1 : 0.35; // crackles, not a hiss
    data[i] = (Math.random() * 2 - 1) * grain * (1 - i / length) ** 3;
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1800 + Math.random() * 900; // each bite a bit different
  filter.Q.value = 0.9;
  const out = audio.createGain();
  out.gain.value = loudness(settings.current.alarmVolume) * 0.8;
  source.connect(filter).connect(out).connect(audio.destination);
  source.start(audio.currentTime + 0.01);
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
    if (!kind || !audio) return;
    const ctx = audio;
    const buffer = await this.#buffer(kind, ctx.sampleRate);
    if (request !== this.#request) return; // something else was asked for meanwhile
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(
      loudness(settings.current.ambientVolume),
      now + 2,
    );
    source.connect(gain).connect(ctx.destination);
    source.start();
    this.#playing = { kind, source, gain };
  }

  #fadeOut(): void {
    if (!this.#playing || !audio) return;
    const { source, gain } = this.#playing;
    const now = audio.currentTime;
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
    if (!this.#playing || !audio) return;
    this.#playing.gain.gain.setTargetAtTime(
      loudness(volume),
      audio.currentTime,
      0.1,
    );
  }
}

export const ambient = new Ambient();
