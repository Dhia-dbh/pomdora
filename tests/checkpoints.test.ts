// ==========================================================
// A session that was cut off: its focus is kept, and it can go on.
// Each `open()` is a fresh page (new modules) on the same storage.
// ==========================================================
import { IDBFactory } from "fake-indexeddb";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { MINUTE } from "$lib/format";

vi.mock("$lib/sound", () => ({ chime: vi.fn(), unlockAudio: vi.fn() }));

const HOUR = 60 * MINUTE;
let stop = () => {};

/** Opens the app: recovers what was cut off, and starts ticking. */
async function open(plan?: string) {
  vi.resetModules();
  const { Timer } = await import("$lib/timer.svelte");
  const { history } = await import("$lib/history.svelte");
  const { toasts } = await import("$lib/notify.svelte");
  const { plans } = await import("$lib/plans.svelte");
  const { streak } = await import("$lib/streak.svelte");
  if (plan) plans.select(plan);
  const timer = new Timer();
  await timer.recover();
  stop = timer.start();
  return { timer, history, toasts, plans, streak };
}

/** Lets time pass with the page running (it ticks all along). */
const run = (ms: number) => vi.advanceTimersByTime(ms);
/** Lets time pass with the page stopped. */
const sleep = (ms: number) => vi.setSystemTime(Date.now() + ms);
/** The page dies on the spot: no goodbye. */
const crash = () => stop();
/** The tab is closed: the browser says so first. */
function close(): void {
  window.dispatchEvent(new Event("pagehide"));
  stop();
}

// The first import compiles the app's modules: slow on a busy computer
beforeAll(async () => void (await import("$lib/timer.svelte")), 30_000);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(new Date(2026, 11, 7, 9, 0));
  localStorage.clear();
  vi.stubGlobal("indexedDB", new IDBFactory()); // empty databases
});

afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("A page that died", () => {
  test("resumes where it was: the time away isn't focus", async () => {
    let { timer } = await open("classic");
    timer.startFocus();
    run(12 * MINUTE);
    close();
    sleep(40 * MINUTE);

    ({ timer } = await open());
    expect(timer.toAsk?.phase).toBe("focus");
    timer.answerInterrupted("resume");
    expect(timer.phase).toBe("focus");
    expect(timer.toAsk).toBeNull();
    expect(timer.remaining).toBe(13 * MINUTE);
  });

  test("loses at most a few seconds, even with no goodbye", async () => {
    let { timer } = await open("classic");
    timer.startFocus();
    run(12 * MINUTE + 4900);
    crash();
    ({ timer } = await open());
    timer.answerInterrupted("hold");
    const lost = timer.remaining - (13 * MINUTE - 4900);
    expect(lost).toBeGreaterThanOrEqual(0);
    expect(lost).toBeLessThanOrEqual(5000);
  });

  test("finishing saves the focus, once", async () => {
    let { timer, history } = await open("classic");
    timer.startFocus();
    run(12 * MINUTE);
    close();
    sleep(40 * MINUTE);
    ({ timer, history } = await open());
    timer.answerInterrupted("finish");
    expect(history.sessions).toHaveLength(1);
    expect(history.sessions[0]).toMatchObject({
      start: new Date(2026, 11, 7, 9, 0).getTime(),
      end: new Date(2026, 11, 7, 9, 12).getTime(),
      workedMin: 12,
      plannedMin: 25,
      outcome: "abandoned",
    });
    close();
    ({ timer, history } = await open());
    expect(timer.interrupted).toBeNull();
    expect(history.sessions).toHaveLength(1);
  });

  test("'I kept focusing' counts the time away, up to the plan's end", async () => {
    let { timer, history } = await open("classic");
    timer.startFocus();
    run(12 * MINUTE);
    close();
    sleep(40 * MINUTE);
    ({ timer, history } = await open());
    timer.answerInterrupted("count");
    run(250);
    expect(timer.phase).toBe("focus-done");
    timer.startBreak();
    expect(history.sessions[0]).toMatchObject({
      workedMin: 25,
      end: new Date(2026, 11, 7, 9, 25).getTime(),
      outcome: "full",
    });
  });

  test("the free timer resumes too, on its own plan", async () => {
    let { timer, plans } = await open("free");
    timer.startFocus();
    run(20 * MINUTE);
    timer.pause();
    run(5 * MINUTE);
    close();
    sleep(HOUR);
    plans.select("deep");
    ({ timer, plans } = await open());
    timer.answerInterrupted("resume");
    expect(plans.current.id).toBe("free");
    run(MINUTE);
    expect(timer.elapsed).toBe(21 * MINUTE);
  });

  test("closing the question loses nothing: it's paused", async () => {
    let { timer } = await open("classic");
    timer.startFocus();
    run(12 * MINUTE);
    close();
    ({ timer } = await open());
    timer.answerInterrupted("hold");
    expect(timer.phase).toBe("paused");
    run(10 * MINUTE);
    expect(timer.remaining).toBe(13 * MINUTE);
  });

  test("the question comes back if the page dies before the answer", async () => {
    let { timer } = await open("classic");
    timer.startFocus();
    run(12 * MINUTE);
    close();
    ({ timer } = await open());
    run(MINUTE);
    close();
    ({ timer } = await open());
    expect(timer.toAsk).not.toBeNull();
  });

  test("a finished session, with no break started, is saved without asking", async () => {
    let { timer, history, toasts } = await open("classic");
    timer.startFocus();
    run(26 * MINUTE);
    expect(timer.phase).toBe("focus-done");
    close();
    ({ timer, history, toasts } = await open());
    expect(timer.interrupted).toBeNull();
    expect(history.sessions[0]).toMatchObject({
      workedMin: 25,
      outcome: "full",
    });
    expect(toasts.list.some((t) => /25 min of focus/.test(t.text))).toBe(true);
  });

  test("yesterday's session is saved, and keeps yesterday's streak", async () => {
    let { timer, history, streak } = await open("free");
    timer.startFocus();
    run(30 * MINUTE);
    close();
    sleep(24 * HOUR);
    ({ timer, history, streak } = await open());
    expect(timer.interrupted).toBeNull();
    expect(history.sessions[0].workedMin).toBe(30);
    await streak.init();
    expect(streak.counts("2026-12-07")).toBe(true);
    expect(streak.length).toBe(1);
    expect(streak.freezes).toBe(1); // none was spent on it
    expect(timer.round.sessions).toBe(0); // not part of today's round
  });

  test("a break goes on by the clock", async () => {
    let { timer, history } = await open("classic");
    timer.startFocus();
    run(25 * MINUTE);
    timer.startBreak();
    run(MINUTE);
    close();
    sleep(MINUTE);
    ({ timer, history } = await open());
    expect(timer.phase).toBe("break");
    expect(timer.remaining).toBe(3 * MINUTE);
    expect(history.sessions).toHaveLength(1);
  });

  test("a stopped session leaves nothing behind", async () => {
    let { timer } = await open("classic");
    timer.startFocus();
    run(12 * MINUTE);
    timer.reset();
    run(250);
    close();
    ({ timer } = await open());
    expect(timer.interrupted).toBeNull();
  });
});

describe("A page that stopped and came back", () => {
  test("after a sleep, it asks instead of counting it as focus", async () => {
    const { timer } = await open("free");
    timer.startFocus();
    run(12 * MINUTE);
    sleep(8 * HOUR);
    run(250);
    expect(timer.toAsk).not.toBeNull();
    timer.answerInterrupted("resume");
    expect(timer.elapsed).toBe(12 * MINUTE);
  });

  test("a short hiccup, or a slow background tab, just counts", async () => {
    const { timer } = await open("classic");
    timer.startFocus();
    for (let i = 0; i < 10; i++) {
      sleep(MINUTE);
      run(250);
    }
    expect(timer.toAsk).toBeNull();
    expect(timer.phase).toBe("focus");
    expect(timer.remaining).toBeLessThanOrEqual(15 * MINUTE);
  });

  test("a tab the browser froze just counts, for up to an hour", async () => {
    const { timer } = await open("classic");
    timer.startFocus();
    run(5 * MINUTE);
    document.dispatchEvent(new Event("freeze"));
    sleep(20 * MINUTE);
    run(250);
    expect(timer.interrupted).toBeNull();
    expect(timer.phase).toBe("focus-done"); // on time for the alarm
  });

  test("a pause can last through a sleep, with no question", async () => {
    const { timer } = await open("classic");
    timer.startFocus();
    run(5 * MINUTE);
    timer.pause();
    sleep(3 * HOUR);
    run(250);
    expect(timer.toAsk).toBeNull();
    expect(timer.remaining).toBe(20 * MINUTE);
  });
});

describe("In a study room", () => {
  /** In a shared room, 12 minutes into its session, and the page dies. */
  async function cutOffInRoom() {
    const { timer } = await open("classic");
    localStorage.setItem("pomdora:room", "r1");
    timer.gate = (_action, act) => act();
    timer.startFocus();
    run(12 * MINUTE);
    const room = timer.snapshot();
    close();
    sleep(5 * MINUTE);
    return room;
  }

  test("the room's session goes on, with no question", async () => {
    const room = await cutOffInRoom();
    const { timer, history } = await open();
    expect(timer.toAsk).toBeNull();
    timer.restore(room);
    expect(timer.interrupted).toBeNull();
    expect(timer.phase).toBe("focus");
    expect(timer.remaining).toBe(8 * MINUTE);
    expect(history.sessions).toHaveLength(0);
  });

  test("if the room moved on, your minutes are saved", async () => {
    const room = await cutOffInRoom();
    const { timer, history } = await open();
    timer.restore({ ...room, phase: "idle" });
    expect(history.sessions).toHaveLength(1);
    expect(history.sessions[0].workedMin).toBe(12);
  });

  test("and if the room is gone, too", async () => {
    await cutOffInRoom();
    const { timer, history } = await open();
    timer.roomGone();
    expect(history.sessions[0].workedMin).toBe(12);
  });
});
