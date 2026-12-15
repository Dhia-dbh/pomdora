// ==========================================================
// The free timer: earned breaks, and the clock that counts up.
// ==========================================================
import { describe, expect, test } from "vitest";
import { offerBreaks, NEW_ROUND } from "$lib/breaks";
import { formatElapsed } from "$lib/format";

describe("earned breaks", () => {
  test("a fifth of the focus, at least 5 minutes", () => {
    const first = (worked: number) => offerBreaks(NEW_ROUND, worked, 0).short;
    expect(first(60)).toBe(12);
    expect(first(42)).toBe(8);
    expect(first(10)).toBe(5);
    expect(first(0)).toBe(5);
  });
});

describe("the count-up clock", () => {
  test("minutes and seconds, then hours", () => {
    expect(formatElapsed(0)).toBe("00:00");
    expect(formatElapsed(59_900)).toBe("00:59");
    expect(formatElapsed(25 * 60_000)).toBe("25:00");
    expect(formatElapsed(3_723_000)).toBe("1:02:03");
  });
});

describe("rounds and long breaks", () => {
  test("the share grows 2.5 points an hour, up to 30 %", async () => {
    const { breakShare } = await import("$lib/breaks");
    expect([0, 60, 120, 240, 600].map((m) => breakShare(m))).toEqual([
      0.2, 0.225, 0.25, 0.3, 0.3,
    ]);
  });

  test("the long break keeps the round at its target", async () => {
    const { longBreakRoom, offerBreaks, NEW_ROUND } =
      await import("$lib/breaks");
    // Classic's short breaks at 70 %: room for 27.9 min
    expect(longBreakRoom(100, 15, 0.7)).toBeCloseTo(27.86, 1);
    const round = {
      sessions: 3,
      focusMin: 75,
      breakMin: 15,
      dayFocusAtStart: 0,
    };
    expect(offerBreaks(round, 25, 75)).toEqual({ short: 6, long: 28 });
    // After 2 h of focus the round aims for 60 %: more room, capped at 30
    const later = { ...round, dayFocusAtStart: 120 };
    expect(offerBreaks(later, 25, 195).long).toBe(30);
    // Not due after 1 session
    expect(offerBreaks(NEW_ROUND, 25, 0).long).toBeNull();
  });

  test("short sessions still get the shortest long break", async () => {
    const { offerBreaks } = await import("$lib/breaks");
    const round = {
      sessions: 3,
      focusMin: 30,
      breakMin: 15,
      dayFocusAtStart: 0,
    };
    expect(offerBreaks(round, 10, 30).long).toBe(15);
  });

  test("advanced settings are kept consistent", async () => {
    const { FREE_DEFAULTS, tidyOptions } = await import("$lib/breaks");
    const t = tidyOptions({
      ...FREE_DEFAULTS,
      startShare: 25,
      maxShare: 15,
      lateTarget: 80,
      shortestLong: 30,
      longestLong: 20,
      earlyTarget: 200,
    });
    expect(t).toMatchObject({
      maxShare: 25,
      earlyTarget: 90,
      lateTarget: 80,
      longestLong: 30,
    });
  });
});

describe("saved settings", () => {
  test("new grouped options get their defaults, odd ones are tidied", async () => {
    const { readSettings } = await import("$lib/settings.svelte");
    const s = readSettings(
      JSON.stringify({ free: { startShare: 25, maxShare: 12 }, notify: {} }),
    );
    expect(s.free).toMatchObject({
      startShare: 25,
      maxShare: 25,
      lateTarget: 60,
    });
    expect(s.notify).toEqual({
      "focus-end": true,
      "break-end": true,
      overboard: true,
    });
    expect(s.overboard).toEqual({ on: false, minutes: 90 });
  });
});
