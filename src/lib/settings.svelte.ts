// ==========================================================
// settings.svelte.ts: the user's choices, remembered between visits.
// ==========================================================
import { persisted } from "./persisted.svelte";

/** The minutes one "+" button adds. */
export const EXTEND_STEPS = [5, 10] as const;

type ThemeName = "dark" | "light";

const THEME_KEY = "pomdora:theme";

/**
 * Dark or light mode. The saved theme (or the system's, if none is saved)
 * is applied by a small script in index.html before the page is drawn,
 * so this starts from what that script chose and only saves on a click.
 */
class Theme {
  current = $state<ThemeName>(
    document.documentElement.dataset.theme === "light" ? "light" : "dark",
  );

  toggle(): void {
    this.current = this.current === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = this.current;
    try {
      localStorage.setItem(THEME_KEY, this.current);
    } catch {
      // storage blocked: the switch still works for this visit
    }
  }
}

export const theme = new Theme();
