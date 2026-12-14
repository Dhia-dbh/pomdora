// ==========================================================
// The free timer: earned breaks, and the clock that counts up.
// ==========================================================
import { describe, expect, test } from "vitest";
import { earnedBreak } from "$lib/breaks";
import { formatElapsed } from "$lib/format";

describe("earned breaks", () => {
  test("a fifth of the focus, at least 5 minutes", () => {
    expect(earnedBreak(60, "short")).toBe(12);
    expect(earnedBreak(42, "short")).toBe(8);
    expect(earnedBreak(10, "short")).toBe(5);
    expect(earnedBreak(0, "short")).toBe(5);
  });

  test("a long break is at least 15 minutes", () => {
    expect(earnedBreak(30, "long")).toBe(15);
    expect(earnedBreak(100, "long")).toBe(20);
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
