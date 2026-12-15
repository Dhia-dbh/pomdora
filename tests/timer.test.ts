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
import { Timer } from "$lib/timer.svelte";

vi.mock("$lib/sound", () => ({ chime: vi.fn(), unlockAudio: vi.fn() }));

let timer: Timer;

/** Moves the clock forward and lets the timer notice. */
function wait(ms: number): void {
  vi.advanceTimersByTime(ms);
  timer.tick();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
  localStorage.clear();
  history.sessions = [];
  plans.select("classic");
  settings.current = {
    ...DEFAULT_SETTINGS,
    overboard: { ...DEFAULT_SETTINGS.overboard },
    overboardAsked: true, // the Free plan's one-time question, answered
  };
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

  test("pauses as often as you like, and the clock waits", () => {
    timer.startFocus();
    wait(5 * MINUTE);
    for (let i = 0; i < 4; i++) {
      timer.pause();
      expect(timer.phase).toBe("paused");
      wait(10 * MINUTE); // much longer than a micro-break: still paused
      expect(timer.phase).toBe("paused");
      expect(timer.remaining).toBe(20 * MINUTE);
      timer.resume();
    }
    expect(timer.pausesUsed).toBe(4);
    expect(timer.primaryLabel).toBe("Pause");
  });

  test("a pause shows how long it has lasted", () => {
    timer.startFocus();
    timer.pause();
    wait(90 * 1000);
    expect(timer.pausedFor).toBe(90 * 1000);
    timer.resume();
    expect(timer.pausedFor).toBe(0);
  });

  test("when focus ends, the alarm rings and the plan's break is offered", () => {
    timer.startFocus();
    wait(25 * MINUTE);
    expect(timer.phase).toBe("focus-done");
    expect(timer.ringing).toBe(true);
    expect(timer.workedMinutes).toBe(25);
    expect(timer.breakMinutes).toBe(5);
    expect(timer.primaryLabel).toBe("Start 5-min break");
    wait(10 * MINUTE); // it waits for you: no time is added
    expect(timer.phase).toBe("focus-done");
    expect(timer.displayMs).toBe(0);
  });

  test("the break is the plan's, whatever was worked", () => {
    plans.select("deep");
    timer.startFocus();
    wait(50 * MINUTE);
    expect(timer.breakMinutes).toBe(10);
    timer.startBreak();
    expect(timer.remaining).toBe(10 * MINUTE);
  });

  test("starting the break saves the session to the history", () => {
    timer.startFocus();
    wait(5 * MINUTE);
    timer.pause();
    wait(1 * MINUTE);
    timer.resume();
    wait(20 * MINUTE); // focus done
    timer.primaryAction(); // "Start 5-min break"
    expect(timer.phase).toBe("break");
    expect(history.sessions).toHaveLength(1);
    expect(history.sessions[0]).toMatchObject({
      start: new Date(2026, 11, 7, 9, 0).getTime(),
      end: new Date(2026, 11, 7, 9, 26).getTime(), // 25 min of work + 1 min paused
      plannedMin: 25,
      workedMin: 25,
      pauses: 1,
      outcome: "full",
    });
    expect(history.today).toMatchObject({ sessions: 1, focusMinutes: 25 });
    wait(5 * MINUTE);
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
    expect(timer.phaseLabel).toBe("Back to it?");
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
  test("the end of focus rings for the chosen time", () => {
    settings.current.alarmSeconds = 10;
    timer.startFocus();
    wait(25 * MINUTE);
    expect(timer.ringing).toBe(true);
    expect(chime).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 40; i++) wait(250); // 10 seconds
    expect(timer.ringing).toBe(false);
    expect(chime).toHaveBeenCalledTimes(4); // at 0, 2.5, 5 and 7.5 s
  });

  test("'until I stop it' keeps ringing until Stop", () => {
    settings.current.alarmSeconds = 0;
    timer.startFocus();
    wait(25 * MINUTE);
    wait(10 * MINUTE);
    expect(timer.ringing).toBe(true);
    timer.stopAlarm();
    expect(timer.ringing).toBe(false);
    expect(timer.phase).toBe("focus-done");
  });

  test("the big button stops the alarm", () => {
    settings.current.alarmSeconds = 0;
    timer.startFocus();
    wait(25 * MINUTE);
    expect(timer.ringing).toBe(true);
    timer.primaryAction(); // "Start 5-min break"
    expect(timer.ringing).toBe(false);
    expect(timer.phase).toBe("break");
  });

  test("the break and the next session can start by themselves", () => {
    settings.current.autoBreak = true;
    settings.current.autoFocus = true;
    timer.startFocus();
    wait(25 * MINUTE); // straight to the break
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
    plans.select("classic"); // clearing storage went back to Free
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
    expect(toasts.list.at(-1)?.text).toMatch(/Session done/);
    expect(sent).toEqual([expect.objectContaining({ tag: "focus-end" })]);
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

  test("a pause never sends a notification", () => {
    timer.startFocus();
    timer.pause();
    wait(30 * MINUTE);
    expect(sent).toHaveLength(0);
    expect(timer.phase).toBe("paused");
  });
});

describe("Coins and the finish-early pass", () => {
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

describe("The Free plan", () => {
  beforeEach(() => {
    plans.select("free");
    timer = new Timer(); // after the plan, with a fresh round (storage cleared)
  });

  test("counts up from 00:00, and pauses don't count", () => {
    expect(timer.clockText).toBe("00:00");
    timer.primaryAction(); // Start
    wait(10 * MINUTE + 5000);
    expect(timer.clockText).toBe("10:05");
    timer.primaryAction(); // Pause
    wait(30 * MINUTE);
    expect(timer.clockText).toBe("10:05");
    timer.primaryAction(); // Resume
    wait(5 * MINUTE);
    expect(timer.workedMinutes).toBe(15);
    expect(timer.phase).toBe("focus"); // never ends by itself
  });

  test("the ring sweeps once an hour, and hours show on the clock", () => {
    timer.startFocus();
    wait(15 * MINUTE);
    expect(timer.progress).toBeCloseTo(0.25);
    wait(60 * MINUTE);
    expect(timer.lap).toBe(1);
    expect(timer.progress).toBeCloseTo(0.25); // a new lap
    expect(timer.clockText).toBe("1:15:00");
  });

  test("taking a break ends focus and offers the break it earned", () => {
    timer.startFocus();
    wait(60 * MINUTE);
    timer.takeBreak();
    expect(timer.phase).toBe("focus-done");
    expect(timer.ringing).toBe(false); // you asked for it: no alarm
    expect(timer.phaseLabel).toBe("Nice work");
    expect(timer.primaryLabel).toBe("Start 12-min break");
    timer.primaryAction();
    expect(timer.phase).toBe("break");
    expect(timer.breakMinutes).toBe(12); // a fifth of an hour
    expect(timer.remaining).toBe(12 * MINUTE);
    expect(history.sessions.at(-1)).toMatchObject({
      plannedMin: 0,
      workedMin: 60,
      outcome: "full",
    });
    wait(12 * MINUTE);
    expect(timer.phase).toBe("break-done");
    expect(timer.clockText).toBe("00:00"); // ready to count again
  });

  test("a short session still gets a 5-minute break", () => {
    timer.startFocus();
    wait(8 * MINUTE);
    timer.takeBreak();
    timer.startBreak();
    expect(timer.breakMinutes).toBe(5);
  });

  test("taking a break works while paused, and only on the Free plan", () => {
    timer.startFocus();
    wait(20 * MINUTE);
    timer.pause();
    wait(10 * MINUTE);
    timer.takeBreak();
    timer.startBreak();
    expect(timer.phase).toBe("break");
    expect(history.sessions.at(-1)?.workedMin).toBe(20);

    plans.select("classic");
    const fixed = new Timer();
    fixed.startFocus();
    fixed.takeBreak();
    expect(fixed.phase).toBe("focus");
  });

  test("stopping counts as a finished session", () => {
    timer.startFocus();
    wait(30 * MINUTE);
    timer.reset();
    expect(timer.phase).toBe("idle");
    expect(history.sessions.at(-1)).toMatchObject({
      workedMin: 30,
      outcome: "full",
    });
    expect(history.today.sessions).toBe(1);
  });

  test("breaks grow with the focus done today, and the 4th is long", () => {
    const kinds: string[] = [];
    for (let i = 0; i < 4; i++) {
      timer.startFocus();
      wait(25 * MINUTE);
      timer.takeBreak();
      kinds.push(`${timer.breakKind} ${timer.breakMinutes}`);
      timer.startBreak();
      wait(timer.breakMinutes * MINUTE);
    }
    // 20 % growing by 2.5 points an hour; then what keeps the round at 70 %
    expect(kinds).toEqual(["short 5", "short 5", "short 6", "long 27"]);
    expect(timer.cycleDone).toBe(0); // the long break ended the round
  });

  test("the long break can be swapped for a short one, and is offered again", () => {
    for (let i = 0; i < 3; i++) {
      timer.startFocus();
      wait(25 * MINUTE);
      timer.takeBreak();
      timer.startBreak();
      wait(timer.breakMinutes * MINUTE);
    }
    timer.startFocus();
    wait(25 * MINUTE);
    timer.takeBreak();
    expect(timer.primaryLabel).toBe("Start 27-min long break");
    timer.chooseBreak("short");
    expect(timer.primaryLabel).toBe("Start 6-min break");
    timer.startBreak();
    wait(6 * MINUTE);
    timer.startFocus();
    wait(25 * MINUTE);
    timer.takeBreak();
    expect(timer.breakKind).toBe("long"); // still yours after the next one
  });

  test("three long sessions bring the long break early", () => {
    for (let i = 0; i < 3; i++) {
      timer.startFocus();
      wait(40 * MINUTE);
      timer.takeBreak();
      if (i < 2) {
        expect(timer.offer.long).toBeNull();
        timer.startBreak();
        wait(timer.breakMinutes * MINUTE);
      }
    }
    expect(timer.offer.long).toBe(30);
  });

  test("the break can be adjusted by up to 5 minutes, never below 5", () => {
    timer.startFocus();
    wait(60 * MINUTE);
    timer.takeBreak();
    expect(timer.phase).toBe("focus-done");
    expect(timer.breakMinutes).toBe(12);
    for (let i = 0; i < 8; i++) timer.adjustBreak(1);
    expect(timer.breakMinutes).toBe(17);
    for (let i = 0; i < 20; i++) timer.adjustBreak(-1);
    expect(timer.breakMinutes).toBe(7);
    timer.startBreak();
    timer.adjustBreak(1); // not once it's running
    expect(timer.breakMinutes).toBe(7);
  });

  test("a skipped break counts only the time it took", () => {
    timer.startFocus();
    wait(60 * MINUTE);
    timer.takeBreak();
    timer.startBreak();
    wait(4 * MINUTE);
    timer.primaryAction(); // Skip break
    expect(timer.round).toMatchObject({
      sessions: 1,
      focusMin: 60,
      breakMin: 4,
    });
  });

  test("no finish-early pass: there's no end to reach", () => {
    timer.startFocus();
    wait(80 * MINUTE);
    expect(timer.canFinishEarly).toBe(false);
  });

  test("the finish bonus needs the streak minimum", () => {
    settings.current = { ...DEFAULT_SETTINGS, streakMinimum: 25 };
    let before = wallet.balance;
    timer.startFocus();
    wait(10 * MINUTE);
    timer.takeBreak();
    timer.startBreak();
    expect(wallet.balance - before).toBe(2); // minute coins only

    wait(5 * MINUTE);
    before = wallet.balance;
    timer.startFocus();
    wait(30 * MINUTE);
    timer.takeBreak();
    timer.startBreak();
    expect(wallet.balance - before).toBe(6 + 2 + 5); // + the day's first bonus
  });

  test("a long session keeps the streak, a short one doesn't", () => {
    settings.current = { ...DEFAULT_SETTINGS, streakMinimum: 25 };
    timer.startFocus();
    wait(10 * MINUTE);
    timer.takeBreak();
    timer.startBreak();
    expect(streak.todayCounts).toBe(false);
    wait(5 * MINUTE);
    timer.startFocus();
    wait(25 * MINUTE);
    timer.takeBreak();
    timer.startBreak();
    expect(streak.todayCounts).toBe(true);
  });

  test("a timer left running overnight is saved as 16 hours at most", () => {
    timer.startFocus();
    wait(20 * 60 * MINUTE);
    timer.takeBreak();
    timer.startBreak();
    expect(history.sessions.at(-1)?.workedMin).toBe(16 * 60);
  });
});

describe("Going overboard (Free plan)", () => {
  beforeEach(() => {
    plans.select("free");
    timer = new Timer();
  });

  test("the first free session asks about the reminder, once", () => {
    settings.current.overboardAsked = false;
    timer.primaryAction(); // Start
    expect(timer.asking).toBe(true);
    expect(timer.phase).toBe("idle");
    timer.answerOverboard(true, 45);
    expect(timer.phase).toBe("focus");
    expect(settings.current.overboard).toEqual({ on: true, minutes: 45 });
    timer.reset();
    timer.primaryAction();
    expect(timer.asking).toBe(false); // not again
    expect(timer.phase).toBe("focus");
  });

  test("off by default: nothing happens, however long", () => {
    timer.startFocus();
    wait(5 * 60 * MINUTE);
    expect(chime).not.toHaveBeenCalled();
    expect(timer.ringing).toBe(false);
  });

  test("the alarm plays 3 times at the reminder, then focus goes on", () => {
    settings.current.overboard = { on: true, minutes: 30 };
    timer.startFocus();
    wait(29 * MINUTE);
    expect(chime).not.toHaveBeenCalled();
    wait(1 * MINUTE);
    expect(timer.ringing).toBe(true);
    expect(timer.ringReason).toBe("overboard");
    expect(toasts.list.at(-1)?.text).toContain("focusing for 30 min");
    for (let i = 0; i < 40; i++) wait(250); // the app ticks every 250 ms
    expect(chime).toHaveBeenCalledTimes(3);
    expect(timer.ringing).toBe(false);
    expect(timer.phase).toBe("focus"); // still counting
    wait(60 * MINUTE);
    expect(chime).toHaveBeenCalledTimes(3); // once per session
    expect(timer.workedMinutes).toBe(90);
  });

  test("pressing the big button while it rings only quiets it", () => {
    settings.current.overboard = { on: true, minutes: 30 };
    timer.startFocus();
    wait(30 * MINUTE);
    timer.primaryAction();
    expect(timer.ringing).toBe(false);
    expect(timer.phase).toBe("focus");
  });

  test("paused time doesn't bring the reminder closer", () => {
    settings.current.overboard = { on: true, minutes: 30 };
    timer.startFocus();
    wait(20 * MINUTE);
    timer.pause();
    wait(60 * MINUTE);
    timer.resume();
    wait(9 * MINUTE);
    expect(timer.ringing).toBe(false);
    wait(1 * MINUTE);
    expect(timer.ringing).toBe(true);
  });
});

describe("Advanced settings (Free plan)", () => {
  beforeEach(() => {
    plans.select("free");
    timer = new Timer();
  });

  test("the break share and long break limits change the next break", () => {
    settings.current.free = {
      ...DEFAULT_SETTINGS.free,
      startShare: 30,
      longestLong: 20,
    };
    timer.startFocus();
    wait(60 * MINUTE);
    timer.takeBreak();
    expect(timer.breakMinutes).toBe(18); // 30 % of an hour
  });

  test("a lower target makes the long break longer", () => {
    const longBreakAt = (earlyTarget: number) => {
      settings.current.free = { ...DEFAULT_SETTINGS.free, earlyTarget };
      localStorage.removeItem("pomdora:free-round");
      timer = new Timer();
      for (let i = 0; i < 4; i++) {
        timer.startFocus();
        wait(20 * MINUTE);
        timer.takeBreak();
        if (i < 3) {
          timer.startBreak();
          wait(timer.breakMinutes * MINUTE);
        }
      }
      const minutes = timer.breakMinutes;
      timer.reset();
      return minutes;
    };
    expect(longBreakAt(80)).toBe(15); // 80 %: the shortest long break
    expect(longBreakAt(65)).toBe(28);
  });
});
