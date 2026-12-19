// ==========================================================
// streak.svelte.ts: the streak and its freezes, saved in localStorage.
// The rules themselves live in streak.ts.
// ==========================================================
import { dayKey } from "./dates";
import { history, type SessionRecord } from "./history.svelte";
import { toasts } from "./notify.svelte";
import { persisted } from "./persisted.svelte";
import { settings } from "./settings.svelte";
import {
  MAX_FREEZES,
  applyFreezes,
  bestStreak,
  streakLength,
  type StreakState,
} from "./streak";

/** New users start with one freeze. */
const saved = persisted<StreakState>("pomdora:streak", {
  days: [],
  frozen: [],
  freezes: 1,
});
const checkedOn = persisted("pomdora:streak-checked", "");

/**
 * A session keeps the streak when it was finished and long enough: its
 * plan's length, or for a free session (no plan length) the time worked.
 */
export function keepsStreak(record: SessionRecord, minimum: number): boolean {
  const length = record.plannedMin || record.workedMin;
  return record.outcome !== "abandoned" && length >= minimum;
}

class Streak {
  /** A kind word after freezes were spent or the streak started fresh. */
  notice = $state("");

  get length(): number {
    return streakLength(saved.current, dayKey());
  }
  get best(): number {
    return bestStreak(saved.current);
  }
  get freezes(): number {
    return saved.current.freezes;
  }
  get todayCounts(): boolean {
    return this.counts(dayKey());
  }
  /** A long enough session was finished that day. */
  counts(day: string): boolean {
    return saved.current.days.includes(day);
  }
  isFrozen(day: string): boolean {
    return saved.current.frozen.includes(day);
  }

  /** Called for every saved session: a long enough one counts for its day. */
  note(record: SessionRecord): void {
    const day = dayKey(record.start);
    const { days } = saved.current;
    if (!keepsStreak(record, settings.current.streakMinimum)) return;
    if (!days.includes(day))
      saved.current = { ...saved.current, days: [...days, day] };
  }

  /** Adds a freeze (from the shop). False when the hands are full. */
  addFreeze(): boolean {
    if (this.freezes >= MAX_FREEZES) return false;
    saved.current = { ...saved.current, freezes: this.freezes + 1 };
    return true;
  }

  /** Once a day (on opening the app, or after midnight): cover missed days. */
  check(today = dayKey()): void {
    if (checkedOn.current === today) return;
    checkedOn.current = today;
    const { state, spent, freshStart } = applyFreezes(saved.current, today);
    if (spent > 0) {
      saved.current = state;
      this.notice =
        spent === 1
          ? "I kept your streak warm while you were away. 🧊"
          : `I kept your streak warm for ${spent} days. 🧊`;
    } else if (freshStart) {
      this.notice = "A fresh start. Let's go! 🌱";
    }
  }

  /** Counts the days already in the history (sessions saved before streaks). */
  #seed(): void {
    if (saved.current.days.length > 0) return;
    for (const record of history.sessions) this.note(record);
  }

  /** Loads the history, then checks the streak. */
  async init(): Promise<void> {
    await history.ready;
    this.#seed();
    this.check();
  }
}

export const streak = new Streak();

/**
 * Shows the streak's kind word as a toast, once, then lets it go.
 * Call it while a component starts (it sets up an effect).
 */
export function showStreakNotices(): void {
  $effect(() => {
    const notice = streak.notice;
    if (!notice) return;
    toasts.show(notice, 8000);
    streak.notice = "";
  });
}
