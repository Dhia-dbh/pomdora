// ==========================================================
// Quiet places: asking kindly and rarely, and silent notifications.
// ==========================================================
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const sent: { body?: string; tag?: string; silent?: boolean }[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 9, 0));
  localStorage.clear();
  vi.resetModules(); // each test is a fresh visit
  sent.length = 0;
  vi.stubGlobal(
    "Notification",
    class {
      static permission = "granted";
      static requestPermission = vi.fn(async () => "granted");
      onclick = null;
      constructor(_title: string, options: { body?: string; tag?: string }) {
        sent.push(options);
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const DAY = 24 * 60 * 60 * 1000;

describe("Somewhere quiet?", () => {
  test("asked once a visit, at most 3 times, days apart", async () => {
    const { quiet } = await import("$lib/notify.svelte");
    expect(quiet.mayAsk).toBe(true);
    quiet.ask();
    quiet.later();
    expect(quiet.mayAsk).toBe(false); // not again this visit

    for (let i = 0; i < 2; i++) {
      vi.advanceTimersByTime(4 * DAY);
      vi.resetModules();
      const visit = await import("$lib/notify.svelte");
      expect(visit.quiet.mayAsk).toBe(true);
      visit.quiet.ask();
      visit.quiet.later();
    }
    vi.advanceTimersByTime(30 * DAY);
    vi.resetModules();
    const { quiet: last } = await import("$lib/notify.svelte");
    expect(last.mayAsk).toBe(false); // 3 times is enough
  });

  test("not asked again within a few days of 'Not now'", async () => {
    const { quiet } = await import("$lib/notify.svelte");
    quiet.ask();
    quiet.later();
    vi.advanceTimersByTime(1 * DAY);
    vi.resetModules();
    const visit = await import("$lib/notify.svelte");
    expect(visit.quiet.mayAsk).toBe(false);
  });

  test("'No, I can hear it' ends the question for good", async () => {
    const { quiet } = await import("$lib/notify.svelte");
    quiet.ask();
    quiet.no();
    vi.advanceTimersByTime(60 * DAY);
    vi.resetModules();
    const visit = await import("$lib/notify.svelte");
    expect(visit.quiet.mayAsk).toBe(false);
  });

  test("'Yes' turns quiet mode on and asks the browser if needed", async () => {
    (Notification as unknown as { permission: string }).permission = "default";
    const { quiet } = await import("$lib/notify.svelte");
    const { settings } = await import("$lib/settings.svelte");
    quiet.ask();
    await quiet.yes();
    expect(settings.current.quietMode).toBe(true);
    expect(Notification.requestPermission).toHaveBeenCalled();
    expect(quiet.mayAsk).toBe(false);
  });

  test("a blocked browser gets the help line instead", async () => {
    (Notification as unknown as { permission: string }).permission = "denied";
    const { quiet, toasts, BLOCKED_HELP } = await import("$lib/notify.svelte");
    await quiet.yes();
    expect(Notification.requestPermission).not.toHaveBeenCalled();
    expect(toasts.list.at(-1)?.text).toBe(BLOCKED_HELP);
  });
});

describe("Notifications in quiet mode", () => {
  test("also sent when the window is behind another one, silently", async () => {
    const { notify } = await import("$lib/notify.svelte");
    const { settings } = await import("$lib/settings.svelte");
    vi.spyOn(document, "hasFocus").mockReturnValue(false); // tab visible
    notify("Break's over", "break-end");
    expect(sent).toHaveLength(0); // not in quiet mode: only when hidden

    settings.current.quietMode = true;
    notify("Break's over", "break-end");
    expect(sent).toEqual([
      expect.objectContaining({ tag: "break-end", silent: true }),
    ]);
  });

  test("not while you're looking at Pomdora", async () => {
    const { notify } = await import("$lib/notify.svelte");
    const { settings } = await import("$lib/settings.svelte");
    settings.current.quietMode = true;
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    notify("Break's over", "break-end");
    expect(sent).toHaveLength(0);
  });
});
