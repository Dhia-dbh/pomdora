// ==========================================================
// themes.svelte.ts: the colour themes. The colours themselves live in
// app.css ([data-theme="..."]); this file knows their names and prices.
// ==========================================================
import { inventory } from "./inventory.svelte";
import { persisted } from "./persisted.svelte";

export const THEMES = {
  night: { name: "Night", scheme: "dark", price: 0 },
  day: { name: "Day", scheme: "light", price: 0 },
  greenhouse: { name: "Greenhouse", scheme: "dark", price: 0 },
  dawn: { name: "Dawn", scheme: "light", price: 150 },
  deepsea: { name: "Deep sea", scheme: "dark", price: 200 },
  pithos: { name: "Pithos", scheme: "dark", price: 200 },
  arcade: { name: "Arcade", scheme: "dark", price: 250 },
} as const satisfies Record<
  string,
  { name: string; scheme: "dark" | "light"; price: number }
>;

export type ThemeId = keyof typeof THEMES;
type Scheme = "dark" | "light";

/** index.html reads this key before the page is drawn, so it stays a plain string. */
const THEME_KEY = "pomdora:theme";

function isTheme(id: string | undefined): id is ThemeId {
  return !!id && id in THEMES;
}

/** The last theme used for each scheme, for the quick dark/light switch. */
const lastOf = persisted<Record<Scheme, ThemeId>>("pomdora:theme-pair", {
  dark: "night",
  light: "day",
});

class Theme {
  // index.html already applied the saved (or the system's) theme
  current = $state<ThemeId>(
    isTheme(document.documentElement.dataset.theme)
      ? document.documentElement.dataset.theme
      : "night",
  );

  get scheme(): Scheme {
    return THEMES[this.current].scheme;
  }

  /** Free themes, and premium ones bought in the shop. */
  unlocked(id: ThemeId): boolean {
    return THEMES[id].price === 0 || inventory.owns(`theme:${id}`);
  }

  set(id: ThemeId): void {
    if (!this.unlocked(id)) return;
    this.current = id;
    lastOf.current = { ...lastOf.current, [THEMES[id].scheme]: id };
    document.documentElement.dataset.theme = id;
    try {
      localStorage.setItem(THEME_KEY, id);
    } catch {
      // storage blocked: the theme still changes for this visit
    }
  }

  /** The sun/moon button: to the last theme of the other scheme. */
  toggle(): void {
    this.set(lastOf.current[this.scheme === "dark" ? "light" : "dark"]);
  }
}

export const theme = new Theme();
