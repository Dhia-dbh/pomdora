// ==========================================================
// inventory.svelte.ts: what the user has unlocked in the shop.
// ==========================================================
import { persisted } from "./persisted.svelte";

const owned = persisted<string[]>("pomdora:owned", []);

export const inventory = {
  owns(id: string): boolean {
    return owned.current.includes(id);
  },

  add(id: string): void {
    if (!this.owns(id)) owned.current = [...owned.current, id];
  },
};
