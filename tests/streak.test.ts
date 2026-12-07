// ==========================================================
// The streak rules: length, best run, freezes and colour levels.
// ==========================================================
import { describe, expect, test } from "vitest";
import { addDays, daysBetween, isWeekend, weekOf, weekStart } from "$lib/dates";
import {
  applyFreezes,
  bestStreak,
  dayLevel,
  streakLength,
  type StreakState,
} from "$lib/streak";

const TODAY = "2026-12-07"; // a Monday

function state(
  days: string[],
  frozen: string[] = [],
  freezes = 0,
): StreakState {
  return { days, frozen, freezes };
}

describe("dates", () => {
  test("days move across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-01", TODAY)).toBe(6);
    expect(weekStart("2026-12-13")).toBe(TODAY); // Sunday -> Monday
    expect(weekStart(TODAY)).toBe(TODAY);
  });

  test("weeks can start on Monday or Sunday", () => {
    expect(weekStart(TODAY, "sunday")).toBe("2026-12-06");
    expect(weekStart("2026-12-06", "sunday")).toBe("2026-12-06");
    expect(weekStart("2026-12-12", "sunday")).toBe("2026-12-06"); // Saturday
    expect(weekOf("2026-12-10")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
    expect(weekOf("2026-12-10", "sunday")[0]).toBe("2026-12-06");
  });

  test("weekends are Saturday and Sunday", () => {
    expect(isWeekend("2026-12-12")).toBe(true);
    expect(isWeekend("2026-12-13")).toBe(true);
    expect(isWeekend(TODAY)).toBe(false);
  });
});

describe("streak", () => {
  test("counts days in a row up to today", () => {
    expect(
      streakLength(state(["2026-12-05", "2026-12-06", TODAY]), TODAY),
    ).toBe(3);
  });

  test("today still being open doesn't break it", () => {
    expect(streakLength(state(["2026-12-05", "2026-12-06"]), TODAY)).toBe(2);
  });

  test("a missed day ends it", () => {
    expect(streakLength(state(["2026-12-04", "2026-12-06"]), TODAY)).toBe(1);
    expect(streakLength(state(["2026-12-04"]), TODAY)).toBe(0);
  });

  test("frozen days bridge the gap without adding to it", () => {
    const s = state(["2026-12-04", "2026-12-06"], ["2026-12-05"]);
    expect(streakLength(s, TODAY)).toBe(2);
  });

  test("the best streak is the longest run ever", () => {
    const s = state(
      ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-10", TODAY],
      [],
    );
    expect(bestStreak(s)).toBe(3);
    expect(bestStreak(state([]))).toBe(0);
  });
});

describe("freezes", () => {
  test("cover missed days, one each", () => {
    const {
      state: s,
      spent,
      freshStart,
    } = applyFreezes(state(["2026-12-04"], [], 2), TODAY);
    expect(spent).toBe(2); // the 5th and the 6th
    expect(freshStart).toBe(false);
    expect(s).toEqual(state(["2026-12-04"], ["2026-12-05", "2026-12-06"], 0));
    expect(streakLength(s, TODAY)).toBe(1);
  });

  test("aren't spent when nothing was missed", () => {
    const { spent } = applyFreezes(state(["2026-12-06"], [], 1), TODAY);
    expect(spent).toBe(0);
  });

  test("aren't spent when too many days were missed: a fresh start", () => {
    const result = applyFreezes(state(["2026-12-01"], [], 2), TODAY);
    expect(result).toMatchObject({ spent: 0, freshStart: true });
    expect(result.state.freezes).toBe(2); // kept for next time
  });

  test("aren't spent before any streak exists", () => {
    expect(applyFreezes(state([], [], 2), TODAY).spent).toBe(0);
  });
});

test("day colours are relative to your own best day", () => {
  expect(dayLevel(0, 120)).toBe(0);
  expect(dayLevel(5, 120)).toBe(1); // a little is still visible
  expect(dayLevel(60, 120)).toBe(2);
  expect(dayLevel(90, 120)).toBe(3);
  expect(dayLevel(120, 120)).toBe(4);
});
