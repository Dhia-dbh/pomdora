// ==========================================================
// notify.svelte.ts: small messages in the app (toasts), and desktop
// notifications for the few moments that matter when the tab is hidden.
// ==========================================================
import { untrack } from "svelte";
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

  // The list is read untracked: an effect that shows a toast must not
  // depend on the list, or every toast that leaves would run it again
  // (and each run shows another toast, without end).

  show(text: string, ms = 5000): void {
    const id = this.#next++;
    const kept = untrack(() => this.list.slice(-2)); // at most 3 at once
    this.list = [...kept, { id, text }];
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss(id: number): void {
    this.list = untrack(() => this.list.filter((t) => t.id !== id));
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

/** "Somewhere quiet?" is asked this many times at most... */
export const QUIET_ASK_TIMES = 3;
/** ...and not again for this long after "Not now". */
export const QUIET_ASK_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Quiet places: a browser can't tell when the computer is muted, so
 * Pomdora asks, kindly and rarely, whether to use notifications instead
 * of sound.
 */
class Quiet {
  /** The "Somewhere quiet?" card is showing. */
  asking = $state(false);
  /** It was already shown in this visit. */
  #askedThisVisit = false;

  /** True when the card may be shown now (the caller picks a calm moment). */
  get mayAsk(): boolean {
    const s = settings.current;
    const { times, lastAt, done } = s.quietAsked;
    return (
      !s.quietMode &&
      !done &&
      !this.#askedThisVisit &&
      desktop.permission !== "unsupported" &&
      times < QUIET_ASK_TIMES &&
      Date.now() - lastAt > QUIET_ASK_AFTER_MS
    );
  }

  ask(): void {
    this.#askedThisVisit = true;
    this.asking = true;
  }

  /** "Yes": notifications instead of sound (the browser asks if needed). */
  async yes(): Promise<void> {
    const s = settings.current;
    s.quietMode = true;
    s.quietAsked = { ...s.quietAsked, done: true };
    this.asking = false;
    if (desktop.permission === "default") await desktop.allow();
    if (desktop.permission === "denied") {
      toasts.show(BLOCKED_HELP, 9000);
    }
  }

  /** "No, I can hear the alarm": never asked again. */
  no(): void {
    const s = settings.current;
    s.quietAsked = { ...s.quietAsked, done: true };
    this.asking = false;
  }

  /** "Not now": asked again in a few days, a few times at most. */
  later(): void {
    const s = settings.current;
    s.quietAsked = {
      ...s.quietAsked,
      times: s.quietAsked.times + 1,
      lastAt: Date.now(),
    };
    this.asking = false;
  }
}

export const quiet = new Quiet();

/** How to allow notifications again, once the browser blocks them. */
export const BLOCKED_HELP =
  "Notifications are blocked for Pomdora. To allow them, click the icon left of the address bar, then allow notifications.";

/**
 * Tells the user something: always as a toast, and also on the desktop
 * when it's one of the promised moments, it's switched on, and the tab
 * is hidden (in quiet mode: or the window isn't in front, and silently).
 */
export function notify(text: string, kind?: DesktopNotice): void {
  toasts.show(text);
  const { quietMode } = settings.current;
  const away = document.hidden || (quietMode && !document.hasFocus());
  if (
    kind &&
    settings.current.notify[kind] &&
    desktop.permission === "granted" &&
    away
  ) {
    const n = new Notification("Pomdora", {
      body: text,
      tag: kind,
      silent: quietMode, // somewhere quiet: no sound from the system either
    });
    n.onclick = () => window.focus();
  }
}
