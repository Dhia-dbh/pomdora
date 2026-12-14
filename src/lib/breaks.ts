// ==========================================================
// breaks.ts: the breaks the free timer gives, as pure functions.
// A break is earned: a share of the focus that came before it.
// ==========================================================
import type { BreakKind } from "./timer.svelte";

/** The share of a session given back as a break. */
export const BREAK_SHARE = 0.2;
/** No break is shorter than this, however short the session. */
export const SHORTEST_BREAK = 5;
/** The long break is at least this long. */
export const SHORTEST_LONG_BREAK = 15;

/**
 * The break earned by a free session of `workedMin` minutes.
 *   (60, "short") -> 12   (10, "short") -> 5   (60, "long") -> 15
 */
export function earnedBreak(workedMin: number, kind: BreakKind): number {
  const short = Math.max(SHORTEST_BREAK, Math.round(workedMin * BREAK_SHARE));
  return kind === "long" ? Math.max(SHORTEST_LONG_BREAK, short) : short;
}
