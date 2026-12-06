// ==========================================================
// persisted.svelte.ts: reactive values saved in localStorage.
// ==========================================================
import { PersistedState } from "runed";

interface Serializer<T> {
  serialize: (value: T) => string;
  deserialize: (raw: string) => T | undefined;
}

class MemoryState<T> {
  current = $state() as T;
  constructor(value: T) {
    this.current = value;
  }
}

/**
 * A value kept in localStorage and synced across tabs. When the browser
 * blocks storage (some private modes), it lives in memory for this visit.
 */
export function persisted<T>(
  key: string,
  initial: T,
  serializer?: Serializer<T>,
): { current: T } {
  try {
    localStorage.getItem(key);
  } catch {
    return new MemoryState(initial);
  }
  return new PersistedState(key, initial, serializer && { serializer });
}
