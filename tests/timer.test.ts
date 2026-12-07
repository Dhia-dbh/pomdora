// ==========================================================
// The timer's state machine, driven by a fake clock.
// ==========================================================
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MINUTE } from "$lib/format";
import { history } from "$lib/history.svelte";
import { session } from "$lib/settings.svelte";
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
  session.current = 25;
  timer = new Timer();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Timer", () => {
  test("starts a focus session of the chosen length", () => {
    session.current = 50;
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

  test("extends while running, only within the budget", () => {
    timer.startFocus(); // 25 min: 10 extra minutes
    timer.extend(10);
    expect(timer.remaining).toBe(35 * MINUTE);
    timer.extend(5); // nothing left
    expect(timer.extensionUsed).toBe(10);
  });

  test("extends after the session has ended, starting from now", () => {
    timer.startFocus();
    wait(25 * MINUTE);
    expect(timer.phase).toBe("focus-done");
    expect(timer.showExtend).toBe(true);
    wait(1 * MINUTE);
    timer.extend(5);
    expect(timer.phase).toBe("focus");
    expect(timer.remaining).toBe(5 * MINUTE);
  });

  test("the break grows with the time worked and stays between 3 and 30", () => {
    session.current = 60;
    timer.startFocus();
    timer.extend(5);
    wait(65 * MINUTE);
    expect(timer.phase).toBe("focus-done");
    expect(timer.breakMinutes).toBe(13);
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
    timer.extend(5);
    wait(25 * MINUTE);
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

  test("can't change the session length while a session runs", () => {
    timer.startFocus();
    timer.setSession(50);
    expect(session.current).toBe(25);
    timer.reset();
    timer.setSession(50);
    expect(session.current).toBe(50);
  });
});
