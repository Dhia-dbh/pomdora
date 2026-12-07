// ==========================================================
// The companion's moods and movement.
// ==========================================================
import { expect, test } from "vitest";
import { approach, homeMood } from "$lib/companion";

test("its mood follows the timer", () => {
  expect(homeMood("idle", 0, 10)).toBe("idle");
  expect(homeMood("focus", 0, 10)).toBe("sit");
  expect(homeMood("paused", 0, 10)).toBe("sit");
  expect(homeMood("focus-done", 0, 10)).toBe("cheer");
  expect(homeMood("break", 0, 10)).toBe("nap");
  expect(homeMood("break-done", 0, 10)).toBe("idle");
});

test("it gets nervous when the extra time is nearly used up", () => {
  expect(homeMood("focus", 5, 5)).toBe("nervous");
  expect(homeMood("focus", 5, 10)).toBe("sit");
  expect(homeMood("focus", 0, 0)).toBe("sit"); // no extra time taken (90 min)
});

test("it moves towards a point at a limited speed, without overshooting", () => {
  expect(approach({ x: 0, y: 0 }, { x: 30, y: 40 }, 10)).toEqual({
    x: 6,
    y: 8,
  });
  expect(approach({ x: 0, y: 0 }, { x: 3, y: 4 }, 10)).toEqual({ x: 3, y: 4 });
});

test("the nickname goes before the first punctuation", async () => {
  const { withName } = await import("$lib/companion");
  expect(withName("You did it! 🎉", "Sam")).toBe("You did it, Sam! 🎉");
  expect(withName("Hi! 👋", "Sam")).toBe("Hi, Sam! 👋");
  expect(withName("You're doing great.", "Sam")).toBe(
    "You're doing great, Sam.",
  );
  expect(withName("You did it! 🎉", "")).toBe("You did it! 🎉");
});

test("it asks for a nickname once, after a finished session, when it's quiet", async () => {
  const { shouldAskName } = await import("$lib/companion");
  const base = {
    asked: false,
    finishedSessions: 1,
    ringing: false,
    phase: "focus-done" as const,
  };
  expect(shouldAskName(base)).toBe(true);
  expect(shouldAskName({ ...base, asked: true })).toBe(false);
  expect(shouldAskName({ ...base, finishedSessions: 0 })).toBe(false);
  expect(shouldAskName({ ...base, ringing: true })).toBe(false);
  expect(shouldAskName({ ...base, phase: "focus" })).toBe(false);
  expect(shouldAskName({ ...base, phase: "break" })).toBe(true);
});
