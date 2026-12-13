// ==========================================================
// companion.ts: what the companion does, as small pure functions.
// ==========================================================
import type { Flavour } from "./cursor";
import type { Phase } from "./timer.svelte";

/** The animation it plays at home, from the timer's state. */
export function homeMood(phase: Phase): "idle" | "sit" | "cheer" | "nap" {
  switch (phase) {
    case "idle":
    case "break-done":
      return "idle"; // peeking out of the box
    case "focus":
    case "paused":
      return "sit";
    case "focus-done":
      return "cheer";
    case "break":
      return "nap";
  }
}

/** Each flavour tastes different. */
export const FLAVOUR_REACTIONS: Record<Flavour, string> = {
  classic: "Crunchy! 😋",
  strawberry: "Mmm, strawberry! 🍓",
  mint: "Brr, minty! 😖 …but tasty.",
  blueberry: "Blueberry! My favourite! 💙",
  chocolate: "CHOCOLATE! ❤️",
  golden: "Is this… real gold?! ✨",
};

export const SAYINGS = {
  // Back to the tab in the middle of focus: a bite, and a friendly nudge
  caught: [
    "Caught you! 😄 Back to focus, I'll call you when it's time.",
    "Nom! That's for peeking. 😋 Focus, and I'll ring when you're done.",
    "Gotcha! 🍅 Stay with your work, I'll call you for the break.",
  ],
  // A bite during a session is kept until focus heals it
  keep: [
    "I'll keep this bite till you focus it back! 😋",
    "Focus, and your cursor grows back. Promise! 🌱",
  ],
  safe: "Safe! Good choice. Let's focus. 🍅",
  tooFast: "Phew, you're fast! 😮‍💨",
  lick: "Still tasting that last bite… 😋",
  done: [
    "You did it! 🎉",
    "Look at you go! 🌱",
    "A whole session. Proud of you! 🍅",
  ],
  landed: [
    "Wheee! 🪂",
    "Safe and sound!",
    "Again! Again! 😄",
    "What a view up there!",
  ],
  chew: ["Nom, nom, nom…", "*crunch crunch*", "Mmm… 😋"],
  home: ["Home sweet home! 📦", "Bullseye! 🎯", "Right back in my box!"],
  // The page moved under a jump: knocked off balance, dizzy, then a jetpack
  gust: ["Whoa, windy! 🌬️", "Who opened a window?!", "Wooaah!"],
  dizzy: ["Seeing stars… 💫", "The room is spinning…", "Wobble, wobble… 😵‍💫"],
  jet: "Jetpack, go! 🚀",
  jetHome: ["Smooth landing! 😎", "Nailed it! 🚀", "Home, by air mail!"],
  hello: [
    "Hi! 👋",
    "I believe in you! ✨",
    "One thing at a time. 🍅",
    "You're doing great.",
  ],
};

/** The toasts after a bite: they stay put, unlike a speech bubble. */
export const BITE_TOASTS = {
  // The first bite ever: how to get the cursor back
  hint: "Your cursor got bitten! 🍅 It grows back as you focus, or press “Patch me” 🩹 at the top.",
  // Back to the tab mid-focus: why, every time, in one line
  peeked:
    "Your cursor got bitten for peeking at other tabs during focus 🍅 Stay on your work and it grows back.",
  // ...and the first time, with the hint folded in (one toast, not two)
  peekedFirst:
    "Your cursor got bitten for peeking at other tabs during focus 🍅 It grows back as you focus, or press “Patch me” 🩹 at the top.",
};

/**
 * The toast after a bite, or null: why, every time you're caught peeking,
 * and how it heals, the first time only (`first`).
 */
export function biteToast(peeked: boolean, first: boolean): string | null {
  if (peeked) return first ? BITE_TOASTS.peekedFirst : BITE_TOASTS.peeked;
  return first ? BITE_TOASTS.hint : null;
}

/** Moves `from` towards `to` by at most `step` px. */
export function approach(
  from: { x: number; y: number },
  to: { x: number; y: number },
  step: number,
): { x: number; y: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= step) return { ...to };
  return { x: from.x + (dx / dist) * step, y: from.y + (dy / dist) * step };
}

/** Hats for the companion, sold in the shop. */
export const HATS = {
  party: { name: "Party hat", price: 80 },
  beanie: { name: "Beanie", price: 100 },
  flowers: { name: "Flower crown", price: 120 },
  crown: { name: "Little crown", price: 150 },
} as const;

/** Colours for Pandora's box. Wood is free. */
export const BOXES = {
  wood: { name: "Wooden box", price: 0 },
  sea: { name: "Sea box", price: 200 },
  night: { name: "Starry box", price: 250 },
  gold: { name: "Golden box", price: 400 },
} as const;

export type HatId = keyof typeof HATS;
export type BoxId = keyof typeof BOXES;

export const NICKNAME_MAX = 24;

/** "You did it! 🎉" + "Sam" -> "You did it, Sam! 🎉" (name before the first ! . or ?). */
export function withName(line: string, name: string): string {
  if (!name) return line;
  const at = line.search(/[!.?]/);
  return at < 0
    ? `${line}, ${name}`
    : `${line.slice(0, at)}, ${name}${line.slice(at)}`;
}

/**
 * When to ask for a nickname: once, after the first finished session,
 * when the alarm has gone quiet.
 */
export function shouldAskName(o: {
  asked: boolean;
  finishedSessions: number;
  ringing: boolean;
  phase: Phase;
}): boolean {
  return (
    !o.asked &&
    o.finishedSessions > 0 &&
    !o.ringing &&
    o.phase !== "focus" &&
    o.phase !== "paused"
  );
}

// ---------- Surfaces: what it can stand on ----------

/**
 * Something the tomato can stand on: the top edge of a card, the top of
 * the clock, its box, or the floor. Its feet go from `left` to `right`.
 * Surfaces are one-way, like in a platform game: it lands on them from
 * above, and passes through them on the way up.
 */
export interface Surface {
  left: number;
  right: number;
  top: number; // the height of a flat surface
  /** A round top (the clock): the circle it stands on. */
  round?: { x: number; y: number; r: number };
  home?: boolean; // its box: landing here puts it back in
  gentle?: boolean; // the side column: only a soft drop or a parachute lands
}

/** Its feet stay this far from the ends of a surface. */
const EDGE = 20;
/** On a round top, only the gentle part near the top (share of the radius). */
const ROUND_CAP = 0.6;
/** A surface just above its feet still catches it (a drop, not a fall through). */
const CATCH_BELOW = 8;

/** The surface on top of an element's box. `round`: the top of a circle. */
export function surfaceOf(
  rect: { left: number; top: number; width: number; height: number },
  round = false,
): Surface {
  if (round) {
    const r = rect.width / 2;
    const c = { x: rect.left + r, y: rect.top + rect.height / 2, r };
    return {
      left: c.x - r * ROUND_CAP,
      right: c.x + r * ROUND_CAP,
      top: rect.top,
      round: c,
    };
  }
  return {
    left: rect.left + EDGE,
    right: rect.left + rect.width - EDGE,
    top: rect.top,
  };
}

/** Where the feet are on a surface at `x` (screen y). */
export function surfaceY(s: Surface, x: number): number {
  if (!s.round) return s.top;
  const { x: cx, y: cy, r } = s.round;
  const dx = Math.min(r, Math.abs(x - cx));
  return cy - Math.sqrt(r * r - dx * dx);
}

const isOver = (s: Surface, x: number) => x >= s.left && x <= s.right;
const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
const same = (a: Surface, b: Surface) =>
  a.left === b.left && a.right === b.right && a.top === b.top;

/** The surface it would land on, dropped from (x, y): the first one under it. */
export function surfaceBelow(
  surfaces: Surface[],
  x: number,
  y: number,
): Surface | null {
  let best: Surface | null = null;
  for (const s of surfaces) {
    if (!isOver(s, x)) continue;
    const top = surfaceY(s, x);
    if (top >= y - CATCH_BELOW && (!best || top < surfaceY(best, x))) {
      best = s;
    }
  }
  return best;
}

/**
 * Picks a spot for a stroll: somewhere on a surface (a card, the clock,
 * the floor), not too close to home. Null when there's nowhere to go.
 */
export function pickPerch(
  surfaces: Surface[],
  home: { x: number; y: number },
  random: () => number = Math.random,
): { on: Surface; x: number } | null {
  const spots = surfaces
    .filter((s) => !s.home)
    .map((on) => ({ on, x: on.left + random() * (on.right - on.left) }))
    .filter(
      ({ on, x }) => Math.hypot(x - home.x, surfaceY(on, x) - home.y) > 120,
    );
  return spots.length ? spots[Math.floor(random() * spots.length)] : null;
}

// ---------- Getting around: walking along surfaces, jumping between them ----------

/** One step of a trip: walk along the surface to `walk`, or jump onto another. */
export type Leg =
  { walk: number } | { jump: { x: number; y: number }; onto: Surface };

export const MOVES = {
  rise: 400, // the highest it can jump up, px
  reach: 480, // the farthest it can jump sideways, px
  gap: 28, // it takes off this far beside a surface above it
  lift: 28, // every jump goes at least this much above its higher end
};

/** Every way to jump from `a` to `b` (take-off and landing x), within reach. */
function hopWays(
  a: Surface,
  b: Surface,
  x: number,
  any = false,
): { from: number; to: number }[] {
  const ways: [number, number][] = [];
  if (b.left > a.right) {
    ways.push([a.right, b.left]); // b is on the right: from the right end
  } else if (b.right < a.left) {
    ways.push([a.left, b.right]);
  } else {
    // One above the other
    const lo = Math.max(a.left, b.left);
    const hi = Math.min(a.right, b.right);
    const mid = clamp(x, lo, hi);
    if (surfaceY(b, mid) < surfaceY(a, mid)) {
      // b is higher: take off just beside it, and land on its end
      if (b.left - MOVES.gap >= a.left) ways.push([b.left - MOVES.gap, b.left]);
      if (b.right + MOVES.gap <= a.right) {
        ways.push([b.right + MOVES.gap, b.right]);
      }
    } else {
      // b is lower: walk off an end of a
      if (a.left - MOVES.gap >= b.left) ways.push([a.left, a.left - MOVES.gap]);
      if (a.right + MOVES.gap <= b.right) {
        ways.push([a.right, a.right + MOVES.gap]);
      }
    }
    if (ways.length === 0) ways.push([mid, mid]); // straight up, or down
  }
  return ways
    .map(([from, to]) => ({ from, to }))
    .filter(
      ({ from, to }) =>
        any ||
        (surfaceY(a, from) - surfaceY(b, to) <= MOVES.rise &&
          Math.abs(to - from) <= MOVES.reach),
    );
}

/** The jump from `a` to `b` with the least walking, or null if out of reach. */
function hop(
  a: Surface,
  b: Surface,
  x: number,
  goal: number,
  any = false,
): { from: number; to: number } | null {
  const walking = (w: { from: number; to: number }) =>
    Math.abs(x - w.from) + Math.abs(w.to - goal);
  const ways = hopWays(a, b, x, any);
  if (ways.length === 0) return null;
  return ways.reduce((best, w) => (walking(w) < walking(best) ? w : best));
}

type Step = { on: Surface; x: number; legs: Leg[] };

/** The last walk, to where it's going on the goal surface. */
const arrive = (s: Step, end: number): Leg[] =>
  s.x === end ? s.legs : [...s.legs, { walk: end }];

/** A walk to the take-off point (if it isn't there), then the jump. */
const jump = (s: Step, b: Surface, j: { from: number; to: number }): Step => ({
  on: b,
  x: j.to,
  legs: [
    ...s.legs,
    ...(j.from === s.x ? [] : [{ walk: j.from }]),
    { jump: { x: j.to, y: surfaceY(b, j.to) }, onto: b },
  ],
});

const jumps = (legs: Leg[]) => legs.filter((l) => "jump" in l).length;

/**
 * The way from one spot to another: walks along surfaces and jumps between
 * them, with as few jumps as possible. When no chain of jumps gets there,
 * it walks to the best spot and makes one big jump.
 */
export function route(
  start: { on: Surface; x: number },
  end: { on: Surface; x: number },
  surfaces: Surface[],
): Leg[] {
  const queue: Step[] = [{ ...start, legs: [] }];
  const seen = [start.on];
  while (queue.length > 0) {
    const step = queue.shift()!;
    if (same(step.on, end.on)) return arrive(step, end.x);
    for (const b of [end.on, ...surfaces]) {
      if (seen.some((s) => same(s, b))) continue;
      const j = hop(step.on, b, step.x, end.x);
      if (!j) continue;
      seen.push(b);
      queue.push(jump(step, b, j));
    }
  }
  // Nowhere to step: one big jump
  const first: Step = { ...start, legs: [] };
  return arrive(
    jump(first, end.on, hop(start.on, end.on, start.x, end.x, true)!),
    end.x,
  );
}

/**
 * Many ways from one spot to another: every chain of jumps within reach,
 * from either end of each surface, with at most `extra` jumps more than
 * the shortest. For variety: card by card, skipping one, round the other
 * side. Empty when no chain gets there (`route` then makes a big jump).
 */
export function routes(
  start: { on: Surface; x: number },
  end: { on: Surface; x: number },
  surfaces: Surface[],
  extra = 2,
  most = 40,
): Leg[][] {
  const fewest = jumps(route(start, end, surfaces));
  const found: Leg[][] = [];
  let budget = 5000; // steps to look at, at most: it stays quick
  const visit = (step: Step, seen: Surface[]): void => {
    if (found.length >= most || --budget < 0) return;
    if (same(step.on, end.on)) {
      found.push(arrive(step, end.x));
      return;
    }
    if (jumps(step.legs) >= fewest + extra) return;
    for (const b of [end.on, ...surfaces]) {
      if (seen.some((s) => same(s, b))) continue;
      for (const j of hopWays(step.on, b, step.x)) {
        visit(jump(step, b, j), [...seen, b]);
      }
    }
  };
  visit({ ...start, legs: [] }, [start.on]);
  return found;
}

/** One of the ways, at random; the shortest one if there's no other. */
export function pickRoute(
  start: { on: Surface; x: number },
  end: { on: Surface; x: number },
  surfaces: Surface[],
  random: () => number = Math.random,
): Leg[] {
  const ways = routes(start, end, surfaces);
  if (ways.length === 0) return route(start, end, surfaces);
  return ways[Math.floor(random() * ways.length)];
}

/**
 * A jump from `a` to `b`: up in an arc and down onto `b`, under gravity.
 * Longer jumps go higher. `time` is how long it's in the air, in seconds.
 */
export function jumpArc(
  a: { x: number; y: number },
  b: { x: number; y: number },
): { vx: number; vy: number; time: number } {
  const g = PHYSICS.gravity;
  const top = Math.min(a.y, b.y) - MOVES.lift - Math.abs(b.x - a.x) * 0.2;
  const up = Math.sqrt((2 * (a.y - top)) / g);
  const down = Math.sqrt((2 * (b.y - top)) / g);
  const time = up + down;
  return { vx: (b.x - a.x) / time, vy: -g * up, time };
}

/** Where a jump from `a` is after `t` seconds. */
export function jumpAt(
  a: { x: number; y: number },
  arc: { vx: number; vy: number },
  t: number,
): { x: number; y: number } {
  return {
    x: a.x + arc.vx * t,
    y: a.y + arc.vy * t + (PHYSICS.gravity * t * t) / 2,
  };
}

// ---------- Throwing it: a little physics ----------

/** Where the tomato's feet are, how fast it moves, and its parachute. */
export interface Body {
  x: number;
  y: number;
  vx: number; // px per second
  vy: number; // px per second, down is positive
  chute: boolean;
  thrown?: boolean; // let go at speed (not a soft drop)
}

export const PHYSICS = {
  gravity: 1800, // px/s²
  airDrag: 0.35, // share of the sideways speed lost per second
  bounce: 0.5, // walls and ceiling give back half the speed
  chuteAbove: 150, // the parachute opens when falling from higher than this
  chuteSpeed: 110, // falling speed under the parachute
  chuteDrag: 4, // how quickly the parachute slows it down
  floorBounce: 0.3, // a hard landing without parachute bounces a bit
  maxSpeed: 2600, // no faster than this (a hard flick)
  softDrop: 400, // let go slower than this: a soft drop, not a throw
};

/** Let go at this speed: thrown, or just a soft drop? */
export function isThrow(v: { vx: number; vy: number }): boolean {
  return Math.hypot(v.vx, v.vy) >= PHYSICS.softDrop;
}

/** The screen: where the feet can go, and what they can land on. */
export interface World {
  left: number;
  right: number;
  top: number;
  floor: number;
  surfaces?: Surface[];
}

/**
 * One small step of flight. `landed`: at rest, on the surface `on`
 * (null: the floor).
 */
export function stepBody(
  b: Body,
  dt: number,
  world: World,
  canChute = true, // false: knocked off balance, it just tumbles down
): { body: Body; landed: boolean; on: Surface | null } {
  let { x, y, vx, vy, chute } = b;
  const surfaces = world.surfaces ?? [];
  // Falling from high up? Out comes the parachute
  const below = surfaceBelow(surfaces, x, y);
  const ground = below ? surfaceY(below, x) : world.floor;
  if (canChute && !chute && vy > 0 && ground - y > PHYSICS.chuteAbove) {
    chute = true;
  }
  if (chute) {
    const slow = Math.min(1, PHYSICS.chuteDrag * dt);
    vy += (PHYSICS.chuteSpeed - vy) * slow;
    vx -= vx * slow;
  } else {
    vy += PHYSICS.gravity * dt;
    vx -= vx * PHYSICS.airDrag * dt;
  }
  x += vx * dt;
  y += vy * dt;
  // The edges of the screen
  if (x < world.left || x > world.right) {
    x = Math.min(world.right, Math.max(world.left, x));
    vx = -vx * PHYSICS.bounce;
  }
  if (y < world.top) {
    y = world.top;
    vy = Math.abs(vy) * PHYSICS.bounce;
  }
  // The ground: a surface it came down onto from above, or the floor
  let floor = world.floor;
  let on: Surface | null = null;
  if (vy > 0) {
    for (const s of surfaces) {
      if (!isOver(s, x)) continue;
      // Thrown hard, it flies past the side column: only a soft drop, or
      // a parachute that has slowed it down, lands there
      const floating = chute && vy <= PHYSICS.chuteSpeed * 2;
      if (s.gentle && b.thrown && !floating) continue;
      const top = surfaceY(s, x);
      const wasAbove = b.y <= surfaceY(s, b.x) + CATCH_BELOW;
      if (wasAbove && y >= top && top < floor) {
        floor = top;
        on = s;
      }
    }
  }
  let landed = false;
  if (y >= floor) {
    y = floor;
    if (!chute && vy > 500) {
      vy = -vy * PHYSICS.floorBounce; // boing
    } else {
      landed = true;
      vx = vy = 0;
      chute = false;
    }
  }
  const next = { ...b, x, y, vx, vy, chute };
  return { body: next, landed, on: landed ? on : null };
}

/** The jetpack flies this far above the box, then straight down into it. */
export const JET_ABOVE = 60;

/**
 * One step of the jetpack flight home, at most `step` px: up to a point
 * above the box (never lower than it already is), then down into it.
 * `home` is where the box is now, so a page that moves is no problem.
 */
export function jetToward(
  from: { x: number; y: number },
  home: { x: number; y: number },
  step: number,
): { x: number; y: number } {
  // Not over the box yet (or under it): first up above it
  const above = Math.abs(home.x - from.x) > 2 || from.y > home.y;
  const aim = above
    ? { x: home.x, y: Math.min(from.y, home.y - JET_ABOVE) }
    : home;
  return approach(from, aim, step);
}

/**
 * The speed of a throw, from the moves of the finger or mouse in the last
 * 100 ms before letting go (at `at`). Held still, then let go: a drop.
 */
export function throwSpeed(
  samples: { x: number; y: number; t: number }[],
  at = samples[samples.length - 1].t,
): { vx: number; vy: number } {
  const recent = samples.filter((s) => s.t >= at - 100);
  if (recent.length < 2) return { vx: 0, vy: 0 };
  const a = recent[0];
  const b = recent[recent.length - 1];
  const dt = Math.max(1, b.t - a.t) / 1000;
  const cap = (v: number) => clamp(v, -PHYSICS.maxSpeed, PHYSICS.maxSpeed);
  return { vx: cap((b.x - a.x) / dt), vy: cap((b.y - a.y) / dt) };
}

// ---------- Eating: the bitten piece and the crumbs ----------

/**
 * Points along a flight from (0, 0) at speed `v`, under gravity `g`:
 * `steps` + 1 points, evenly spaced in time over `time` seconds.
 */
export function flightPath(
  v: { vx: number; vy: number },
  time: number,
  steps = 12,
  g = PHYSICS.gravity,
): { x: number; y: number }[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (time * i) / steps;
    return { x: v.vx * t, y: v.vy * t + (g * t * t) / 2 };
  });
}

/** Crumbs flying out of its mouth: a little spray, upwards and outwards. */
export function crumbBurst(
  count: number,
  random: () => number = Math.random,
): { vx: number; vy: number }[] {
  return Array.from({ length: count }, () => ({
    vx: (random() - 0.5) * 320,
    vy: -(80 + random() * 220),
  }));
}
