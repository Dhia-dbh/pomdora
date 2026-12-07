// ==========================================================
// Focus plans: built-in ones, custom ones, and the v1 migration.
// ==========================================================
import { beforeEach, describe, expect, test, vi } from "vitest";

beforeEach(() => {
  localStorage.clear();
  vi.resetModules(); // each test loads the plans as a fresh visit
});

describe("plans", () => {
  test("Classic is chosen by default", async () => {
    const { plans } = await import("$lib/plans.svelte");
    expect(plans.current).toMatchObject({ focus: 25, longEvery: 4 });
    expect(plans.all.map((p) => p.name)).toEqual(["Classic", "Deep"]);
  });

  test("custom plans can be added, edited and deleted", async () => {
    const { draftPlan, plans } = await import("$lib/plans.svelte");
    const id = plans.add({ ...draftPlan(40), name: "Reading" });
    expect(plans.current).toMatchObject({ id, focus: 40, shortBreak: 8 });

    plans.update({ ...plans.current, longEvery: 3 });
    expect(plans.current.longEvery).toBe(3);

    plans.remove(id);
    expect(plans.current.name).toBe("Classic"); // falls back
  });

  test("a session length saved by v1 becomes a plan", async () => {
    localStorage.setItem("pomdora:session", "35");
    const { plans } = await import("$lib/plans.svelte");
    expect(plans.current).toMatchObject({ name: "35 min", focus: 35 });
    expect(localStorage.getItem("pomdora:session")).toBeNull();
  });

  test("v1's 50 minutes becomes Deep", async () => {
    localStorage.setItem("pomdora:session", "50");
    const { plans } = await import("$lib/plans.svelte");
    expect(plans.current.name).toBe("Deep");
  });

  test("a new plan suggests a fifth of the focus as a break", async () => {
    const { draftPlan } = await import("$lib/plans.svelte");
    expect(draftPlan(90)).toMatchObject({ shortBreak: 18, longBreak: 55 });
    expect(draftPlan(15)).toMatchObject({ shortBreak: 5, longBreak: 15 });
  });
});
