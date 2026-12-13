// ==========================================================
// The companion's moods and movement.
// ==========================================================
import { describe, expect, test } from "vitest";
import { approach, homeMood } from "$lib/companion";

test("its mood follows the timer", () => {
  expect(homeMood("idle")).toBe("idle");
  expect(homeMood("focus")).toBe("sit");
  expect(homeMood("paused")).toBe("sit");
  expect(homeMood("focus-done")).toBe("cheer");
  expect(homeMood("break")).toBe("nap");
  expect(homeMood("break-done")).toBe("idle");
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

describe("surfaces", () => {
  const card = { left: 900, right: 1180, top: 200 };
  const floor = { left: 32, right: 1248, top: 714 };

  test("a card's surface is its top edge; the clock's is the top of its circle", async () => {
    const { surfaceOf, surfaceY } = await import("$lib/companion");
    const flat = surfaceOf({ left: 880, top: 200, width: 320, height: 100 });
    expect(flat).toEqual(card); // its feet keep away from the ends
    const clock = surfaceOf(
      { left: 500, top: 100, width: 200, height: 200 },
      true,
    );
    expect(surfaceY(clock, 600)).toBe(100); // the very top
    expect(surfaceY(clock, 660)).toBeCloseTo(120); // lower on the side
    expect(clock.right).toBe(660); // only the gentle part near the top
  });

  test("dropped, it lands on the first surface under it", async () => {
    const { surfaceBelow } = await import("$lib/companion");
    expect(surfaceBelow([card, floor], 1000, 100)).toBe(card);
    expect(surfaceBelow([card, floor], 1000, 300)).toBe(floor); // under the card
    expect(surfaceBelow([card, floor], 600, 100)).toBe(floor); // beside it
    expect(surfaceBelow([card, floor], 1000, 205)).toBe(card); // just below its top
  });

  test("strolls go to a surface, away from home", async () => {
    const { pickPerch } = await import("$lib/companion");
    const box = { left: 588, right: 612, top: 300, home: true };
    const always = (n: number) => () => n;
    // random() = 0: the first surface (never the box), at its left end
    expect(
      pickPerch([box, card, floor], { x: 600, y: 300 }, always(0)),
    ).toEqual({
      on: card,
      x: 900,
    });
    // Too close to home: skipped
    const near = { left: 560, right: 640, top: 300 };
    expect(pickPerch([near], { x: 600, y: 300 }, always(0))).toBeNull();
  });
});

describe("getting home", () => {
  const box = { left: 588, right: 612, top: 300, home: true };
  const card = { left: 900, right: 1180, top: 200 };
  const floor = { left: 32, right: 1248, top: 714 };

  test("from a card, it walks to the edge, then jumps onto its box", async () => {
    const { route } = await import("$lib/companion");
    expect(
      route({ on: card, x: 1100 }, { on: box, x: 600 }, [box, card, floor]),
    ).toEqual([
      { walk: 900 },
      { jump: { x: 612, y: 300 }, onto: box },
      { walk: 600 },
    ]);
  });

  test("too high to jump at once, it climbs from surface to surface", async () => {
    const { route } = await import("$lib/companion");
    const step = { left: 700, right: 860, top: 500 };
    const legs = route({ on: floor, x: 200 }, { on: box, x: 600 }, [
      box,
      step,
      floor,
    ]);
    const jumps = legs.filter((l) => "jump" in l);
    expect(jumps.map((j) => ("jump" in j ? j.onto : null))).toEqual([
      step,
      box,
    ]);
  });

  test("with nothing to climb on, it makes one big jump", async () => {
    const { route } = await import("$lib/companion");
    const legs = route({ on: floor, x: 200 }, { on: box, x: 600 }, [
      box,
      floor,
    ]);
    expect(legs.filter((l) => "jump" in l)).toHaveLength(1);
  });

  test("a jump ends exactly where it aims, after going up first", async () => {
    const { jumpArc, jumpAt } = await import("$lib/companion");
    const a = { x: 900, y: 200 };
    const b = { x: 612, y: 300 };
    const arc = jumpArc(a, b);
    expect(arc.vy).toBeLessThan(0); // up first
    const end = jumpAt(a, arc, arc.time);
    expect(end.x).toBeCloseTo(b.x);
    expect(end.y).toBeCloseTo(b.y);
  });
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

  test("thrown hard, it flies past the side column; a soft drop lands there", async () => {
    const { stepBody, isThrow } = await import("$lib/companion");
    const side = { left: 1000, right: 1240, top: 450, gentle: true };
    const land = (body: import("$lib/companion").Body) => {
      let b = body;
      for (let i = 0; i < 900; i++) {
        const step = stepBody(b, 1 / 60, { ...world, surfaces: [side] });
        b = step.body;
        if (step.landed) return step;
      }
    };
    const throwV = { vx: 900, vy: 200 };
    expect(isThrow(throwV)).toBe(true);
    expect(isThrow({ vx: 120, vy: 80 })).toBe(false);
    const thrown = land({
      x: 1100,
      y: 420,
      ...throwV,
      chute: false,
      thrown: true,
    });
    expect(thrown?.on).toBeNull(); // down to the floor
    expect(thrown?.body.y).toBe(world.floor);
    const dropped = land({ x: 1100, y: 420, vx: 0, vy: 0, chute: false });
    expect(dropped?.on).toBe(side);
  });

  test("a parachute that just opened doesn't land on the side column", async () => {
    const { stepBody } = await import("$lib/companion");
    const side = { left: 900, right: 1240, top: 480, gentle: true };
    let b: import("$lib/companion").Body = {
      x: 1100,
      y: 300,
      vx: 0,
      vy: 1500,
      chute: true,
      thrown: true,
    };
    for (let i = 0; i < 600; i++) {
      const step = stepBody(b, 1 / 60, { ...world, surfaces: [side] });
      b = step.body;
      if (step.landed) {
        expect(step.on).toBeNull();
        break;
      }
    }
    expect(b.y).toBe(world.floor);
  });

  test("a throw under the parachute may still land on the side column", async () => {
    const { stepBody } = await import("$lib/companion");
    const side = { left: 900, right: 1240, top: 500, gentle: true };
    let b: import("$lib/companion").Body = {
      x: 1100,
      y: 100,
      vx: 500,
      vy: 0,
      chute: false,
      thrown: true,
    };
    let on = null;
    for (let i = 0; i < 1200; i++) {
      const step = stepBody(b, 1 / 60, { ...world, surfaces: [side] });
      b = step.body;
      if (step.landed) {
        on = step.on;
        break;
      }
    }
    expect(on).toBe(side);
  });

  test("it lands on a card from above, and passes through it going up", async () => {
    const { stepBody } = await import("$lib/companion");
    const card = { left: 500, right: 700, top: 400 };
    const fall = (body: import("$lib/companion").Body) => {
      let b = body;
      for (let i = 0; i < 600; i++) {
        const step = stepBody(b, 1 / 60, { ...world, surfaces: [card] });
        b = step.body;
        if (step.landed) return step;
      }
    };
    const dropped = fall({ x: 600, y: 300, vx: 0, vy: 0, chute: false });
    expect(dropped?.on).toBe(card);
    expect(dropped?.body.y).toBe(400);
    // Thrown up from under the card: through it, and back down onto it
    const thrown = fall({ x: 600, y: 600, vx: 0, vy: -1400, chute: false });
    expect(thrown?.on).toBe(card);
    // Beside the card: the floor
    const beside = fall({ x: 300, y: 300, vx: 0, vy: 0, chute: false });
    expect(beside?.on).toBeNull();
    expect(beside?.body.y).toBe(world.floor);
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
    // Moved, then held still before letting go: simply dropped
    expect(throwSpeed(samples, 900)).toEqual({ vx: 0, vy: 0 });
  });
});

describe("eating", () => {
  test("a flight path starts in place, rises, and falls under gravity", async () => {
    const { flightPath } = await import("$lib/companion");
    const path = flightPath({ vx: 100, vy: -600 }, 1, 10, 1200);
    expect(path).toHaveLength(11);
    expect(path[0]).toEqual({ x: 0, y: 0 });
    expect(Math.min(...path.map((p) => p.y))).toBeLessThan(-100); // up first
    expect(path[10]).toEqual({ x: 100, y: 0 }); // -600 + 600: back down
  });

  test("crumbs spray upwards and to both sides", async () => {
    const { crumbBurst } = await import("$lib/companion");
    const crumbs = crumbBurst(
      4,
      (
        (n) => () =>
          (n = (n + 0.3) % 1)
      )(0),
    );
    expect(crumbs).toHaveLength(4);
    expect(crumbs.every((c) => c.vy < 0)).toBe(true);
    expect(crumbs.some((c) => c.vx < 0) && crumbs.some((c) => c.vx > 0)).toBe(
      true,
    );
  });

  test("a bite for peeking always says why; the healing tip comes once", async () => {
    const { BITE_TOASTS, biteToast } = await import("$lib/companion");
    // Caught peeking: a toast every time, the tip folded into the first one
    expect(biteToast(true, true)).toBe(BITE_TOASTS.peekedFirst);
    expect(biteToast(true, false)).toBe(BITE_TOASTS.peeked);
    for (const text of [BITE_TOASTS.peeked, BITE_TOASTS.peekedFirst]) {
      expect(text).toMatch(/^Your cursor got bitten for peeking/);
    }
    // Any other bite: the tip the first time, then nothing
    expect(biteToast(false, true)).toBe(BITE_TOASTS.hint);
    expect(biteToast(false, false)).toBeNull();
  });
});

describe("blown off balance", () => {
  const world = { left: 32, right: 1248, top: 64, floor: 714 };

  test("knocked out of a jump, it tumbles down without a parachute", async () => {
    const { stepBody } = await import("$lib/companion");
    let b = { x: 600, y: 100, vx: 300, vy: -320, chute: false };
    for (let i = 0; i < 600; i++) {
      const step = stepBody(b, 1 / 60, world, false);
      b = step.body;
      expect(b.chute).toBe(false);
      if (step.landed) break;
    }
    expect(b.y).toBe(world.floor);
  });

  test("the jetpack goes up above the box, then straight down into it", async () => {
    const { JET_ABOVE, jetToward } = await import("$lib/companion");
    const home = { x: 900, y: 300 };
    let p = { x: 200, y: 714 }; // on the floor
    const path = [p];
    for (let i = 0; i < 1000 && (p.x !== home.x || p.y !== home.y); i++) {
      p = jetToward(p, home, 7);
      path.push(p);
    }
    expect(p).toEqual(home);
    // Over the box, it's well above it: it comes down from the top
    const over = path.find((q) => Math.abs(q.x - home.x) <= 2)!;
    expect(over.y).toBeLessThan(home.y - JET_ABOVE / 2);
    expect(Math.min(...path.map((q) => q.y))).toBeGreaterThanOrEqual(
      home.y - JET_ABOVE,
    ); // and no higher than it needs
    // The last stretch is a straight drop
    const last = path.slice(-5);
    expect(last.every((q) => q.x === home.x)).toBe(true);
  });

  test("it follows the box if the box moves on the way", async () => {
    const { jetToward } = await import("$lib/companion");
    let p = { x: 200, y: 714 };
    let home = { x: 900, y: 300 };
    for (let i = 0; i < 2000 && (p.x !== home.x || p.y !== home.y); i++) {
      if (i === 40) home = { x: 900, y: 120 }; // the page scrolled
      p = jetToward(p, home, 7);
    }
    expect(p).toEqual(home);
  });
});

describe("many ways home", () => {
  // The side panel at 1920 × 1080: four cards, one above the other
  const box = { left: 937, right: 961, top: 340, home: true };
  const cards = [
    { left: 1189, right: 1453, top: 286 },
    { left: 1189, right: 1453, top: 368 },
    { left: 1189, right: 1453, top: 541 },
    { left: 1189, right: 1453, top: 713 },
  ];
  const floor = { left: 32, right: 1888, top: 1076 };
  const all = [box, ...cards, floor];
  const start = { on: floor, x: 1350 };
  const end = { on: box, x: 949 };

  test("from the floor under the side panel, it climbs the cards", async () => {
    const { route } = await import("$lib/companion");
    const legs = route(start, end, all);
    const onto = legs.flatMap((l) => ("jump" in l ? [l.onto] : []));
    expect(onto.length).toBeGreaterThan(1); // not one big jump
    expect(onto[0]).toBe(cards[3]); // the lowest card first
    expect(onto.at(-1)).toBe(box);
  });

  test("it knows many ways, all within reach, all ending in the box", async () => {
    const { MOVES, routes, surfaceY } = await import("$lib/companion");
    const ways = routes(start, end, all);
    expect(ways.length).toBeGreaterThan(3);
    const shapes = new Set(
      ways.map((w) =>
        w.flatMap((l) => ("jump" in l ? [all.indexOf(l.onto)] : [])).join(">"),
      ),
    );
    expect(shapes.size).toBeGreaterThan(2); // really different paths
    for (const legs of ways) {
      expect(legs.at(-1)).toEqual({ walk: end.x });
      let at = { ...start };
      for (const leg of legs) {
        if ("walk" in leg) at = { ...at, x: leg.walk };
        else {
          const rise = surfaceY(at.on, at.x) - leg.jump.y;
          expect(rise).toBeLessThanOrEqual(MOVES.rise);
          at = { on: leg.onto, x: leg.jump.x };
        }
      }
      expect(at.on).toBe(box);
    }
  });

  test("it picks one of them at random", async () => {
    const { pickRoute, routes } = await import("$lib/companion");
    const ways = routes(start, end, all);
    expect(pickRoute(start, end, all, () => 0)).toEqual(ways[0]);
    expect(pickRoute(start, end, all, () => 0.999)).toEqual(ways.at(-1));
  });
});
