// ==========================================================
// Sessions survive the trip to the server and back unchanged.
// ==========================================================
import { expect, test } from "vitest";
import type { SessionRecord } from "$lib/history.svelte";
import { fromRow, toRow } from "$lib/online/rows";

test("a session round-trips through the server's format", () => {
  const record: SessionRecord = {
    id: "0b6f8a3e-8d2b-4c55-9a1e-2f3c4d5e6f70",
    start: Date.UTC(2026, 11, 7, 9, 0),
    end: Date.UTC(2026, 11, 7, 9, 31),
    plannedMin: 25,
    workedMin: 30,
    extraMin: 5,
    pauses: 1,
    outcome: "full",
  };
  expect(toRow(record).started_at).toBe("2026-12-07T09:00:00.000Z");
  expect(fromRow(toRow(record))).toEqual(record);
});
