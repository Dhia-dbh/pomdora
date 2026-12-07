// ==========================================================
// The cursor: its drawing, and how a bite heals.
// ==========================================================
import { describe, expect, test, vi } from "vitest";
import { WHOLE, cursorCss, cursorSvg, heal, type BiteStage } from "$lib/cursor";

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
  test("a bitten cursor has bite marks, a whole one doesn't", () => {
    expect(cursorSvg("classic", 0)).toContain("<circle");
    expect(cursorSvg("classic", WHOLE)).not.toContain("<circle");
  });

  test("the CSS points the hotspot at the tip", () => {
    expect(cursorCss("mint", 2)).toMatch(
      /^url\("data:image\/svg\+xml,.+"\) 4 3, auto$/,
    );
  });
});

test("the bitten piece is the cursor, cut to the bite marks", async () => {
  const { pieceSvg, FLAVOURS } = await import("$lib/cursor");
  const svg = pieceSvg("strawberry");
  expect(svg).toContain("clip-path");
  expect(svg).toContain(FLAVOURS.strawberry.fill);
  expect(svg).toContain(FLAVOURS.strawberry.rim);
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

  test("a patch heals it right away, for a few coins", async () => {
    localStorage.clear();
    const cursor = await load();
    const { wallet } = await import("$lib/wallet.svelte");
    const { PRICES } = await import("$lib/coins");
    cursor.bite(true);
    expect(cursor.patch()).toBe(false); // no coins yet
    wallet.earn(PRICES.patch, "test");
    expect(cursor.patch()).toBe(true);
    expect(cursor.bitten).toBe(false);
    expect(wallet.balance).toBe(0);
    expect(cursor.patch()).toBe(false); // nothing left to patch
  });
});
