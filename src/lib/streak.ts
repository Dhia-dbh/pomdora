// ==========================================================
// streak.ts: the streak rules, as small pure functions.
// A day is "kept" when it counted (a long enough session was finished)
// or when a freeze covered it.
// ==========================================================
import { addDays } from "./dates";

/** You can hold at most this many freezes. */
export const MAX_FREEZES = 2;

export interface StreakState {
  days: string[]; // days that counted, "YYYY-MM-DD"
  frozen: string[]; // days a freeze covered
  freezes: number; // freezes in hand
}

/**
 * The current streak: counted days in a row up to today (or yesterday,
 * while today is still open). Frozen days bridge the gap but don't add.
 */
export function streakLength(state: StreakState, today: string): number {
  const days = new Set(state.days);
  const frozen = new Set(state.frozen);
  let day = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(day) || frozen.has(day)) {
    if (days.has(day)) count++;
    day = addDays(day, -1);
  }
  return count;
}

/** The longest run of counted days ever (frozen days bridge here too). */
export function bestStreak(state: StreakState): number {
  const kept = new Set([...state.days, ...state.frozen]);
  const days = new Set(state.days);
  let best = 0;
  for (const start of state.days) {
    if (kept.has(addDays(start, -1))) continue; // not the start of a run
    let count = 0;
    for (let day = start; kept.has(day); day = addDays(day, 1)) {
      if (days.has(day)) count++;
    }
    best = Math.max(best, count);
  }
  return best;
}

/**
 * Covers the days missed since the last kept day with freezes, if there
 * are enough of them. Returns the new state, how many were spent, and
 * whether the streak starts fresh (more days missed than freezes).
 * Today never counts as missed: there is still time.
 */
export function applyFreezes(
  state: StreakState,
  today: string,
): { state: StreakState; spent: number; freshStart: boolean } {
  const kept = [...state.days, ...state.frozen].filter((d) => d < today);
  if (kept.length === 0) return { state, spent: 0, freshStart: false }; // no streak yet
  const last = kept.reduce((a, b) => (a > b ? a : b));
  const missed: string[] = [];
  for (let day = addDays(last, 1); day < today; day = addDays(day, 1)) {
    missed.push(day);
  }
  if (missed.length === 0 || missed.length > state.freezes) {
    // Nothing missed, or more than the freezes can cover: a fresh start
    return { state, spent: 0, freshStart: missed.length > 0 };
  }
  return {
    state: {
      ...state,
      frozen: [...state.frozen, ...missed],
      freezes: state.freezes - missed.length,
    },
    spent: missed.length,
    freshStart: false,
  };
}

/** How strong a day's colour is: 0 (nothing) to 4 (your best day). */
export function dayLevel(minutes: number, bestMinutes: number): number {
  if (minutes <= 0 || bestMinutes <= 0) return 0;
  return Math.max(1, Math.ceil((minutes / bestMinutes) * 4));
}
