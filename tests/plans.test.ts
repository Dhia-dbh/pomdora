// ==========================================================
// Focus plans: built-in ones, custom ones, and the v1 migration.
// ==========================================================
import { beforeEach, describe, expect, test, vi } from "vitest";

beforeEach(() => {
  localStorage.clear();
  vi.resetModules(); // each test loads the plans as a fresh visit
});

describe("plans", () => {
  test("Adaptive is chosen by default", async () => {
    const { plans } = await import("$lib/plans.svelte");
    expect(plans.current).toMatchObject({ id: "free", free: true });
    expect(plans.all.map((p) => p.name)).toEqual(["Adaptive", "Classic", "Deep"]);
  });

  test("everyone is moved to Free once, then their choice sticks", async () => {
    localStorage.setItem("pomdora:plan", JSON.stringify("deep"));
    const first = await import("$lib/plans.svelte");
    expect(first.plans.current.id).toBe("free");

    first.plans.select("classic");
    vi.resetModules(); // the next visit
    const next = await import("$lib/plans.svelte");
    expect(next.plans.current.id).toBe("classic");
  });

  test("custom plans can be added, edited and deleted", async () => {
    const { draftPlan, plans } = await import("$lib/plans.svelte");
    const id = plans.add({ ...draftPlan(40), name: "Reading" });
    expect(plans.current).toMatchObject({ id, focus: 40, shortBreak: 8 });

    plans.update({ ...plans.current, longEvery: 3 });
    expect(plans.current.longEvery).toBe(3);

    plans.remove(id);
    expect(plans.current.name).toBe("Adaptive"); // falls back
  });

  test("a session length saved by v1 becomes a plan", async () => {
    localStorage.setItem("pomdora:session", "35");
    const { plans } = await import("$lib/plans.svelte");
    expect(plans.custom).toMatchObject([{ name: "35 min", focus: 35 }]);
    expect(plans.current.id).toBe("free"); // then everyone moved to Free
    expect(localStorage.getItem("pomdora:session")).toBeNull();
  });

  test("v1's 50 minutes adds no plan: it's Deep", async () => {
    localStorage.setItem("pomdora:session", "50");
    const { plans } = await import("$lib/plans.svelte");
    expect(plans.custom).toEqual([]);
  });

  test("a new plan suggests a fifth of the focus as a break", async () => {
    const { draftPlan } = await import("$lib/plans.svelte");
    expect(draftPlan(90)).toMatchObject({ shortBreak: 18, longBreak: 55 });
    expect(draftPlan(15)).toMatchObject({ shortBreak: 5, longBreak: 15 });
  });
});
