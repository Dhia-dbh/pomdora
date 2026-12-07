// ==========================================================
// copy.ts: the words the app shows, kept in one place.
// ==========================================================
import { compareBreak, type BreakKind } from "./budget";
import type { Phase } from "./timer.svelte";

export const PHASE_LABELS: Record<Phase, string> = {
  idle: "Ready when you are",
  focus: "Focus",
  paused: "Paused",
  "focus-done": "Session done",
  break: "Break",
  "break-done": "Break's over",
};

/** The big button's label ("focus-done" shows the break length instead). */
export const BUTTON_LABELS: Record<Exclude<Phase, "focus-done">, string> = {
  idle: "Start focus",
  focus: "Pause",
  paused: "Resume",
  break: "Skip break",
  "break-done": "Start next session",
};

export const END_MESSAGES = [
  "Good enough. Ship it.",
  "That pixel can wait. Drink some water.",
  "Done is better than perfect. Break time.",
  "Step away from the keyboard. Slowly.",
  "You showed up and did the work. That counts. 🌱",
];

/** 1st, 2nd, 3rd+ extension: friendly nudges towards the break. */
export const EXTEND_MESSAGES = [
  "Okay, finish that thought. ✍️",
  "Last stretch. You've got this.",
  "Final stretch. Wrap it up, then rest: you've earned it. 🌿",
];

export const NO_BUDGET_MESSAGE =
  "You gave it your all. It's good enough. Break time. ☕";

export const BREAK_MESSAGES: Record<BreakKind, string> = {
  short: "Stand up, stretch, look out of a window.",
  long: "Long break. You've earned it: go do something you enjoy. 🌿",
};

/** The heading above the timer. */
export function phaseLabel(phase: Phase, breakKind: BreakKind): string {
  return phase === "break" && breakKind === "long"
    ? "Long break"
    : PHASE_LABELS[phase];
}

export function breakHint(
  chosen: number,
  recommended: number,
  worked: number,
): string {
  switch (compareBreak(chosen, recommended)) {
    case "shorter":
      return `💡 Short on time? That's okay. After ${worked} min of focus, though, about ${recommended} min usually helps your brain recover better.`;
    case "longer":
      return "💡 A longer break can help after hard work. Just come back when the timer ends. 😉";
    case "recommended":
      return `💡 About 1 minute of rest for every 5 you work is a good rhythm. For ${worked} min, that's ${recommended} min.`;
  }
}
