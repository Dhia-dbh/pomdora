// ==========================================================
// Coins: earning rules, and the wallet.
// ==========================================================
import { beforeEach, describe, expect, test, vi } from "vitest";
import { DAILY_FOCUS_CAP, milestoneBonus, sessionCoins } from "$lib/coins";

describe("earning", () => {
  test("1 coin per full 5 minutes, +2 for finishing, +5 for the day's first", () => {
    expect(
      sessionCoins(
        { plannedMin: 25, workedMin: 25, outcome: "full" },
        { focusCoins: 0, firstFinished: true },
      ),
    ).toEqual({
      focus: 5,
      bonus: 7,
    });
    expect(
      sessionCoins(
        { plannedMin: 25, workedMin: 34, outcome: "early" },
        { focusCoins: 0, firstFinished: false },
      ),
    ).toEqual({
      focus: 6,
      bonus: 2,
    });
  });

  test("a stopped session still earns its minutes, without bonuses", () => {
    expect(
      sessionCoins(
        { plannedMin: 25, workedMin: 12, outcome: "abandoned" },
        { focusCoins: 0, firstFinished: false },
      ),
    ).toEqual({
      focus: 2,
      bonus: 0,
    });
  });

  test("coins from minutes stop at the daily cap", () => {
    const today = { focusCoins: DAILY_FOCUS_CAP - 3, firstFinished: false };
    expect(
      sessionCoins({ plannedMin: 25, workedMin: 50, outcome: "full" }, today)
        .focus,
    ).toBe(3);
    expect(
      sessionCoins(
        { plannedMin: 25, workedMin: 50, outcome: "full" },
        { ...today, focusCoins: 70 },
      ).focus,
    ).toBe(0);
  });

  test("a typical day of 4 × 25 min earns about 33 coins", () => {
    let total = 0;
    let focusCoins = 0;
    for (let i = 0; i < 4; i++) {
      const c = sessionCoins(
        { plannedMin: 25, workedMin: 25, outcome: "full" },
        { focusCoins, firstFinished: i === 0 },
      );
      focusCoins += c.focus;
      total += c.focus + c.bonus;
    }
    expect(total).toBe(33);
  });

  test("streak milestones", () => {
    expect([2, 3, 7, 14, 30, 45, 60, 90].map(milestoneBonus)).toEqual([
      0, 10, 25, 50, 100, 0, 100, 100,
    ]);
  });
});

describe("wallet", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  test("spending needs enough coins", async () => {
    const { wallet } = await import("$lib/wallet.svelte");
    wallet.earn(20, "test");
    expect(wallet.spend(40)).toBe(false);
    expect(wallet.balance).toBe(20);
    expect(wallet.spend(15)).toBe(true);
    expect(wallet.balance).toBe(5);
  });

  test("a milestone pays once", async () => {
    const { wallet } = await import("$lib/wallet.svelte");
    wallet.onStreak(3);
    wallet.onStreak(3);
    expect(wallet.balance).toBe(10);
  });
});

test("the focus time still needed for a price, in whole sessions", async () => {
  const { focusToEarn } = await import("$lib/coins");
  expect(focusToEarn(0, 25)).toBe(0);
  expect(focusToEarn(7, 25)).toBe(25); // one session pays 5 + 2
  expect(focusToEarn(8, 25)).toBe(50);
  expect(focusToEarn(40, 50)).toBe(200); // 12 per 50-min session: 4 sessions
});

describe("free sessions", () => {
  test("earn the finish bonus only from the minimum length", async () => {
    const { earnsFinishBonus } = await import("$lib/coins");
    const free = (workedMin: number) => ({
      plannedMin: 0,
      workedMin,
      outcome: "full",
    });
    expect(earnsFinishBonus(free(24), 25)).toBe(false);
    expect(earnsFinishBonus(free(25), 25)).toBe(true);
    // A plan's session earns it whatever its length
    expect(earnsFinishBonus({ ...free(10), plannedMin: 25 }, 25)).toBe(true);
    expect(earnsFinishBonus({ ...free(40), outcome: "abandoned" }, 25)).toBe(
      false,
    );
  });
});
