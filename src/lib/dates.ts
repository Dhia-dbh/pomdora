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
