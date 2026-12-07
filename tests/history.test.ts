// ==========================================================
// The session history: totals and saving to IndexedDB.
// ==========================================================
import { describe, expect, test } from "vitest";
import type { SessionRecord } from "$lib/history.svelte";

function record(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: crypto.randomUUID(),
    start: new Date(2026, 11, 7, 9, 0).getTime(),
    end: new Date(2026, 11, 7, 9, 25).getTime(),
    plannedMin: 25,
    workedMin: 25,
    extraMin: 0,
    pauses: 0,
    outcome: "full",
    ...overrides,
  };
}

describe("history", () => {
  test("totals count finished sessions, and all the time worked", async () => {
    const { totals } = await import("$lib/history.svelte");
    expect(
      totals([
        record({ workedMin: 35, extraMin: 10, pauses: 1 }),
        record({ outcome: "early", workedMin: 22 }),
        record({ outcome: "abandoned", workedMin: 8, pauses: 1 }),
      ]),
    ).toEqual({ sessions: 2, focusMinutes: 65, extraMinutes: 10, pauses: 2 });
  });

  test("sessions are saved and loaded again on the next visit", async () => {
    const first = await import("$lib/history.svelte");
    await first.history.ready;
    first.history.add(record({ id: "a", start: 2 }));
    first.history.add(record({ id: "b", start: 1 }));
    await new Promise((resolve) => setTimeout(resolve, 20)); // let IndexedDB write

    // A new page load: a fresh copy of the module reads IndexedDB
    const { vi } = await import("vitest");
    vi.resetModules();
    const second = await import("$lib/history.svelte");
    await second.history.ready;
    expect(second.history.sessions.map((r) => r.id)).toEqual(["b", "a"]);
  });

  test("onDay picks the sessions that started on that day", async () => {
    const { history } = await import("$lib/history.svelte");
    history.sessions = [
      record({ id: "x", start: new Date(2026, 11, 6, 23, 50).getTime() }),
      record({ id: "y", start: new Date(2026, 11, 7, 0, 10).getTime() }),
    ];
    expect(history.onDay("2026-12-07").map((r) => r.id)).toEqual(["y"]);
  });
});
