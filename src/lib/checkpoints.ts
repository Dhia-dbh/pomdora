// ==========================================================
// checkpoints.ts: the running session, written down as it goes, so its
// focus time survives a closed tab, a crash or a power cut.
//
// Each checkpoint is kept twice, and the latest copy wins:
// - localStorage is written at once, even while the tab is closing, but
//   a browser that crashes can lose the last minute of it;
// - IndexedDB can't finish a write in a closing tab, but what it wrote
//   is on the disk, crash or not.
//
// The tab that runs a session holds a Web Lock on it. The browser lets go
// of the lock when that tab dies, however it dies: so a checkpoint nobody
// holds is a session that was cut off, not one running in another tab.
// ==========================================================
import { del, set, values, type UseStore } from "idb-keyval";
import type { BreakOffer } from "./breaks";
import { MINUTE } from "./format";
import type { Outcome, SessionRecord } from "./history.svelte";
import type { Plan } from "./plans.svelte";
import type { TimerState } from "./timer.svelte";

/** Everything needed to carry on with a session, or to save it. */
export interface Checkpoint extends TimerState {
  id: string; // the session's id, in the history too
  seen: number; // the last moment the timer was running for sure
  plan: Plan;
  shared: boolean; // a study room's timer, not only yours
  focusFrom: number;
  focusEndedAt: number;
  finishedEarlyAt: number | null;
  workedMs: number;
  offer: BreakOffer;
  breakAdjust: number;
  breakFrom: number;
  reminded: boolean;
}

// ===== What a checkpoint is worth =====

/** The focus done when the session was cut off (pauses don't count). */
export function focusedMs(cp: Checkpoint): number {
  const paused = cp.phase === "paused";
  if (cp.plan.free) {
    if (cp.phase === "focus-done") return cp.workedMs;
    return Math.max(0, (paused ? cp.pausedAt : cp.seen) - cp.focusFrom);
  }
  const planned = cp.plan.focus * MINUTE;
  if (cp.finishedEarlyAt !== null) return cp.finishedEarlyAt * MINUTE;
  if (cp.phase === "focus-done") return planned;
  const left = paused ? cp.remainingMs : cp.endTime - cp.seen;
  return Math.min(planned, Math.max(0, planned - left));
}

/** True when its focus was over: there's nothing left to resume. */
export function isFinished(cp: Checkpoint): boolean {
  if (cp.phase === "focus-done") return true;
  return !cp.plan.free && focusedMs(cp) >= cp.plan.focus * MINUTE;
}

/** The session as a history record, ended when it was cut off. */
export function toRecord(cp: Checkpoint, longestMin: number): SessionRecord {
  let outcome: Outcome = "abandoned";
  if (cp.finishedEarlyAt !== null) outcome = "early";
  else if (cp.plan.free || isFinished(cp)) outcome = "full";
  let end = Math.min(cp.seen, cp.endTime);
  if (cp.phase === "focus-done") end = cp.focusEndedAt;
  if (cp.phase === "paused") end = cp.pausedAt;
  return {
    id: cp.id,
    start: cp.startedAt,
    end,
    plannedMin: cp.plan.focus,
    workedMin: Math.min(longestMin, Math.floor(focusedMs(cp) / MINUTE)),
    pauses: cp.pausesUsed,
    outcome,
  };
}

// ===== The two copies =====
const PREFIX = "pomdora:live:";

/** "strict": a write is done once it's on the disk (for power cuts). */
function openStore(): UseStore | null {
  if (typeof indexedDB === "undefined") return null;
  const db = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("pomdora-live");
    request.onupgradeneeded = () => request.result.createObjectStore("live");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.catch(() => {}); // storage blocked: each use of the store handles it
  return async (mode, use) => {
    const tx = (await db).transaction("live", mode, { durability: "strict" });
    return use(tx.objectStore("live"));
  };
}
const store = openStore();

function parse(raw: string | null): Checkpoint | null {
  try {
    const cp = JSON.parse(raw ?? "null") as Checkpoint | null;
    if (!cp?.id || !cp.plan) return null;
    // The free timer has no end, and JSON has no Infinity
    cp.endTime ??= Infinity;
    cp.remainingMs ??= Infinity;
    return cp;
  } catch {
    return null;
  }
}

/** Every checkpoint, the latest copy of each, oldest first. */
async function readAll(): Promise<Checkpoint[]> {
  const raws: (string | null)[] = [];
  try {
    if (store) raws.push(...(await values<string>(store)));
  } catch {
    // IndexedDB blocked: localStorage may still have it
  }
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) raws.push(localStorage.getItem(key));
    }
  } catch {
    // storage blocked: nothing was saved there
  }
  const latest = new Map<string, Checkpoint>();
  for (const cp of raws.map(parse)) {
    if (cp && cp.seen >= (latest.get(cp.id)?.seen ?? 0)) latest.set(cp.id, cp);
  }
  return [...latest.values()].sort((a, b) => a.seen - b.seen);
}

// ===== Whose session it is =====

/** The sessions this tab holds, and how to let go of each. */
const held = new Map<string, () => void>();

/** Takes a session's lock; false when it's taken and we don't wait. */
function take(id: string, wait: boolean): Promise<boolean> {
  if (held.has(id)) return Promise.resolve(true);
  if (!navigator.locks) {
    held.set(id, () => {}); // a very old browser: no other tab in sight
    return Promise.resolve(true);
  }
  return new Promise((taken) => {
    navigator.locks
      .request(PREFIX + id, { ifAvailable: !wait }, (lock) => {
        if (!lock) return taken(false);
        // Held for as long as this promise is pending
        return new Promise<void>((release) => {
          held.set(id, release);
          taken(true);
        });
      })
      .catch(() => taken(false));
  });
}

/** This tab runs the session from now on. */
export function hold(id: string): void {
  void take(id, true);
}

/** Writes a checkpoint. False while the session's lock isn't ours yet. */
export function save(cp: Checkpoint): boolean {
  if (!held.has(cp.id)) return false;
  const raw = JSON.stringify(cp);
  try {
    localStorage.setItem(PREFIX + cp.id, raw);
  } catch {
    // blocked or full: IndexedDB may still take it
  }
  if (store) set(cp.id, raw, store).catch(() => {});
  return true;
}

/** The session is over and saved: its checkpoint can go. */
export function drop(id: string): void {
  try {
    localStorage.removeItem(PREFIX + id);
  } catch {
    // storage blocked: nothing was saved there
  }
  if (store) del(id, store).catch(() => {});
  held.get(id)?.();
  held.delete(id);
}

/**
 * Calls `found` for every session that was cut off, oldest first; then
 * keeps an eye on the ones running in other tabs, in case their tab dies.
 * Resolves after the first look.
 */
export async function watch(found: (cp: Checkpoint) => void): Promise<void> {
  const look = async (id: string, wait: boolean): Promise<boolean> => {
    if (held.has(id)) return true;
    if (!(await take(id, wait))) return false;
    // Ours now: cut off if it's still written down, over otherwise
    const cp = (await readAll()).find((c) => c.id === id);
    if (cp) found(cp);
    else drop(id);
    return true;
  };
  for (const { id } of await readAll()) {
    if (!(await look(id, false))) void look(id, true);
  }
  addEventListener("storage", ({ key, oldValue, newValue }) => {
    const started = key?.startsWith(PREFIX) && !oldValue && newValue;
    if (started) void look(key!.slice(PREFIX.length), true);
  });
}
