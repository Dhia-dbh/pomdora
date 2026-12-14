// ==========================================================
// wallet.svelte.ts: the user's coins, saved in localStorage.
// ==========================================================
import { milestoneBonus, sessionCoins } from "./coins";
import { dayKey } from "./dates";
import type { SessionRecord } from "./history.svelte";
import { notify } from "./notify.svelte";
import { persisted } from "./persisted.svelte";
import { settings } from "./settings.svelte";

interface Purse {
  balance: number;
  day: string; // the day `focusCoins` counts for
  focusCoins: number; // coins from focus minutes that day (capped)
  paid: string[]; // streak milestones already paid, "YYYY-MM-DD:days"
}

const purse = persisted<Purse>("pomdora:wallet", {
  balance: 0,
  day: "",
  focusCoins: 0,
  paid: [],
});

class Wallet {
  /** Bumped on every gain, so the coin can spin. */
  gains = $state(0);

  get balance(): number {
    return purse.current.balance;
  }

  earn(amount: number, why: string): void {
    if (amount <= 0) return;
    purse.current = { ...purse.current, balance: this.balance + amount };
    this.gains++;
    notify(`+${amount} ${amount === 1 ? "coin" : "coins"} · ${why}`);
  }

  /** Pays a price; false (and nothing spent) when there aren't enough. */
  spend(price: number): boolean {
    if (price > this.balance) return false;
    purse.current = { ...purse.current, balance: this.balance - price };
    return true;
  }

  /** Coins for a saved session. `firstFinished`: the day's first one. */
  onSession(record: SessionRecord, firstFinished: boolean): void {
    const today = dayKey();
    const counted = purse.current.day === today ? purse.current.focusCoins : 0;
    const { focus, bonus } = sessionCoins(record, {
      focusCoins: counted,
      firstFinished,
      bonusMinimum: settings.current.streakMinimum,
    });
    purse.current = {
      ...purse.current,
      day: today,
      focusCoins: counted + focus,
    };
    const why =
      record.outcome === "abandoned"
        ? "every minute counts"
        : firstFinished
          ? "first session today!"
          : "session done";
    this.earn(focus + bonus, why);
  }

  /** Coins for a streak milestone, once per milestone reached. */
  onStreak(days: number): void {
    const bonus = milestoneBonus(days);
    const key = `${dayKey()}:${days}`;
    if (!bonus || purse.current.paid.includes(key)) return;
    purse.current = { ...purse.current, paid: [...purse.current.paid, key] };
    this.earn(bonus, `${days}-day streak! 🔥`);
  }
}

export const wallet = new Wallet();
