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
