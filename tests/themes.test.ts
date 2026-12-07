// ==========================================================
// Themes: free and premium ones, and the quick dark/light switch.
// ==========================================================
import { beforeEach, expect, test, vi } from "vitest";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = "night";
  vi.resetModules();
});

test("free themes can be picked and are remembered", async () => {
  const { theme } = await import("$lib/themes.svelte");
  theme.set("greenhouse");
  expect(document.documentElement.dataset.theme).toBe("greenhouse");
  expect(localStorage.getItem("pomdora:theme")).toBe("greenhouse");
});

test("premium themes stay locked until bought", async () => {
  const { theme } = await import("$lib/themes.svelte");
  const { inventory } = await import("$lib/inventory.svelte");
  theme.set("arcade");
  expect(theme.current).toBe("night");
  inventory.add("theme:arcade");
  theme.set("arcade");
  expect(theme.current).toBe("arcade");
});

test("the sun/moon switch goes back to the last theme of the other kind", async () => {
  const { theme } = await import("$lib/themes.svelte");
  theme.set("greenhouse");
  theme.toggle();
  expect(theme.current).toBe("day");
  theme.toggle();
  expect(theme.current).toBe("greenhouse");
});
