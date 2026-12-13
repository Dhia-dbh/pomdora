// ==========================================================
// The cursor: its drawing, and how a bite heals.
// ==========================================================
import { describe, expect, test, vi } from "vitest";
import {
  FLAVOURS,
  WHOLE,
  cursorCss,
  cursorSvg,
  heal,
  type BiteStage,
  type Flavour,
} from "$lib/cursor";

/** Runs a focus session from `from` to `to` progress, tick by tick. */
function focusRun(stage: BiteStage, from: number, to: number, quarter = 0) {
  let state = { stage, quarter };
  for (let p = from; p <= to + 1e-9; p += 0.01) {
    state = heal(state.stage, state.quarter, "focus", p);
  }
  return state;
}

describe("healing", () => {
  test("a bite heals one stage per quarter of focus", () => {
    expect(focusRun(0, 0, 0.24).stage).toBe(0);
    expect(focusRun(0, 0, 0.26).stage).toBe(1);
    expect(focusRun(0, 0, 0.8).stage).toBe(3);
  });

  test("the cursor is whole once the session is done", () => {
    expect(heal(1, 1, "focus-done", 1).stage).toBe(WHOLE);
  });

  test("a bite in the middle of a session waits for the next quarter mark", () => {
    const at60 = heal(0, 2, "focus", 0.6); // bitten at 60 %
    expect(at60.stage).toBe(0);
    expect(focusRun(0, 0.6, 0.76, at60.quarter).stage).toBe(1);
  });

  test("a pause doesn't count as passing a quarter", () => {
    let s = focusRun(0, 0, 0.6); // stage 2, quarter 2
    s = heal(s.stage, s.quarter, "paused", 0.6);
    s = heal(s.stage, s.quarter, "focus", 0.61);
    expect(s.stage).toBe(2);
  });

  test("a whole cursor stays whole", () => {
    expect(focusRun(WHOLE, 0, 1).stage).toBe(WHOLE);
  });

  test("a reset keeps the bite for the next session", () => {
    let s = focusRun(0, 0, 0.3); // stage 1
    s = heal(s.stage, s.quarter, "idle", 0);
    expect(s).toEqual({ stage: 1, quarter: 0 });
  });
});

describe("drawing", () => {
  /** The outline a stage is drawn along. */
  const outline = (stage: BiteStage) =>
    cursorSvg("classic", stage).match(/ d="([^"]+)"/)![1];
  /** How many tooth marks the bite leaves: one arc per tooth. */
  const teeth = (stage: BiteStage) => outline(stage).match(/A/g)?.length ?? 0;
  /** Where the bite starts on the top edge (further out = a smaller bite). */
  const biteStart = (stage: BiteStage) =>
    Number(outline(stage).match(/^M5 3\.5 ([\d.]+) /)![1]);

  test("a bitten cursor has tooth marks, a whole one doesn't", () => {
    expect(teeth(0)).toBe(3);
    expect(teeth(WHOLE)).toBe(0);
  });

  test("the bite shrinks as it heals, down to a nibble", () => {
    const stages: BiteStage[] = [0, 1, 2, 3];
    for (const stage of stages.slice(1)) {
      expect(biteStart(stage)).toBeGreaterThan(
        biteStart((stage - 1) as BiteStage),
      );
      expect(teeth(stage)).toBeLessThanOrEqual(teeth((stage - 1) as BiteStage));
    }
    expect(teeth(3)).toBe(1);
  });

  test("a bite never touches the tip, so clicks still land where it points", () => {
    for (const stage of [0, 1, 2, 3, WHOLE] as BiteStage[]) {
      expect(outline(stage)).toMatch(/^M5 3\.5 /);
    }
  });

  test("every flavour is bitten the same way", () => {
    for (const flavour of Object.keys(FLAVOURS) as Flavour[]) {
      const svg = cursorSvg(flavour, 0);
      expect(svg).toContain(outline(0));
      expect(svg).toContain(FLAVOURS[flavour].fill);
      expect(svg).toContain(FLAVOURS[flavour].rim);
    }
  });

  test("the CSS points the hotspot at the tip", () => {
    expect(cursorCss("mint", 2)).toMatch(
      /^url\("data:image\/svg\+xml,.+"\) 4 3, auto$/,
    );
  });
});

test("the bitten piece is the cursor, cut along the bite line", async () => {
  const { pieceSvg, FLAVOURS } = await import("$lib/cursor");
  const svg = pieceSvg("strawberry");
  expect(svg).toContain("clip-path");
  expect(svg).toContain(FLAVOURS.strawberry.fill);
  expect(svg).toContain(FLAVOURS.strawberry.rim);
  // The same tooth marks as the bitten cursor, so the two fit together
  const marks = cursorSvg("strawberry", 0).match(/A[^Q]+/)![0];
  expect(svg).toContain(marks);
});

describe("keeping a bite", () => {
  /** The cursor module as a fresh page load would get it. */
  async function load() {
    vi.resetModules();
    return (await import("$lib/cursor.svelte")).cursor;
  }

  test("a bite outside a session is forgotten after a reload", async () => {
    localStorage.clear();
    const cursor = await load();
    expect(cursor.bite(false)).toBe(true);
    expect(cursor.bitten).toBe(true);
    expect((await load()).bitten).toBe(false);
  });

  test("a bite during a session is kept until it heals", async () => {
    localStorage.clear();
    const cursor = await load();
    expect(cursor.bite(true)).toBe(true);
    const later = await load();
    expect(later.bitten).toBe(true);
    later.track("focus-done", 1);
    expect(later.bitten).toBe(false);
    expect((await load()).bitten).toBe(false);
  });

  test("a just-for-fun bite sticks once it's caught during a session", async () => {
    localStorage.clear();
    const cursor = await load();
    cursor.bite(false);
    expect(cursor.bite(true)).toBe(false); // no second bite
    expect((await load()).bitten).toBe(true);
  });

  test("Patch me heals it right away, for free, as often as you like", async () => {
    localStorage.clear();
    const cursor = await load();
    for (const lasting of [true, false, true]) {
      cursor.bite(lasting);
      cursor.patch();
      expect(cursor.bitten).toBe(false);
    }
    expect((await load()).bitten).toBe(false);
  });
});
