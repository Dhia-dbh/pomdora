// ==========================================================
// Unit tests for the rules. Run with: npm test
// ==========================================================
import { describe, expect, test } from "vitest";
import {
  MAX_SESSION_TOTAL,
  breakKindAfter,
  breakLength,
  compareBreak,
  extensionBudget,
  pauseBudget,
} from "$lib/budget";
import { dayKey } from "$lib/dates";

describe("budget rules", () => {
  test("a session may take half of the pool, which is as long as a session", () => {
    expect(extensionBudget(25)).toBe(12);
    expect(extensionBudget(35)).toBe(17);
    expect(extensionBudget(50)).toBe(25);
    expect(extensionBudget(60)).toBe(30);
  });

  test("a session gets what's left of the pool, and no more than half", () => {
    expect(extensionBudget(25, 5)).toBe(12);
    expect(extensionBudget(25, 18)).toBe(7);
    expect(extensionBudget(25, 25)).toBe(0);
    expect(extensionBudget(25, 30)).toBe(0);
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

  test("the break grows with the time worked, in proportion to the plan", () => {
    expect(breakLength(5, 25, 25)).toBe(5);
    expect(breakLength(5, 25, 35)).toBe(7); // 25 + 10 extra
    expect(breakLength(10, 50, 65)).toBe(13); // 50 + 15 extra
    expect(breakLength(15, 25, 35)).toBe(21); // a long break grows too
  });

  test("every Nth session is followed by a long break", () => {
    expect(breakKindAfter(0, 4)).toBe("short");
    expect(breakKindAfter(2, 4)).toBe("short");
    expect(breakKindAfter(3, 4)).toBe("long"); // the 4th
    expect(breakKindAfter(7, 4)).toBe("long"); // the 8th
    expect(breakKindAfter(1, 2)).toBe("long");
  });

  test("compareBreak says shorter, recommended or longer", () => {
    expect(compareBreak(11, 13)).toBe("shorter");
    expect(compareBreak(13, 13)).toBe("recommended");
    expect(compareBreak(15, 13)).toBe("longer");
  });
});

test("dayKey formats dates as YYYY-MM-DD", () => {
  expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05"); // January is month 0!
  expect(dayKey(new Date(2026, 10, 30))).toBe("2026-11-30");
});

test("ordinal adds st, nd, rd or th", async () => {
  const { ordinal } = await import("$lib/format");
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual([
    "1st",
    "2nd",
    "3rd",
    "4th",
    "11th",
    "12th",
    "13th",
    "21st",
    "22nd",
  ]);
});
