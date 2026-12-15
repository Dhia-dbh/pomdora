// ==========================================================
// tour.svelte.ts: the first-visit tour of the Adaptive timer. The
// companion walks the user through it, one short step at a time.
// The steps themselves live in components/Tour.svelte.
// ==========================================================
import { persisted } from "./persisted.svelte";

const seen = persisted("pomdora:tour-seen", false);

class Tour {
  /** The step showing, or -1 when the tour isn't running. */
  step = $state(-1);

  get active(): boolean {
    return this.step >= 0;
  }

  /** Shown once: after it ends (or is skipped) it doesn't come back. */
  get seen(): boolean {
    return seen.current;
  }

  start(): void {
    this.step = 0;
  }

  next(): void {
    this.step++;
  }

  end(): void {
    this.step = -1;
    seen.current = true;
  }
}

export const tour = new Tour();
