// ==========================================================
// notify.svelte.ts: small messages in the app (toasts), and desktop
// notifications for the few moments that matter when the tab is hidden.
// ==========================================================
import { settings } from "./settings.svelte";

/** The only desktop notifications Pomdora will ever send. */
export const DESKTOP_NOTICES = {
  "focus-end": "Your focus session ends",
  "break-end": "Your break ends",
  overboard: "You focus past your reminder (free timer)",
} as const;

export type DesktopNotice = keyof typeof DESKTOP_NOTICES;

interface Toast {
  id: number;
  text: string;
}

class Toasts {
  list = $state<Toast[]>([]);
  #next = 0;

  show(text: string, ms = 5000): void {
    const id = this.#next++;
    this.list = [...this.list.slice(-2), { id, text }]; // at most 3 at once
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss(id: number): void {
    this.list = this.list.filter((t) => t.id !== id);
  }
}

export const toasts = new Toasts();

const supported = () => typeof Notification !== "undefined";

/** Desktop notifications: whether the browser lets us, and asking once. */
export const desktop = {
  get permission(): NotificationPermission | "unsupported" {
    return supported() ? Notification.permission : "unsupported";
  },

  /** True when the "only these notifications" card should be shown. */
  get shouldOffer(): boolean {
    return this.permission === "default" && !settings.current.notifyOffered;
  },

  /** Asks the browser, after the user said yes on our own card. */
  async allow(): Promise<void> {
    settings.current.notifyOffered = true;
    if (supported()) await Notification.requestPermission();
  },

  decline(): void {
    settings.current.notifyOffered = true;
  },
};

/**
 * Tells the user something: always as a toast, and also on the desktop
 * when it's one of the promised moments, it's switched on, and the tab
 * is hidden.
 */
export function notify(text: string, kind?: DesktopNotice): void {
  toasts.show(text);
  if (
    kind &&
    settings.current.notify[kind] &&
    desktop.permission === "granted" &&
    document.hidden
  ) {
    const n = new Notification("Pomdora", { body: text, tag: kind });
    n.onclick = () => window.focus();
  }
}
