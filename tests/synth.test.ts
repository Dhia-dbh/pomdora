// ==========================================================
// The sound building blocks that don't need a speaker.
// ==========================================================
import { describe, expect, test } from "vitest";
import { crossfadeLoop, fillNoise, hz } from "$lib/audio/synth";

describe("synth", () => {
  test("noise stays within the speaker's range", () => {
    for (const color of ["white", "pink", "brown"] as const) {
      const data = new Float32Array(48_000);
      fillNoise(data, color);
      expect(Math.max(...data.map(Math.abs))).toBeLessThan(1);
      expect(data.some((x) => x !== 0)).toBe(true);
    }
  });

  test("a crossfaded loop flows from its end into its start", () => {
    // A rising ramp: the end of the loop must lead smoothly into the start
    const data = Float32Array.from({ length: 1200 }, (_, i) => i / 1200);
    const loop = crossfadeLoop(data, 1000);
    expect(loop).toHaveLength(1000);
    expect(loop[0]).toBeCloseTo(data[1000], 5); // starts where the end left off
    expect(loop[999]).toBeCloseTo(data[999], 5);
  });

  test("hz turns note numbers into pitches", () => {
    expect(hz(69)).toBe(440);
    expect(hz(81)).toBe(880);
  });
});
