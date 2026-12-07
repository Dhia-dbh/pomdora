// ==========================================================
// Unit tests for the rules. Run with: npm test
// ==========================================================
import { describe, expect, test } from "vitest";
import {
  MAX_SESSION_TOTAL,
  breakLength,
  compareBreak,
  extensionBudget,
  pauseBudget,
} from "$lib/budget";
import { todayKey } from "$lib/stats.svelte";

describe("budget rules", () => {
  test("extra time is half the session, in steps of 5", () => {
    expect(extensionBudget(25)).toBe(10);
    expect(extensionBudget(35)).toBe(15);
    expect(extensionBudget(50)).toBe(25);
    expect(extensionBudget(60)).toBe(30);
  });

  test("a session plus extra time never passes 90 minutes", () => {
    expect(extensionBudget(75)).toBe(15); // capped: 75 + 15 = 90
    expect(extensionBudget(90)).toBe(0); // already at the maximum
    for (const session of [25, 35, 50, 60, 75, 90]) {
      expect(session + extensionBudget(session)).toBeLessThanOrEqual(
        MAX_SESSION_TOTAL,
      );
    }
  });

  test("one pause per full 25 minutes", () => {
    expect(pauseBudget(25)).toBe(1);
    expect(pauseBudget(35)).toBe(1);
    expect(pauseBudget(50)).toBe(2);
    expect(pauseBudget(75)).toBe(3);
    expect(pauseBudget(90)).toBe(3);
  });

  test("break is a fifth of the worked time, at least 5 minutes", () => {
    expect(breakLength(20)).toBe(5); // the minimum
    expect(breakLength(25)).toBe(5);
    expect(breakLength(50)).toBe(10);
    expect(breakLength(65)).toBe(13); // 50 + 15 extra
    expect(breakLength(90)).toBe(18);
  });

  test("compareBreak says shorter, recommended or longer", () => {
    expect(compareBreak(11, 13)).toBe("shorter");
    expect(compareBreak(13, 13)).toBe("recommended");
    expect(compareBreak(15, 13)).toBe("longer");
  });
});

test("todayKey formats dates as YYYY-MM-DD", () => {
  expect(todayKey(new Date(2026, 0, 5))).toBe("2026-01-05"); // January is month 0!
  expect(todayKey(new Date(2026, 10, 30))).toBe("2026-11-30");
});
