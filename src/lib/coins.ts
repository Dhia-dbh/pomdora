// ==========================================================
// coins.ts: how coins are earned, as small pure functions.
// A typical day of 4 × 25 min earns about 33 coins.
// ==========================================================

/** Coins for focus minutes stop here each day (5 h), so sessions that
 *  start themselves can't farm coins. */
export const DAILY_FOCUS_CAP = 60;
export const FINISH_BONUS = 2;
export const FIRST_OF_DAY_BONUS = 5;
export const WELCOME_GIFT = 20;

export const PRICES = {
  freeze: 40,
  pass: 15, // the finish-early pass: wrap up in the last 20 %
} as const;

/** The pass can be used once this much of the planned session is done. */
export const PASS_FROM = 0.8;

/** Streak milestones: [days, coins]. After 30, every 30 days pays 100. */
export const MILESTONES: readonly [number, number][] = [
  [3, 10],
  [7, 25],
  [14, 50],
  [30, 100],
];

/** The coins for reaching a streak length (0 if it isn't a milestone). */
export function milestoneBonus(days: number): number {
  const hit = MILESTONES.find(([d]) => d === days);
  if (hit) return hit[1];
  return days > 30 && days % 30 === 0 ? 100 : 0;
}

/**
 * Whether a session earns the finish bonus: any finished one on a plan,
 * and a free one (no planned length) once it's at least `minimum` long,
 * so starting and stopping can't farm bonuses.
 */
export function earnsFinishBonus(
  session: { plannedMin: number; workedMin: number; outcome: string },
  minimum: number,
): boolean {
  if (session.outcome === "abandoned") return false;
  return session.plannedMin > 0 || session.workedMin >= minimum;
}

/**
 * The coins for one session: 1 per full 5 min worked (within the daily
 * cap), plus bonuses for finishing it, and for the day's first.
 * `bonusMinimum`: how long a free session must be to earn the bonuses.
 */
export function sessionCoins(
  session: {
    plannedMin: number;
    workedMin: number;
    outcome: "full" | "early" | "abandoned";
  },
  today: { focusCoins: number; firstFinished: boolean; bonusMinimum?: number },
): { focus: number; bonus: number } {
  const room = Math.max(0, DAILY_FOCUS_CAP - today.focusCoins);
  const focus = Math.min(Math.floor(session.workedMin / 5), room);
  const finished = earnsFinishBonus(session, today.bonusMinimum ?? 0);
  const bonus =
    (finished ? FINISH_BONUS : 0) +
    (finished && today.firstFinished ? FIRST_OF_DAY_BONUS : 0);
  return { focus, bonus };
}

/**
 * Roughly how many minutes of focus earn `coins`, in sessions of the
 * given length (each one pays its minutes plus the finish bonus).
 *   (7, 25) -> 25   (8, 25) -> 50   (0, 25) -> 0
 */
export function focusToEarn(coins: number, sessionMinutes: number): number {
  if (coins <= 0) return 0;
  const perSession = Math.floor(sessionMinutes / 5) + FINISH_BONUS;
  return Math.ceil(coins / perSession) * sessionMinutes;
}
