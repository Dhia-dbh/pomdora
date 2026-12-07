// ==========================================================
// history.svelte.ts: every focus session, saved in IndexedDB.
// Streaks, the calendar and today's stats are all read from here.
// ==========================================================
import { createStore, set, values } from "idb-keyval";
import { dayKey } from "./dates";

export type Outcome = "full" | "early" | "abandoned";

/** One focus session. Times are in ms, lengths in minutes. */
export interface SessionRecord {
  id: string;
  start: number;
  end: number;
  plannedMin: number; // the session length that was chosen
  workedMin: number; // the time actually worked, extra time included
  extraMin: number;
  pauses: number;
  outcome: Outcome;
}

/** The numbers shown for one day. */
export interface DayTotals {
  sessions: number; // finished sessions (not abandoned ones)
  focusMinutes: number;
  extraMinutes: number;
  pauses: number;
}

/** Adds up a list of sessions. Abandoned ones count their time, not a session. */
export function totals(records: readonly SessionRecord[]): DayTotals {
  const sum: DayTotals = {
    sessions: 0,
    focusMinutes: 0,
    extraMinutes: 0,
    pauses: 0,
  };
  for (const r of records) {
    if (r.outcome !== "abandoned") sum.sessions++;
    sum.focusMinutes += r.workedMin;
    sum.extraMinutes += r.extraMin;
    sum.pauses += r.pauses;
  }
  return sum;
}

function openStore(): ReturnType<typeof createStore> | null {
  // No IndexedDB (very old browsers): the history lives in memory only
  if (typeof indexedDB === "undefined") return null;
  return createStore("pomdora", "sessions");
}

class History {
  /** All sessions, oldest first. */
  sessions = $state<SessionRecord[]>([]);
  #store = openStore();
  /** Resolves once the saved sessions are loaded. */
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.#load();
  }

  async #load(): Promise<void> {
    try {
      localStorage.removeItem("pomdora:stats"); // v1 kept only today's totals there
    } catch {
      // storage blocked: nothing to clean up
    }
    if (!this.#store) return;
    try {
      const saved = await values<SessionRecord>(this.#store);
      // Keep anything added while loading, and sort by start time
      const ids = new Set(saved.map((r) => r.id));
      this.sessions = [
        ...saved,
        ...this.sessions.filter((r) => !ids.has(r.id)),
      ].sort((a, b) => a.start - b.start);
    } catch {
      // storage blocked: start from an empty history
    }
  }

  add(record: SessionRecord): void {
    this.sessions.push(record);
    // If storage is blocked, the session still counts for this visit
    if (this.#store) set(record.id, record, this.#store).catch(() => {});
  }

  /** The sessions that started on one day ("YYYY-MM-DD"). */
  onDay(key: string): SessionRecord[] {
    return this.sessions.filter((r) => dayKey(r.start) === key);
  }

  /** The sessions grouped by the day they started on. */
  get byDay(): Map<string, SessionRecord[]> {
    const days = new Map<string, SessionRecord[]>();
    for (const r of this.sessions) {
      const key = dayKey(r.start);
      days.set(key, [...(days.get(key) ?? []), r]);
    }
    return days;
  }

  get today(): DayTotals {
    return totals(this.onDay(dayKey()));
  }
}

export const history = new History();
