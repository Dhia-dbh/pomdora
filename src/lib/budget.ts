// ==========================================================
// budget.ts: the rules of the app, as small pure functions.
// ==========================================================

/** A session can never be longer than this, extensions included. */
export const MAX_SESSION_TOTAL = 90;

/** Every pause lasts at most this long (a micro-break). */
export const PAUSE_MAX_MINUTES = 3;

/** One pause is earned for every full block of this many minutes. */
export const MINUTES_PER_PAUSE = 25;

/** How short and how long each kind of break can be set, in minutes. */
export const BREAK_LIMITS = {
  short: { min: 3, max: 30 },
  long: { min: 5, max: 60 },
} as const;

export type BreakKind = keyof typeof BREAK_LIMITS;

/**
 * The extra time of a whole round of the long-break cycle, like a health
 * bar: as long as one session. It fills up again after the long break.
 */
export function extraPool(sessionMinutes: number): number {
  return sessionMinutes;
}

/**
 * Extra time for one session, when `spent` minutes of the pool are used:
 * at most half the pool (so it lasts at least two sessions), no more than
 * is left, and the total may never pass MAX_SESSION_TOTAL.
 *   25 -> 12   35 -> 17   50 -> 25   60 -> 30   75 -> 15   90 -> 0
 */
export function extensionBudget(sessionMinutes: number, spent = 0): number {
  const half = Math.floor(extraPool(sessionMinutes) / 2);
  const left = extraPool(sessionMinutes) - spent;
  const roomLeft = MAX_SESSION_TOTAL - sessionMinutes;
  return Math.max(0, Math.min(half, left, roomLeft));
}

/** One pause per full 25 minutes: 25 -> 1, 50 -> 2, 75 -> 3. */
export function pauseBudget(sessionMinutes: number): number {
  return Math.floor(sessionMinutes / MINUTES_PER_PAUSE);
}

/**
 * The break grows with the time actually worked, in proportion to the
 * plan: a 5-min break for 25 min becomes 7 min after 35 min of work.
 *   (5, 25, 25) -> 5   (5, 25, 35) -> 7   (15, 25, 35) -> 21
 */
export function breakLength(
  planBreak: number,
  planFocus: number,
  workedMinutes: number,
): number {
  return Math.round((planBreak * workedMinutes) / planFocus);
}

/**
 * Which break follows a session: every `longEvery`-th one is long.
 * `finishedToday` counts the sessions finished before this one.
 */
export function breakKindAfter(
  finishedToday: number,
  longEvery: number,
): BreakKind {
  return (finishedToday + 1) % longEvery === 0 ? "long" : "short";
}
export function compareBreak(
  chosen: number,
  recommended: number,
): "shorter" | "recommended" | "longer" {
  if (chosen < recommended) return "shorter";
  if (chosen > recommended) return "longer";
  return "recommended";
}
