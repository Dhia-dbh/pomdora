// ==========================================================
// nav.svelte.ts: the sidebar's entries, and which panel is open.
// ==========================================================
import type { IconName } from "./components/Icon.svelte";
import { ONLINE } from "./online/client";

export type Panel =
  | "history"
  | "shop"
  | "rooms"
  | "boards"
  | "account"
  | "sounds"
  | "settings"
  | "admin";

export interface NavItem {
  id: Panel | "about";
  label: string;
  icon: IconName;
}

/** Where the code lives (the menu's "Star on GitHub"). */
export const REPO_URL = "https://github.com/Dhia-dbh/pomdora";

/** The sidebar, top to bottom. Later features add their own entries. */
export const NAV_ITEMS: NavItem[] = [
  { id: "history", label: "History & streak", icon: "calendar" },
  { id: "shop", label: "Shop", icon: "bag" },
  // Online features appear only when a server is set up
  ...(ONLINE
    ? ([
        { id: "rooms", label: "Study rooms", icon: "door" },
        { id: "boards", label: "Leaderboards", icon: "trophy" },
        { id: "account", label: "Account", icon: "users" },
      ] as const)
    : []),
  { id: "sounds", label: "Sounds", icon: "music" },
  { id: "settings", label: "Settings", icon: "gear" },
  { id: "about", label: "Why these limits?", icon: "info" },
  // Only on the local dev server
  ...(import.meta.env.DEV
    ? [{ id: "admin", label: "Admin (dev)", icon: "wrench" } as const]
    : []),
];

class Nav {
  /** The panel (dialog) on screen, if any. */
  open = $state<Panel | null>(null);
  /** The "Why these limits?" section at the bottom of the page. */
  whyOpen = $state(false);

  go(id: NavItem["id"]): void {
    if (id === "about") {
      this.whyOpen = true;
      // Wait for the section to open, then bring it into view
      requestAnimationFrame(() =>
        document.getElementById("why")?.scrollIntoView({ behavior: "smooth" }),
      );
    } else {
      this.open = id;
    }
  }

  /** Whether a panel is open; closing it clears `open`. */
  isOpen(panel: Panel): boolean {
    return this.open === panel;
  }

  setOpen(panel: Panel, open: boolean): void {
    if (open) this.open = panel;
    else if (this.open === panel) this.open = null;
  }
}

export const nav = new Nav();
