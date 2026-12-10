// ==========================================================
// The timer's state machine, driven by a fake clock.
// ==========================================================
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MINUTE } from "$lib/format";
import { history } from "$lib/history.svelte";
import { toasts } from "$lib/notify.svelte";
import { wallet } from "$lib/wallet.svelte";
import { plans } from "$lib/plans.svelte";
import { DEFAULT_SETTINGS, settings } from "$lib/settings.svelte";
import { chime } from "$lib/sound";
import { streak } from "$lib/streak.svelte";
import { EXTRA_GRACE_MS, Timer } from "$lib/timer.svelte";

vi.mock("$lib/sound", () => ({ chime: vi.fn(), unlockAudio: vi.fn() }));

let timer: Timer;

/** Moves the clock forward and lets the timer notice. */
function wait(ms: number): void {
  vi.advanceTimersByTime(ms);
  timer.tick();
}

/** Planned focus, then all of the extra time: the session is over. */
function finishWithExtra(): void {
  wait(timer.sessionMinutes * MINUTE); // planned focus done: extra time starts
  wait(timer.extraBudget * MINUTE);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
  localStorage.clear();
  history.sessions = [];
  plans.select("classic");
  settings.current = { ...DEFAULT_SETTINGS };
  vi.mocked(chime).mockClear();
  timer = new Timer();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Timer", () => {
  test("starts a focus session of the chosen plan", () => {
    plans.select("deep");
    timer.primaryAction();
    expect(timer.phase).toBe("focus");
    expect(timer.remaining).toBe(50 * MINUTE);
    wait(10 * MINUTE);
    expect(timer.remaining).toBe(40 * MINUTE);
  });

  test("only allows the pauses in the budget", () => {
    timer.startFocus();
    timer.pause();
    expect(timer.phase).toBe("paused");
    timer.resume();
    timer.pause(); // 25 min allows one pause only
    expect(timer.phase).toBe("focus");
    expect(timer.primaryDisabled).toBe(true);
    expect(timer.primaryLabel).toBe("No pauses left");
    expect(timer.pausesUsed).toBe(1);
  });

  test("a pause freezes the time and resumes by itself after 3 minutes", () => {
    timer.startFocus();
    wait(5 * MINUTE);
    timer.pause();
    wait(2 * MINUTE);
    expect(timer.phase).toBe("paused");
    expect(timer.remaining).toBe(20 * MINUTE);
    wait(1 * MINUTE);
    expect(timer.phase).toBe("focus");
    expect(timer.message).toBe("Pause over. Back to it.");
  });

  test("when focus ends, extra time starts counting by itself", () => {
    timer.startFocus(); // 25 min: up to 12 extra minutes (half the pool)
    wait(25 * MINUTE);
    expect(timer.phase).toBe("focus");
    expect(timer.inOvertime).toBe(true);
    expect(timer.phaseLabel).toBe("Extra time");
    expect(timer.remaining).toBe(12 * MINUTE);
    expect(timer.primaryLabel).toBe("Start 5-min break");
    wait(4 * MINUTE);
    expect(timer.extensionUsed).toBe(4);
    expect(timer.extraPoolLeft).toBe(21);
    wait(8 * MINUTE);
    expect(timer.phase).toBe("break"); // this session's share is used up
    expect(timer.workedMinutes).toBe(37);
    expect(timer.breakMinutes).toBe(7);
  });

  test("a break in the first 30 s counts as focus, not as extra time", () => {
    timer.startFocus();
    wait(25 * MINUTE);
    wait(20 * 1000);
    expect(timer.inGrace).toBe(true);
    timer.primaryAction(); // "Start 5-min break"
    expect(timer.phase).toBe("break");
    expect(history.sessions[0]).toMatchObject({
      end: new Date(2026, 11, 7, 9, 25, 20).getTime(),
      workedMin: 25,
      extraMin: 0,
    });
  });

  test("a break during extra time counts the extra minutes worked", () => {
    timer.startFocus();
    wait(25 * MINUTE);
    wait(EXTRA_GRACE_MS);
    expect(timer.inGrace).toBe(false);
    wait(6 * MINUTE);
    timer.primaryAction();
    expect(timer.phase).toBe("break");
    expect(timer.breakMinutes).toBe(6);
    expect(history.sessions[0]).toMatchObject({ workedMin: 31, extraMin: 6 });
  });

  test("'Need more time' takes the extra time without waiting", () => {
    timer.startFocus();
    wait(25 * MINUTE);
    wait(10 * 1000);
    timer.takeExtra();
    expect(timer.inGrace).toBe(false);
    expect(timer.inOvertime).toBe(true);
    wait(MINUTE);
    expect(timer.extensionUsed).toBe(1);
  });

  test("time after the extra time isn't counted", () => {
    timer.startFocus();
    finishWithExtra();
    wait(7 * MINUTE);
    expect(history.sessions[0]).toMatchObject({
      end: new Date(2026, 11, 7, 9, 37).getTime(),
      workedMin: 37,
      extraMin: 12,
    });
  });

  test("no pauses during extra time", () => {
    timer.startFocus();
    wait(25 * MINUTE);
    timer.pause();
    expect(timer.phase).toBe("focus");
    expect(timer.pausesUsed).toBe(0);
    expect(timer.primaryDisabled).toBe(false);
  });

  test("without an extra-time budget, the break starts right away", () => {
    plans.select("deep");
    timer.planOverride = { ...timer.plan, focus: 90 };
    timer.startFocus();
    wait(90 * MINUTE);
    expect(timer.phase).toBe("break");
    expect(timer.ringing).toBe(true);
    timer.planOverride = null;
  });

  test("the extra time is a pool for the round, and refills after the long break", () => {
    const extra: number[] = [];
    const left: number[] = [];
    for (let i = 0; i < 5; i++) {
      timer.startFocus();
      extra.push(timer.extraBudget);
      wait(25 * MINUTE);
      wait(EXTRA_GRACE_MS);
      wait(8 * MINUTE); // 8 extra minutes, while there are some
      if (timer.phase === "focus") timer.startBreak();
      expect(timer.phase).toBe("break");
      left.push(timer.extraPoolLeft);
      wait(timer.breakMinutes * MINUTE);
    }
    // At most half the pool (12 of 25) per session, and no more than is left
    expect(extra).toEqual([12, 12, 9, 1, 12]);
    expect(left).toEqual([17, 9, 1, 0, 17]);
  });

  test("with the pool empty, the break starts as soon as focus ends", () => {
    for (let i = 0; i < 3; i++) {
      timer.startFocus();
      finishWithExtra(); // 12 + 12 + 1: the whole pool
      wait(timer.breakMinutes * MINUTE);
    }
    timer.startFocus();
    expect(timer.extraBudget).toBe(0);
    wait(25 * MINUTE);
    expect(timer.phase).toBe("break");
    expect(timer.breakKind).toBe("long");
  });

  test("a fresh cycle refills the extra time", () => {
    timer.startFocus();
    finishWithExtra();
    timer.reset();
    wait(16 * MINUTE); // longer than the long break
    timer.startFocus();
    expect(timer.extraBudget).toBe(12);
  });

  test("the break grows with the time worked and stays between 3 and 30", () => {
    plans.select("deep"); // 50 min focus, 10 min break, 25 extra
    timer.startFocus();
    wait(50 * MINUTE);
    wait(25 * MINUTE - 1); // 74 min worked, a moment before the end
    timer.finishFocus();
    expect(timer.breakMinutes).toBe(15);
    for (let i = 0; i < 40; i++) timer.changeBreak(1);
    expect(timer.breakMinutes).toBe(30);
    for (let i = 0; i < 40; i++) timer.changeBreak(-1);
    expect(timer.breakMinutes).toBe(3);
  });

  test("starting the break saves the session to the history", () => {
    timer.startFocus();
    wait(5 * MINUTE);
    timer.pause();
    wait(1 * MINUTE);
    timer.resume();
    wait(20 * MINUTE); // planned focus done
    wait(5 * MINUTE); // and 5 extra minutes
    timer.primaryAction(); // "Start 6-min break"
    expect(timer.phase).toBe("break");
    expect(history.sessions).toHaveLength(1);
    expect(history.sessions[0]).toMatchObject({
      start: new Date(2026, 11, 7, 9, 0).getTime(),
      end: new Date(2026, 11, 7, 9, 31).getTime(), // 30 min of work + 1 min paused
      plannedMin: 25,
      workedMin: 30,
      extraMin: 5,
      pauses: 1,
      outcome: "full",
    });
    expect(history.today).toMatchObject({ sessions: 1, focusMinutes: 30 });
    wait(6 * MINUTE);
    expect(timer.phase).toBe("break-done");
  });

  test("a reset during focus saves the time worked as abandoned", () => {
    timer.startFocus();
    wait(12.5 * MINUTE);
    timer.reset();
    expect(history.sessions[0]).toMatchObject({
      workedMin: 12,
      outcome: "abandoned",
    });
    expect(history.today).toMatchObject({ sessions: 0, focusMinutes: 12 });
  });

  test("a reset in the first minute saves nothing", () => {
    timer.startFocus();
    wait(30 * 1000);
    timer.reset();
    expect(history.sessions).toHaveLength(0);
  });

  test("a reset after the session ended still counts it", () => {
    timer.startFocus();
    wait(25 * MINUTE);
    timer.reset();
    expect(history.today.sessions).toBe(1);
  });

  test("can't change the plan while a session runs", () => {
    timer.startFocus();
    timer.setPlan("deep");
    expect(timer.plan.id).toBe("classic");
    timer.reset();
    timer.setPlan("deep");
    expect(timer.plan.id).toBe("deep");
  });

  test("every 4th session is followed by a long break", () => {
    const kinds: string[] = [];
    for (let i = 0; i < 5; i++) {
      timer.startFocus();
      wait(25 * MINUTE);
      kinds.push(`${timer.breakKind} ${timer.breakMinutes}`);
      timer.startBreak();
      wait(timer.breakMinutes * MINUTE);
    }
    expect(kinds).toEqual([
      "short 5",
      "short 5",
      "short 5",
      "long 15",
      "short 5",
    ]);
  });

  test("the cycle dots fill up and start over after the long break", () => {
    const seen: number[] = [timer.cycleDone];
    for (let i = 0; i < 4; i++) {
      timer.startFocus();
      wait(25 * MINUTE);
      timer.startBreak();
      seen.push(timer.cycleDone);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4]); // all 4 filled during the long break
    wait(15 * MINUTE);
    expect(timer.cycleDone).toBe(0);
    expect(timer.phaseLabel).toBe("Break's over");
  });

  test("a long break is labelled as such", () => {
    for (let i = 0; i < 3; i++) {
      timer.startFocus();
      wait(25 * MINUTE);
      timer.reset(); // finished, counted, no break
    }
    timer.startFocus();
    wait(25 * MINUTE);
    expect(timer.primaryLabel).toBe("Start 15-min long break");
    timer.startBreak();
    expect(timer.phaseLabel).toBe("Long break");
  });
});

describe("Alarm and automatic settings", () => {
  test("the end of planned focus chimes once, the end of extra time rings", () => {
    settings.current.alarmSeconds = 10;
    timer.startFocus();
    wait(25 * MINUTE);
    expect(chime).toHaveBeenCalledTimes(1);
    expect(timer.ringing).toBe(false);
    wait(12 * MINUTE);
    expect(timer.ringing).toBe(true);
    expect(chime).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 40; i++) wait(250); // 10 seconds
    expect(timer.ringing).toBe(false);
    expect(chime).toHaveBeenCalledTimes(5); // 4 rings: at 0, 2.5, 5 and 7.5 s
  });

  test("'until I stop it' keeps ringing until Stop", () => {
    settings.current.alarmSeconds = 0;
    timer.startFocus();
    finishWithExtra();
    wait(10 * MINUTE);
    expect(timer.ringing).toBe(true);
    timer.stopAlarm();
    expect(timer.ringing).toBe(false);
    expect(timer.phase).toBe("break-done");
  });

  test("the big button stops the alarm", () => {
    settings.current.alarmSeconds = 0;
    timer.startFocus();
    finishWithExtra();
    expect(timer.phase).toBe("break"); // it started by itself
    expect(timer.ringing).toBe(true);
    timer.primaryAction(); // "Skip break"
    expect(timer.ringing).toBe(false);
  });

  test("the break and the next session can start by themselves", () => {
    settings.current.autoBreak = true;
    settings.current.autoFocus = true;
    timer.startFocus();
    wait(25 * MINUTE); // no extra time: straight to the break
    expect(timer.phase).toBe("break");
    expect(timer.ringing).toBe(true); // still rings, so you know to stop
    expect(history.sessions).toHaveLength(1);
    wait(5 * MINUTE);
    expect(timer.phase).toBe("focus");
    expect(timer.remaining).toBe(25 * MINUTE);
  });

  test("settings saved by an older version get the new defaults", async () => {
    localStorage.setItem("pomdora:settings", '{"autoBreak":true}');
    vi.resetModules();
    const fresh = await import("$lib/settings.svelte");
    expect(fresh.settings.current).toEqual({
      ...DEFAULT_SETTINGS,
      autoBreak: true,
    });
  });
});

describe("Streak", () => {
  test("a finished session of the streak minimum counts for today", () => {
    localStorage.clear();
    settings.current = { ...DEFAULT_SETTINGS, streakMinimum: 25 };
    const before = streak.length;
    timer.startFocus();
    wait(25 * MINUTE);
    timer.startBreak();
    expect(streak.todayCounts).toBe(true);
    expect(streak.length).toBeGreaterThanOrEqual(Math.max(1, before));
  });

  test("a stopped session doesn't count", async () => {
    vi.resetModules();
    localStorage.clear();
    const fresh = await import("$lib/streak.svelte");
    fresh.streak.note({
      id: "x",
      start: Date.now(),
      end: Date.now(),
      plannedMin: 25,
      workedMin: 20,
      extraMin: 0,
      pauses: 0,
      outcome: "abandoned",
    });
    expect(fresh.streak.todayCounts).toBe(false);
  });
});

describe("Notifications", () => {
  const sent: { body?: string; tag?: string }[] = [];

  beforeEach(() => {
    sent.length = 0;
    toasts.list = [];
    // A browser that allows notifications, with Pomdora's tab hidden
    vi.stubGlobal(
      "Notification",
      class {
        static permission = "granted";
        onclick = null;
        constructor(_title: string, options: { body?: string; tag?: string }) {
          sent.push(options);
        }
      },
    );
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(document, "hidden", {
      value: false,
      configurable: true,
    });
  });

  test("the end of a session shows a toast and a desktop notification", () => {
    timer.startFocus();
    wait(25 * MINUTE);
    expect(toasts.list.at(-1)?.text).toMatch(/Focus done/);
    expect(sent).toEqual([expect.objectContaining({ tag: "focus-end" })]);
    wait(12 * MINUTE); // and the extra time
    expect(toasts.list.map((t) => t.text).join(" ")).toMatch(/Session done/);
    expect(sent).toHaveLength(2);
  });

  test("no desktop notification while the tab is visible", () => {
    Object.defineProperty(document, "hidden", {
      value: false,
      configurable: true,
    });
    timer.startFocus();
    wait(25 * MINUTE);
    expect(toasts.list).toHaveLength(1);
    expect(sent).toHaveLength(0);
  });

  test("each kind can be switched off", () => {
    settings.current.notify["break-end"] = false;
    timer.startFocus();
    wait(25 * MINUTE);
    timer.startBreak();
    wait(5 * MINUTE);
    expect(sent.map((n) => n.tag)).toEqual(["focus-end"]);
  });

  test("a heads-up 30 seconds before a pause ends, once", () => {
    timer.startFocus();
    timer.pause();
    wait(2 * MINUTE);
    expect(sent).toHaveLength(0);
    wait(31 * 1000);
    wait(1000);
    expect(sent).toEqual([expect.objectContaining({ tag: "pause-ending" })]);
  });
});

describe("Coins and the Good enough pass", () => {
  test("a finished session earns coins", () => {
    const before = wallet.balance;
    timer.startFocus();
    wait(25 * MINUTE);
    timer.startBreak();
    expect(wallet.balance).toBeGreaterThanOrEqual(before + 7); // 5 + finish bonus
  });

  test("the pass finishes the session early, in its last 20 %, for coins", () => {
    wallet.earn(20, "test");
    const before = wallet.balance;
    timer.startFocus();
    wait(15 * MINUTE);
    expect(timer.canFinishEarly).toBe(false); // only 60 % done
    expect(timer.finishEarly()).toBe(false);
    wait(6 * MINUTE); // 84 %
    expect(timer.canFinishEarly).toBe(true);
    expect(timer.finishEarly()).toBe(true);
    expect(timer.phase).toBe("focus-done");
    expect(timer.workedMinutes).toBe(21);
    timer.startBreak();
    const saved = history.sessions.at(-1);
    expect(saved).toMatchObject({
      outcome: "early",
      workedMin: 21,
      plannedMin: 25,
    });
    expect(wallet.balance).toBe(
      before - 15 + 4 + 2 + (history.today.sessions === 1 ? 5 : 0),
    );
  });

  test("the pass needs 15 coins", () => {
    const left = wallet.balance;
    wallet.spend(left); // empty the wallet
    timer.startFocus();
    wait(22 * MINUTE);
    expect(timer.finishEarly()).toBe(false);
    expect(timer.phase).toBe("focus");
  });
});

describe("Study rooms", () => {
  test("a gate decides whether actions run", () => {
    const asked: string[] = [];
    timer.gate = (action) => asked.push(action); // never runs them
    timer.primaryAction();
    expect(asked).toEqual(["start a session"]);
    expect(timer.phase).toBe("idle");
    timer.gate = (_action, run) => run();
    timer.primaryAction();
    expect(timer.phase).toBe("focus");
    timer.gate = null;
  });

  test("a snapshot from the room is taken on, and saves my session when it ends", () => {
    const host = new Timer();
    host.startFocus();
    timer.restore(host.snapshot());
    expect(timer.phase).toBe("focus");
    expect(timer.remaining).toBe(25 * MINUTE);

    wait(25 * MINUTE);
    host.tick();
    host.startBreak(); // the host starts the break...
    const before = history.sessions.length;
    timer.restore(host.snapshot()); // ...and I follow
    expect(timer.phase).toBe("break");
    expect(history.sessions.length).toBe(before + 1);
  });

  test("the room's plan replaces my own", () => {
    timer.planOverride = {
      id: "room",
      name: "Room",
      focus: 40,
      shortBreak: 8,
      longBreak: 20,
      longEvery: 3,
    };
    expect(timer.sessionMinutes).toBe(40);
    timer.planOverride = null;
    expect(timer.sessionMinutes).toBe(25);
  });
});

describe("Stopping", () => {
  /** A finished session, counted, no break. */
  function finishOne(): void {
    timer.startFocus();
    wait(25 * MINUTE);
    timer.reset();
  }

  test("a stopped session doesn't count, and the clock is full again", () => {
    finishOne();
    timer.startFocus();
    wait(10 * MINUTE);
    timer.reset(); // stopped mid-session
    expect(timer.phase).toBe("idle");
    expect(timer.cycleDone).toBe(1);
    expect(history.today.sessions).toBe(1);
  });

  test("a stop longer than the long break starts a fresh cycle", () => {
    finishOne();
    finishOne();
    expect(timer.cycleDone).toBe(2);
    timer.startFocus();
    wait(5 * MINUTE);
    timer.reset();
    wait(16 * MINUTE); // Classic's long break is 15 min
    timer.startFocus();
    expect(timer.cycleDone).toBe(0);
    expect(timer.message).toMatch(/fresh start/i);
    // It takes four new sessions to reach the long break
    wait(25 * MINUTE);
    timer.reset(); // the 1st, counted
    finishOne();
    finishOne();
    expect(timer.cycleDone).toBe(3);
    timer.startFocus();
    wait(25 * MINUTE);
    expect(timer.breakKind).toBe("long");
    timer.reset();
    expect(timer.cycleDone).toBe(0); // 4 done: a new round
  });

  test("a short stop keeps the cycle going", () => {
    finishOne();
    finishOne();
    timer.startFocus();
    wait(5 * MINUTE);
    timer.reset();
    wait(10 * MINUTE);
    timer.startFocus();
    expect(timer.cycleDone).toBe(2);
    wait(25 * MINUTE);
    expect(timer.breakKind).toBe("short");
    timer.reset();
    timer.startFocus();
    wait(25 * MINUTE);
    expect(timer.breakKind).toBe("long"); // the 4th of the round
  });
});
