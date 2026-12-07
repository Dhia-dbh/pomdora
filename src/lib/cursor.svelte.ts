// ==========================================================
// cursor.svelte.ts: the cursor in use, and its bite (saved, so a bite
// lasts until it heals, even across visits).
// ==========================================================
import {
  WHOLE,
  cursorCss,
  heal,
  type BiteStage,
  type Flavour,
  FLAVOURS,
} from "./cursor";
import { inventory } from "./inventory.svelte";
import { persisted } from "./persisted.svelte";
import { settings } from "./settings.svelte";

const stage = persisted<BiteStage>("pomdora:bite", WHOLE);

class Cursor {
  #quarter = 0;

  get stage(): BiteStage {
    return stage.current;
  }
  get bitten(): boolean {
    return stage.current < WHOLE;
  }

  unlocked(flavour: Flavour): boolean {
    return FLAVOURS[flavour].price === 0 || inventory.owns(`cursor:${flavour}`);
  }

  /** The flavour on screen (a locked one falls back to classic). */
  get flavour(): Flavour {
    const { cursor } = settings.current;
    return this.unlocked(cursor) ? cursor : "classic";
  }

  /** The CSS cursor to use, or "" for the system's own. */
  get css(): string {
    if (settings.current.systemCursor) return "";
    return cursorCss(this.flavour, stage.current);
  }

  /** The companion took a bite. Returns false if it was already bitten. */
  bite(): boolean {
    if (this.bitten) return false;
    stage.current = 0;
    return true;
  }

  /** Called on every tick of the timer: focus heals the bite. */
  track(phase: string, progress: number): void {
    const next = heal(stage.current, this.#quarter, phase, progress);
    this.#quarter = next.quarter;
    if (next.stage !== stage.current) stage.current = next.stage;
  }
}

export const cursor = new Cursor();
