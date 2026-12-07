// ==========================================================
// alarms.ts: the sounds that play when a session or break ends.
// Each one is about 1–2 seconds long; the timer repeats it while ringing.
// ==========================================================
import { bell, chain, filter, gainNode, tone } from "./synth";

export type AlarmKind = "focus-end" | "break-end";

type Play = (
  c: BaseAudioContext,
  out: AudioNode,
  t: number,
  kind: AlarmKind,
) => void;

export const ALARMS = {
  chime: {
    name: "Soft chime",
    // Rising notes when a session ends, falling notes when a break ends
    play: (c, out, t, kind) => {
      const notes = kind === "focus-end" ? [659, 784, 988] : [784, 659];
      notes.forEach((freq, i) =>
        tone(c, out, {
          freq,
          start: t + i * 0.18,
          attack: 0.02,
          decay: 0.9,
          peak: 0.18,
        }),
      );
    },
  },
  bell: {
    name: "Classic bell",
    play: (c, out, t, kind) => {
      const freq = kind === "focus-end" ? 880 : 660;
      bell(c, out, freq, t, 0.14, 2.2);
      bell(c, out, freq, t + 0.9, 0.1, 2);
    },
  },
  twin: {
    name: "Twin-bell alarm",
    // The hammer of an old alarm clock, rattling between two bells
    play: (c, out, t) => {
      for (let i = 0; i < 26; i++) {
        bell(c, out, i % 2 ? 2093 : 1760, t + i * 0.055, 0.1, 0.14);
      }
    },
  },
  siren: {
    name: "Siren",
    play: (c, out, t) => {
      const osc = c.createOscillator();
      const gain = gainNode(c, 0);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(600, t);
      for (const k of [0, 0.8]) {
        osc.frequency.linearRampToValueAtTime(1150, t + 0.4 + k);
        osc.frequency.linearRampToValueAtTime(600, t + 0.8 + k);
      }
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.05);
      gain.gain.setValueAtTime(0.12, t + 1.5);
      gain.gain.linearRampToValueAtTime(0, t + 1.65);
      chain(osc, filter(c, "lowpass", 2200), gain, out);
      osc.start(t);
      osc.stop(t + 1.7);
    },
  },
  digital: {
    name: "Digital beep",
    play: (c, out, t) => {
      [0, 0.15, 0.42, 0.57].forEach((at) =>
        tone(c, out, {
          type: "square",
          freq: 2000,
          start: t + at,
          attack: 0.004,
          decay: 0.08,
          peak: 0.12,
        }),
      );
    },
  },
  kitchen: {
    name: "Kitchen-timer ding",
    play: (c, out, t) => {
      tone(c, out, {
        type: "triangle",
        freq: 3000,
        start: t,
        attack: 0.001,
        decay: 0.03,
        peak: 0.08,
      }); // the click
      bell(c, out, 1568, t + 0.02, 0.13, 1.8);
    },
  },
} satisfies Record<string, { name: string; play: Play }>;

export type AlarmSound = keyof typeof ALARMS;
