// ==========================================================
// Unit tests for the rules. Run with: npm test
// ==========================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extensionBudget,
  pauseBudget,
  breakLength,
  compareBreak,
  MAX_SESSION_TOTAL,
} from "../js/budget.js";
import { todayKey } from "../js/storage.js";

test("extra time is half the session, in steps of 5", () => {
  assert.equal(extensionBudget(25), 10);
  assert.equal(extensionBudget(35), 15);
  assert.equal(extensionBudget(50), 25);
  assert.equal(extensionBudget(60), 30);
});

test("a session plus extra time never passes 90 minutes", () => {
  assert.equal(extensionBudget(75), 15); // capped: 75 + 15 = 90
  assert.equal(extensionBudget(90), 0);  // already at the maximum
  for (const session of [25, 35, 50, 60, 75, 90]) {
    assert.ok(session + extensionBudget(session) <= MAX_SESSION_TOTAL, `session ${session}`);
  }
});

test("one pause per full 25 minutes", () => {
  assert.equal(pauseBudget(25), 1);
  assert.equal(pauseBudget(35), 1);
  assert.equal(pauseBudget(50), 2);
  assert.equal(pauseBudget(75), 3);
  assert.equal(pauseBudget(90), 3);
});

test("break is a fifth of the worked time, at least 5 minutes", () => {
  assert.equal(breakLength(20), 5);  // the minimum
  assert.equal(breakLength(25), 5);
  assert.equal(breakLength(50), 10);
  assert.equal(breakLength(65), 13); // 50 + 15 extra
  assert.equal(breakLength(90), 18);
});

test("compareBreak says shorter, recommended or longer", () => {
  assert.equal(compareBreak(11, 13), "shorter");
  assert.equal(compareBreak(13, 13), "recommended");
  assert.equal(compareBreak(15, 13), "longer");
});

test("todayKey formats dates as YYYY-MM-DD", () => {
  assert.equal(todayKey(new Date(2026, 0, 5)), "2026-01-05");   // January is month 0!
  assert.equal(todayKey(new Date(2026, 10, 30)), "2026-11-30");
});