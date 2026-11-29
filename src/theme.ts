// ==========================================================
// theme.ts: dark/light mode switch, remembered in localStorage.
// (The saved theme is applied early by a small script in index.html.)
// ==========================================================

type Theme = "dark" | "light";

const THEME_KEY = "good-enough:theme";

function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // storage blocked: the switch still works for this visit
  }
}

/** Connects the toggle button. */
export function setupTheme(button: HTMLButtonElement): void {
  const root = document.documentElement; // the <html> tag

  const apply = (theme: Theme): void => {
    root.dataset.theme = theme;
    const next = theme === "dark" ? "light" : "dark";
    button.setAttribute("aria-label", `Switch to ${next} mode`);
  };

  apply(root.dataset.theme === "light" ? "light" : "dark"); // start with what the HTML script chose

  button.addEventListener("click", () => {
    const next: Theme = root.dataset.theme === "dark" ? "light" : "dark";
    apply(next);
    saveTheme(next);
  });
}
