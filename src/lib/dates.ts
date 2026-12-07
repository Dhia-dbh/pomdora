// ==========================================================
// dates.ts: days as "YYYY-MM-DD" keys, in the user's own time zone.
// ==========================================================

/** A date as YYYY-MM-DD, e.g. "2026-11-24". */
export function dayKey(date: Date | number = new Date()): string {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0"); // months start at 0!
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "2026-12-07" -> a Date at local midnight. */
export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Moves a day key by some days: ("2026-12-31", 1) -> "2027-01-01". */
export function addDays(key: string, days: number): string {
  const date = fromKey(key);
  date.setDate(date.getDate() + days); // handles months, years and DST
  return dayKey(date);
}

/** Whole days from `a` to `b`: ("2026-12-01", "2026-12-07") -> 6. */
export function daysBetween(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);
}

/** The Monday of the week a day is in. */
export function weekStart(key: string): string {
  const weekday = (fromKey(key).getDay() + 6) % 7; // Monday = 0
  return addDays(key, -weekday);
}
