// ==========================================================
// rooms.ts: study rooms, as data and small pure functions.
// ==========================================================
import type { BreakKind } from "../budget";
import type { Plan } from "../plans.svelte";
import type { Phase, TimerState } from "../timer.svelte";

export type RoomMode = "apart" | "host" | "anyone" | "vote";

/** The four ways a room's clock can be controlled. */
export const MODES: Record<RoomMode, { name: string; about: string }> = {
  apart: {
    name: "Together, apart",
    about: "Everyone runs their own timer. You see how the others are doing.",
  },
  host: {
    name: "Host leads",
    about: "One timer for all. Only the host starts, pauses or extends it.",
  },
  anyone: {
    name: "Anyone can",
    about: "One timer for all, and anyone can pause or extend it.",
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
  "studying" | "paused" | "extra" | "short-break" | "long-break" | "resting";

export const STATUS_LABELS: Record<Status, string> = {
  studying: "Studying",
  paused: "Paused",
  extra: "Extra time",
  "short-break": "Short break",
  "long-break": "Long break",
  resting: "Resting",
};

/** What a member is doing, from their timer. */
export function statusOf(
  phase: Phase,
  breakKind: BreakKind,
  inOvertime: boolean,
): Status {
  switch (phase) {
    case "focus":
      return inOvertime ? "extra" : "studying";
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
