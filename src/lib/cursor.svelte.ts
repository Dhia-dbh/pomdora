// ==========================================================
// cursor.svelte.ts: the cursor in use, and its bite. A bite during a
// session is saved until it heals, even across visits; one outside a
// session is just for fun, and gone after a reload.
// ==========================================================
import {
  WHOLE,
  cursorCss,
  heal,
  type BiteStage,
  type Flavour,
  FLAVOURS,
} from "./cursor";
import { PRICES } from "./coins";
import { inventory } from "./inventory.svelte";
import { persisted } from "./persisted.svelte";
import { settings } from "./settings.svelte";
import { wallet } from "./wallet.svelte";

const stage = persisted<BiteStage>("pomdora:bite", WHOLE);

const hinted = persisted("pomdora:bite-hint", false);

class Cursor {
  #quarter = 0;
  /** A bite outside a session: kept in memory only. */
  #fleeting = $state<BiteStage | null>(null);

  get stage(): BiteStage {
    return this.#fleeting ?? stage.current;
  }
  get bitten(): boolean {
    return this.stage < WHOLE;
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
    return cursorCss(this.flavour, this.stage);
  }

  /**
   * The companion took a bite: saved if `lasting` (during a session).
   * Returns false if the cursor was already bitten.
   */
  bite(lasting: boolean): boolean {
    if (this.bitten) {
      // A just-for-fun bite, and now caught during a session: it sticks
      if (lasting && this.#fleeting !== null) {
        stage.current = this.#fleeting;
        this.#fleeting = null;
      }
      return false;
    }
    if (lasting) stage.current = 0;
    else this.#fleeting = 0;
    return true;
  }

  /** A patch from the shop: whole again, right away. */
  patch(): boolean {
    if (!this.bitten || !wallet.spend(PRICES.patch)) return false;
    this.#fleeting = null;
    stage.current = WHOLE;
    return true;
  }

  /** True the first time it's asked: the tip on how a bite heals. */
  hintOnce(): boolean {
    if (hinted.current) return false;
    hinted.current = true;
    return true;
  }

  /** Called on every tick of the timer: focus heals the bite. */
  track(phase: string, progress: number): void {
    const next = heal(this.stage, this.#quarter, phase, progress);
    this.#quarter = next.quarter;
    if (next.stage === this.stage) return;
    if (this.#fleeting === null) stage.current = next.stage;
    else this.#fleeting = next.stage === WHOLE ? null : next.stage;
  }
}

export const cursor = new Cursor();
