// ==========================================================
// breaks.ts: the breaks the free timer gives, as pure functions.
//
// A break is earned: a share of the focus that came before it. The share
// starts at a fifth and grows with the focus done today, up to a cap.
// A round runs from the first focus session to the end of a long break;
// its efficiency is focus / (focus + short breaks + long break). The long
// break gets whatever break time keeps the round at its target.
// ==========================================================
import type { BreakKind } from "./timer.svelte";

/** The free timer's tunable numbers (advanced settings), in % and min. */
export interface FreeTimerOptions {
  startShare: number; // % of a session given back as its break
  maxShare: number; // % the share grows to, at most
  growthPerHour: number; // % points added per hour of focus today
  earlyTarget: number; // % efficiency for rounds early in the day
  lateTarget: number; // % efficiency once `switchAfterMin` is done
  switchAfterMin: number; // minutes of focus today before the switch
  shortestLong: number; // minutes
  longestLong: number; // minutes
}

export const FREE_DEFAULTS: FreeTimerOptions = {
  startShare: 20,
  maxShare: 30,
  growthPerHour: 2.5,
  earlyTarget: 70,
  lateTarget: 60,
  switchAfterMin: 120,
  shortestLong: 15,
  longestLong: 30,
};

/** What each advanced setting can be set to: [min, max, step]. */
export const FREE_LIMITS = {
  startShare: [10, 30, 1],
  maxShare: [10, 50, 1],
  growthPerHour: [0, 10, 0.5],
  earlyTarget: [50, 90, 1],
  lateTarget: [40, 90, 1],
  switchAfterMin: [30, 300, 15],
  shortestLong: [5, 30, 5],
  longestLong: [10, 60, 5],
} as const satisfies Record<keyof FreeTimerOptions, readonly number[]>;

/**
 * Keeps the options consistent with each other: the share can't shrink,
 * the later target is never above the early one, and the shortest long
 * break never passes the longest.
 */
export function tidyOptions(o: FreeTimerOptions): FreeTimerOptions {
  const clampTo = (key: keyof FreeTimerOptions, value: number) => {
    const [min, max] = FREE_LIMITS[key];
    return Math.min(max, Math.max(min, value));
  };
  const t = { ...o };
  for (const key of Object.keys(FREE_LIMITS) as (keyof FreeTimerOptions)[]) {
    t[key] = clampTo(key, Number(t[key]) || FREE_DEFAULTS[key]);
  }
  t.maxShare = Math.max(t.maxShare, t.startShare);
  t.lateTarget = Math.min(t.lateTarget, t.earlyTarget);
  t.longestLong = Math.max(t.longestLong, t.shortestLong);
  return t;
}

/** No break is shorter than this, however short the session. */
export const SHORTEST_BREAK = 5;
/** A break can be made this much shorter or longer than the one earned. */
export const BREAK_ADJUST = 5;
/** A long break is offered after this many sessions in a round... */
export const SESSIONS_PER_LONG = 4;
/** ...or after this many, when they leave room for the longest one. */
export const EARLY_LONG_AFTER = 3;

/** One round so far: its finished sessions and the short breaks taken. */
export interface Round {
  sessions: number;
  focusMin: number;
  breakMin: number; // short breaks, as actually taken
  dayFocusAtStart: number; // focus done today before the round began
}

export const NEW_ROUND: Round = {
  sessions: 0,
  focusMin: 0,
  breakMin: 0,
  dayFocusAtStart: 0,
};

/**
 * The share of a session given back as a break, as a fraction, after
 * `dayFocusMin` minutes of focus today.
 *   0 -> 0.2   60 -> 0.225   240 -> 0.3   600 -> 0.3
 */
export function breakShare(dayFocusMin: number, o = FREE_DEFAULTS): number {
  const grown = o.startShare + (o.growthPerHour * dayFocusMin) / 60;
  return Math.min(Math.max(o.maxShare, o.startShare), grown) / 100;
}

/** A short break: the share of the session, at least 5 min. */
export function shortBreak(workedMin: number, share: number): number {
  return Math.max(SHORTEST_BREAK, Math.round(workedMin * share));
}

/** The round's efficiency target, as a fraction. */
export function roundTarget(
  dayFocusAtStart: number,
  o = FREE_DEFAULTS,
): number {
  const early = dayFocusAtStart < o.switchAfterMin;
  return (early ? o.earlyTarget : o.lateTarget) / 100;
}

/**
 * The break time a round still has for its long break, staying at
 * `target`: all its allowed break time, minus the short breaks taken.
 *   (100 min, 15 min, 0.7) -> 27.9
 */
export function longBreakRoom(
  focusMin: number,
  breakMin: number,
  target: number,
): number {
  return focusMin * (1 / target - 1) - breakMin;
}

/** Focus / (focus + breaks), as a fraction (1 with no time at all). */
export function efficiency(focusMin: number, breakMin: number): number {
  const total = focusMin + breakMin;
  return total > 0 ? focusMin / total : 1;
}

/** The breaks offered when a free session ends: `long` only when due. */
export interface BreakOffer {
  short: number;
  long: number | null;
}

/**
 * The breaks earned by a session of `workedMin`, ending a round that had
 * `round` before it, after `dayFocusMin` minutes of focus earlier today.
 */
export function offerBreaks(
  round: Round,
  workedMin: number,
  dayFocusMin: number,
  o = FREE_DEFAULTS,
): BreakOffer {
  const short = shortBreak(workedMin, breakShare(dayFocusMin, o));
  const sessions = round.sessions + 1;
  const start = round.sessions === 0 ? dayFocusMin : round.dayFocusAtStart;
  const room = longBreakRoom(
    round.focusMin + workedMin,
    round.breakMin,
    roundTarget(start, o),
  );
  const due =
    sessions >= SESSIONS_PER_LONG ||
    (sessions >= EARLY_LONG_AFTER && room >= o.longestLong);
  if (!due) return { short, long: null };
  const long = Math.min(o.longestLong, Math.max(o.shortestLong, room));
  // A long break is never shorter than the short one it replaces
  return { short, long: Math.max(short, Math.round(long)) };
}

/** The break a session earned, of the chosen kind, with the user's adjustment. */
export function chosenBreak(
  offer: BreakOffer,
  kind: BreakKind,
  adjust: number,
): number {
  const base =
    kind === "long" && offer.long !== null ? offer.long : offer.short;
  return Math.max(SHORTEST_BREAK, base + adjust);
}
