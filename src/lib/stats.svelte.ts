// ==========================================================
// stats.svelte.ts: today's numbers, saved in localStorage.
// ==========================================================
import { persisted } from "./persisted.svelte";

/** The numbers we keep for one day. */
export interface DayStats {
  date: string; // e.g. "2026-11-24"
  sessions: number; // finished focus sessions
  focusMinutes: number; // minutes actually worked
  extensionMinutes: number; // extra minutes used
  pauses: number;
}

export type StatKey = Exclude<keyof DayStats, "date">;

/** Today's date in the user's own time zone, as YYYY-MM-DD. */
export function todayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0"); // months start at 0!
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function emptyStats(): DayStats {
  return {
    date: todayKey(),
    sessions: 0,
    focusMinutes: 0,
    extensionMinutes: 0,
    pauses: 0,
  };
}

const saved = persisted<DayStats>("pomdora:stats", emptyStats());

export const stats = {
  /** Today's numbers. Past midnight, a new day starts from zero. */
  get today(): DayStats {
    const current = saved.current;
    return current?.date === todayKey() ? current : emptyStats();
  },

  /** Adds to one of today's numbers and saves right away. */
  add(key: StatKey, amount: number): void {
    const today = stats.today;
    saved.current = { ...today, [key]: today[key] + amount };
  },
};
