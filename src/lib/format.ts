/** One minute in milliseconds. */
export const MINUTE = 60 * 1000;

const twoDigits = (n: number) => (n < 10 ? `0${n}` : `${n}`);

/** 90 500 ms -> "01:31". Rounded up, so "00:00" only shows at the very end. */
export function formatTime(ms: number): string {
  const secs = Math.max(0, Math.ceil(ms / 1000));
  return `${twoDigits(Math.floor(secs / 60))}:${twoDigits(secs % 60)}`;
}

/** Picks a random item from a list. */
export function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 4 -> "4th", 11 -> "11th". */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** 25 -> "25 min", 100 -> "1 h 40 min", 120 -> "2 h". */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** A moment as a 24-hour clock time, e.g. "09:05". */
export function formatClock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Time counted up, for the free timer. Rounded down, so it reads "00:00"
 * at the start; hours appear once there is one.
 *   59 500 ms -> "00:59"   3 723 000 ms -> "1:02:03"
 */
export function formatElapsed(ms: number): string {
  const secs = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(secs / 3600);
  const mmss = `${twoDigits(Math.floor(secs / 60) % 60)}:${twoDigits(secs % 60)}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
}
