// ==========================================================
// companion.ts: what the companion does, as small pure functions.
// ==========================================================
import type { Flavour } from "./cursor";
import type { Phase } from "./timer.svelte";

/** The animation it plays at home, from the timer's state. */
export function homeMood(
  phase: Phase,
  extensionUsed: number,
  extraLeft: number,
): "idle" | "sit" | "cheer" | "nap" | "nervous" {
  switch (phase) {
    case "idle":
    case "break-done":
      return "idle"; // peeking out of the box
    case "focus":
      // It gets nervous when the extra time is nearly used up
      return extensionUsed > 0 && extraLeft <= 5 ? "nervous" : "sit";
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
  caught: "Caught you! 😄 Back to it, you've got this.",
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
  hello: [
    "Hi! 👋",
    "I believe in you! ✨",
    "One thing at a time. 🍅",
    "You're doing great.",
  ],
};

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

interface Box {
  left: number;
  top: number;
  width: number;
}

/**
 * Picks a spot for a stroll: the top edge of one of the `perches` (cards,
 * buttons...), or the bottom of the screen. Only spots on screen, and
 * not too close to home. Null when there's nowhere to go.
 */
export function pickPerch(
  perches: Box[],
  home: { x: number; y: number },
  screen: { width: number; height: number },
  random: () => number = Math.random,
): { x: number; y: number } | null {
  const MARGIN = 40;
  const spots: { x: number; y: number }[] = perches
    .filter(
      (p) => p.width > 2 * MARGIN && p.top > 80 && p.top < screen.height - 20,
    )
    .map((p) => ({
      x: p.left + MARGIN + random() * (p.width - 2 * MARGIN),
      y: p.top,
    }));
  // The floor
  spots.push({
    x: MARGIN + random() * (screen.width - 2 * MARGIN),
    y: screen.height - 6,
  });
  const far = spots.filter(
    (s) =>
      s.x >= MARGIN &&
      s.x <= screen.width - MARGIN &&
      Math.hypot(s.x - home.x, s.y - home.y) > 120,
  );
  return far.length ? far[Math.floor(random() * far.length)] : null;
}

// ---------- Throwing it: a little physics ----------

/** Where the tomato's feet are, how fast it moves, and its parachute. */
export interface Body {
  x: number;
  y: number;
  vx: number; // px per second
  vy: number; // px per second, down is positive
  chute: boolean;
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
};

/** The screen: where the feet can go. */
export interface World {
  left: number;
  right: number;
  top: number;
  floor: number;
}

/** One small step of flight. `landed`: on the floor, at rest. */
export function stepBody(
  b: Body,
  dt: number,
  world: World,
): { body: Body; landed: boolean } {
  let { x, y, vx, vy, chute } = b;
  // Falling from high up? Out comes the parachute
  if (!chute && vy > 0 && world.floor - y > PHYSICS.chuteAbove) chute = true;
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
  let landed = false;
  if (y >= world.floor) {
    y = world.floor;
    if (!chute && vy > 500) {
      vy = -vy * PHYSICS.floorBounce; // boing
    } else {
      landed = true;
      vx = vy = 0;
      chute = false;
    }
  }
  return { body: { x, y, vx, vy, chute }, landed };
}

/** The speed of a throw, from the last moves of the finger or mouse. */
export function throwSpeed(samples: { x: number; y: number; t: number }[]): {
  vx: number;
  vy: number;
} {
  const recent = samples.filter(
    (s) => s.t >= samples[samples.length - 1].t - 100,
  );
  if (recent.length < 2) return { vx: 0, vy: 0 };
  const a = recent[0];
  const b = recent[recent.length - 1];
  const dt = Math.max(1, b.t - a.t) / 1000;
  const clamp = (v: number) =>
    Math.max(-PHYSICS.maxSpeed, Math.min(PHYSICS.maxSpeed, v));
  return { vx: clamp((b.x - a.x) / dt), vy: clamp((b.y - a.y) / dt) };
}
