// ==========================================================
// plans.svelte.ts: focus plans (focus length, breaks, long-break rhythm).
// Three are built in (Free, the default, counts up); users can add their own.
// ==========================================================
import { persisted } from "./persisted.svelte";

export interface Plan {
  id: string;
  name: string;
  focus: number; // minutes
  shortBreak: number;
  longBreak: number;
  longEvery: number; // a long break after every Nth session
  free?: boolean; // counts up: focus as long as you like, earn the break
}

export const BUILT_IN_PLANS: readonly Plan[] = [
  {
    id: "free",
    name: "Adaptive",
    focus: 0, // no set length: the timer counts up
    shortBreak: 5, // the shortest break; the real one is earned (breaks.ts)
    longBreak: 15,
    longEvery: 4,
    free: true,
  },
  {
    id: "classic",
    name: "Classic",
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
    longEvery: 4,
  },
  {
    id: "deep",
    name: "Deep",
    focus: 50,
    shortBreak: 10,
    longBreak: 30,
    longEvery: 4,
  },
];

/** What a custom plan can be set to: [min, max, step]. */
export const PLAN_LIMITS = {
  focus: [15, 90, 5],
  shortBreak: [3, 30, 1],
  longBreak: [5, 60, 5],
  longEvery: [2, 8, 1],
} as const satisfies Record<string, readonly [number, number, number]>;

export const NAME_MAX = 24;

/** A sensible new plan for a focus length: a fifth of it as a break. */
export function draftPlan(focus = 30): Omit<Plan, "id"> {
  const shortBreak = Math.max(5, Math.round(focus / 5));
  return {
    name: `${focus} min`,
    focus,
    shortBreak,
    longBreak: Math.min(60, Math.round((shortBreak * 3) / 5) * 5),
    longEvery: 4,
  };
}

const custom = persisted<Plan[]>("pomdora:plans", []);
const selected = persisted("pomdora:plan", "free");

class Plans {
  get all(): Plan[] {
    return [...BUILT_IN_PLANS, ...custom.current];
  }

  get custom(): Plan[] {
    return custom.current;
  }

  /** The chosen plan (Free if it was deleted). */
  get current(): Plan {
    return this.all.find((p) => p.id === selected.current) ?? BUILT_IN_PLANS[0];
  }

  select(id: string): void {
    selected.current = id;
  }

  /** Adds a plan, selects it and returns its id. */
  add(plan: Omit<Plan, "id">): string {
    const id = `custom-${Date.now().toString(36)}`;
    custom.current = [...custom.current, { ...plan, id }];
    this.select(id);
    return id;
  }

  update(plan: Plan): void {
    custom.current = custom.current.map((p) => (p.id === plan.id ? plan : p));
  }

  remove(id: string): void {
    custom.current = custom.current.filter((p) => p.id !== id);
  }
}

export const plans = new Plans();

// v1 saved only a session length. Turn it into the matching plan, once.
try {
  const old = Number(localStorage.getItem("pomdora:session"));
  localStorage.removeItem("pomdora:session");
  if (old === 50) plans.select("deep");
  else if (old && old !== 25) plans.add(draftPlan(old));
} catch {
  // storage blocked: start with Classic
}

// Free became the default: everyone is moved to it once. Their own plans
// stay, one click away.
const movedToFree = persisted("pomdora:moved-to-free", false);
if (!movedToFree.current) {
  plans.select("free");
  movedToFree.current = true;
}
