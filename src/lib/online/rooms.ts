// ==========================================================
// rooms.ts: study rooms, as data and small pure functions.
// ==========================================================
import type { Plan } from "../plans.svelte";
import type { BreakKind, Phase, TimerState } from "../timer.svelte";

/** Where the room you're in is remembered, to rejoin it after a reload. */
export const ROOM_KEY = "pomdora:room";

/** The id of the room to rejoin, if any. */
export function savedRoom(): string | null {
  try {
    return localStorage.getItem(ROOM_KEY);
  } catch {
    return null;
  }
}

export type RoomMode = "apart" | "host" | "anyone" | "vote";

/** The four ways a room's clock can be controlled. */
export const MODES: Record<RoomMode, { name: string; about: string }> = {
  apart: {
    name: "Together, apart",
    about: "Everyone runs their own timer. You see how the others are doing.",
  },
  host: {
    name: "Host leads",
    about: "One timer for all. Only the host starts, pauses or skips.",
  },
  anyone: {
    name: "Anyone can",
    about: "One timer for all, and anyone can start, pause or skip.",
  },
  vote: {
    name: "Vote",
    about:
      "One timer for all. A change happens when most of the room agrees within 15 s.",
  },
};

export interface RoomRow {
  id: string;
  name: string;
  mode: RoomMode;
  host: string;
  code: string;
  plan: Omit<Plan, "id" | "name">;
  timer: TimerState | null;
}

export type Status =
  "studying" | "paused" | "short-break" | "long-break" | "resting";

export const STATUS_LABELS: Record<Status, string> = {
  studying: "Studying",
  paused: "Paused",
  "short-break": "Short break",
  "long-break": "Long break",
  resting: "Resting",
};

/** What a member is doing, from their timer. */
export function statusOf(phase: Phase, breakKind: BreakKind): Status {
  switch (phase) {
    case "focus":
      return "studying";
    case "paused":
      return "paused";
    case "break":
      return breakKind === "long" ? "long-break" : "short-break";
    default:
      return "resting";
  }
}

/** Initials for a member's little circle: "Sam Lee" -> "SL". */
export function initials(nickname: string): string {
  const words = nickname.trim().split(/\s+/).filter(Boolean);
  return (
    words.length > 1 ? words[0][0] + words[1][0] : nickname.slice(0, 2)
  ).toUpperCase();
}
