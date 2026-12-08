// ==========================================================
// stop.svelte.ts: "hold to stop". The stop button (or the R key) has to
// be held down for a few seconds, so a stray click never ends a session.
// ==========================================================
import { timer } from "./timer.svelte";

export const HOLD_MS = 3000;

class StopHold {
  /** How far the hold has come: 0 to 1. */
  progress = $state(0);
  #since = 0;
  #frame = 0;

  /** Pressed: the stop happens if it's still held after HOLD_MS. */
  begin(): void {
    if (this.#frame || !timer.isRunning) return;
    this.#since = performance.now();
    const tick = (now: number) => {
      this.progress = Math.min(1, (now - this.#since) / HOLD_MS);
      if (this.progress < 1) {
        this.#frame = requestAnimationFrame(tick);
        return;
      }
      this.#frame = 0;
      this.progress = 0;
      timer.reset();
    };
    this.#frame = requestAnimationFrame(tick);
  }

  /** Let go: nothing happens if it was too soon. True for a quick tap. */
  end(): boolean {
    if (!this.#frame) return false;
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    const tap = performance.now() - this.#since < 400;
    this.progress = 0;
    return tap;
  }
}

export const stopHold = new StopHold();
