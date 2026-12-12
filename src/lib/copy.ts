// ==========================================================
// copy.ts: the words the app shows, kept in one place.
// ==========================================================
import { formatMinutes } from "./format";
import type { DayTotals } from "./history.svelte";
import type { BreakKind, Phase } from "./timer.svelte";

/** The heading above the clock, per phase. */
export const PHASE_LABELS: Record<Phase, string> = {
  idle: "Ready",
  focus: "Focus",
  paused: "On hold",
  "focus-done": "Time's up",
  break: "Break",
  "break-done": "Back to it?",
};

/** The big button's label ("focus-done" shows the break length instead). */
export const BUTTON_LABELS: Record<Exclude<Phase, "focus-done">, string> = {
  idle: "Start focus",
  focus: "Pause",
  paused: "Resume",
  break: "Skip break",
  "break-done": "Start next session",
};

/** Said when a focus session ends. */
export const END_MESSAGES = [
  "One more tomato in the basket. 🍅",
  "Session complete. Your brain says thanks.",
  "Nice run! Stretch those legs.",
  "That's a wrap. Go refill your water.",
  "Level cleared. Rest before the next one. 🌱",
];

export const BREAK_MESSAGES: Record<BreakKind, string> = {
  short: "Stand up, stretch, look out of a window.",
  long: "Long break. You've earned it: go do something you enjoy. 🌿",
};

export function phaseLabel(phase: Phase, breakKind: BreakKind): string {
  if (phase === "break" && breakKind === "long") return "Long break";
  return PHASE_LABELS[phase];
}

const CHEERS = ["Nice!", "Well done!", "Lovely work!", "Every minute counts!"];

/** A day in the calendar, said kindly. `seed` keeps the cheer stable. */
export function daySummary(day: DayTotals, seed: number): string {
  if (day.focusMinutes === 0) return "A rest day. Rest is part of the work. 🌙";
  const sessions =
    day.sessions === 1 ? "1 session" : `${day.sessions} sessions`;
  return `${sessions}, ${formatMinutes(day.focusMinutes)} of focus. ${CHEERS[seed % CHEERS.length]}`;
}

/** The streak, in a few words. */
export function streakText(days: number): string {
  if (days === 0) return "Start a streak today 🌱";
  return days === 1 ? "1 day streak" : `${days} day streak`;
}
