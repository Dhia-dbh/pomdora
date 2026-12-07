// ==========================================================
// The companion's moods and movement.
// ==========================================================
import { describe, expect, test } from "vitest";
import { approach, homeMood } from "$lib/companion";

test("its mood follows the timer", () => {
  expect(homeMood("idle", 0, 10)).toBe("idle");
  expect(homeMood("focus", 0, 10)).toBe("sit");
  expect(homeMood("paused", 0, 10)).toBe("sit");
  expect(homeMood("focus-done", 0, 10)).toBe("cheer");
  expect(homeMood("break", 0, 10)).toBe("nap");
  expect(homeMood("break-done", 0, 10)).toBe("idle");
});

test("it gets nervous when the extra time is nearly used up", () => {
  expect(homeMood("focus", 5, 5)).toBe("nervous");
  expect(homeMood("focus", 5, 10)).toBe("sit");
  expect(homeMood("focus", 0, 0)).toBe("sit"); // no extra time taken (90 min)
});

test("it moves towards a point at a limited speed, without overshooting", () => {
  expect(approach({ x: 0, y: 0 }, { x: 30, y: 40 }, 10)).toEqual({
    x: 6,
    y: 8,
  });
  expect(approach({ x: 0, y: 0 }, { x: 3, y: 4 }, 10)).toEqual({ x: 3, y: 4 });
});

test("the nickname goes before the first punctuation", async () => {
  const { withName } = await import("$lib/companion");
  expect(withName("You did it! 🎉", "Sam")).toBe("You did it, Sam! 🎉");
  expect(withName("Hi! 👋", "Sam")).toBe("Hi, Sam! 👋");
  expect(withName("You're doing great.", "Sam")).toBe(
    "You're doing great, Sam.",
  );
  expect(withName("You did it! 🎉", "")).toBe("You did it! 🎉");
});

test("it asks for a nickname once, after a finished session, when it's quiet", async () => {
  const { shouldAskName } = await import("$lib/companion");
  const base = {
    asked: false,
    finishedSessions: 1,
    ringing: false,
    phase: "focus-done" as const,
  };
  expect(shouldAskName(base)).toBe(true);
  expect(shouldAskName({ ...base, asked: true })).toBe(false);
  expect(shouldAskName({ ...base, finishedSessions: 0 })).toBe(false);
  expect(shouldAskName({ ...base, ringing: true })).toBe(false);
  expect(shouldAskName({ ...base, phase: "focus" })).toBe(false);
  expect(shouldAskName({ ...base, phase: "break" })).toBe(true);
});

test("strolls go to the top of a card, or the floor, away from home", async () => {
  const { pickPerch } = await import("$lib/companion");
  const screen = { width: 1280, height: 720 };
  const card = { left: 900, top: 200, width: 300 };
  const always = (n: number) => () => n;
  // random() = 0: the first spot, at the card's left edge (+ margin)
  expect(pickPerch([card], { x: 600, y: 300 }, screen, always(0))).toEqual({
    x: 940,
    y: 200,
  });
  // random() just under 1: the floor
  const floor = pickPerch([card], { x: 600, y: 300 }, screen, always(0.99));
  expect(floor?.y).toBe(714);
  // A card right next to home is skipped, and so are cards off screen
  const near = { left: 560, top: 300, width: 100 };
  const offscreen = { left: 100, top: 900, width: 300 };
  const spot = pickPerch(
    [near, offscreen],
    { x: 600, y: 300 },
    screen,
    always(0),
  );
  expect(spot?.y).toBe(714);
});

describe("throwing it", () => {
  const world = { left: 32, right: 1248, top: 64, floor: 714 };

  async function fly(body: import("$lib/companion").Body, seconds = 12) {
    const { stepBody } = await import("$lib/companion");
    const path = [body];
    for (let t = 0; t < seconds; t += 1 / 60) {
      const { body: next, landed } = stepBody(
        path[path.length - 1],
        1 / 60,
        world,
      );
      path.push(next);
      if (landed) return { path, landed: true };
    }
    return { path, landed: false };
  }

  test("thrown up, it rises, then falls back down and lands", async () => {
    const { path, landed } = await fly({
      x: 600,
      y: 600,
      vx: 0,
      vy: -1200,
      chute: false,
    });
    const highest = Math.min(...path.map((b) => b.y));
    expect(highest).toBeLessThan(300);
    expect(landed).toBe(true);
    expect(path.at(-1)?.y).toBe(world.floor);
  });

  test("from high up, the parachute opens and it floats down gently", async () => {
    const { path } = await fly({ x: 600, y: 100, vx: 0, vy: 0, chute: false });
    expect(path.some((b) => b.chute)).toBe(true);
    const fastest = Math.max(
      ...path
        .filter((b) => b.chute)
        .slice(30)
        .map((b) => b.vy),
    );
    expect(fastest).toBeLessThan(200); // a soft, slow fall
  });

  test("a short drop lands without a parachute", async () => {
    const { path, landed } = await fly({
      x: 600,
      y: 650,
      vx: 0,
      vy: 0,
      chute: false,
    });
    expect(landed).toBe(true);
    expect(path.some((b) => b.chute)).toBe(false);
  });

  test("it bounces off the sides of the screen", async () => {
    const { path } = await fly(
      { x: 1200, y: 600, vx: 2000, vy: -300, chute: false },
      1,
    );
    expect(Math.max(...path.map((b) => b.x))).toBe(world.right);
    expect(path.some((b) => b.vx < 0)).toBe(true);
  });

  test("the throw's speed comes from the last 100 ms of movement", async () => {
    const { throwSpeed } = await import("$lib/companion");
    const samples = [
      { x: 0, y: 0, t: 0 },
      { x: 100, y: 0, t: 200 },
      { x: 200, y: -100, t: 250 },
      { x: 300, y: -200, t: 300 },
    ];
    expect(throwSpeed(samples)).toEqual({ vx: 2000, vy: -2000 }); // 200 px in 0.1 s
    const flick = [
      { x: 0, y: 0, t: 0 },
      { x: 1000, y: 0, t: 100 },
    ];
    expect(throwSpeed(flick).vx).toBe(2600); // capped
    expect(throwSpeed([{ x: 0, y: 0, t: 0 }])).toEqual({ vx: 0, vy: 0 });
  });
});
