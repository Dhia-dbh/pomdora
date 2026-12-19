// ==========================================================
// Toasts shown from an effect: each one shows once. (When a toast left,
// the effect that showed it ran again and again, freezing the tab and
// filling gigabytes, ASF-85.)
// Named .svelte.test.ts so runes ($effect.root, $effect) work here.
// Static imports: the app and the test must share one Svelte runtime.
// ==========================================================
import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { toasts } from "$lib/notify.svelte";
import { showStreakNotices, streak } from "$lib/streak.svelte";

/** More runs than this means the effect is looping (the cap stops it). */
const CAP = 20;

beforeEach(() => {
  vi.useFakeTimers();
  toasts.list = [];
  streak.notice = "";
});

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
});

describe("toasts from an effect", () => {
  test("a toast leaving doesn't run the effect again", () => {
    let runs = 0;
    const stop = $effect.root(() => {
      $effect(() => {
        if (++runs <= CAP) toasts.show("Hello");
      });
    });
    flushSync();
    vi.advanceTimersByTime(5000); // the toast leaves
    flushSync();
    stop();
    expect(runs).toBe(1);
    expect(toasts.list).toHaveLength(0);
  });

  test("the streak's kind word shows once, then it's gone", () => {
    const stop = $effect.root(() => showStreakNotices());
    streak.notice = "A fresh start. Let's go! 🌱";
    flushSync();
    expect(toasts.list.map((t) => t.text)).toEqual([
      "A fresh start. Let's go! 🌱",
    ]);
    expect(streak.notice).toBe("");

    // Other toasts come and go; it doesn't come back
    toasts.show("+1 coin");
    flushSync();
    vi.advanceTimersByTime(10_000);
    flushSync();
    stop();
    expect(toasts.list).toHaveLength(0);
  });
});
