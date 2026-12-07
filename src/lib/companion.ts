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
