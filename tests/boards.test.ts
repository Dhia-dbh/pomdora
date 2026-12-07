// ==========================================================
// Leaderboard helpers that don't need the server.
// ==========================================================
import { expect, test } from "vitest";
import { placesGained, untilReset } from "$lib/online/boards";

test("the boards reset at midnight UTC", () => {
  expect(untilReset(Date.UTC(2026, 11, 7, 23, 0))).toBe(3600_000);
  expect(untilReset(Date.UTC(2026, 11, 7, 0, 0))).toBe(24 * 3600_000);
});

test("places gained are measured since you last looked today", () => {
  localStorage.clear();
  expect(placesGained("everyone", 12)).toBe(0); // first look
  expect(placesGained("everyone", 9)).toBe(3); // moved up 3
  expect(placesGained("everyone", 10)).toBe(-1);
  expect(placesGained("night-owls", 2)).toBe(0); // each board on its own
});
