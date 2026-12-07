// ==========================================================
// settings.svelte.ts: the user's choices, remembered between visits.
// ==========================================================
import { prefersReducedMotion } from "svelte/motion";
import type { AlarmSound } from "./audio/alarms";
import type { AmbientSound } from "./audio/ambient";
import type { BoxId, HatId } from "./companion";
import type { Flavour } from "./cursor";
import type { WeekStart } from "./dates";
import { persisted } from "./persisted.svelte";

/** The minutes one "+" button adds. */
export const EXTEND_STEPS = [5, 10] as const;

export type Motion = "system" | "reduced" | "full";
export type Layout = "rail" | "drawer" | "dock";

/** Every option in the settings panel, with its default. */
export const DEFAULT_SETTINGS = {
  alarmSeconds: 10, // how long the alarm rings; 0 = until it's stopped
  autoBreak: false, // start the break when focus ends
  autoFocus: false, // start the next session when the break ends
  autoExtend: false, // add 5 extra minutes once, when focus ends
  streakMinimum: 25, // the shortest session that keeps a streak going
  weekStarts: "monday" as WeekStart, // the first day in calendars
  alarmSound: "chime" as AlarmSound,
  alarmVolume: 0.7, // 0 to 1
  ambient: "none" as AmbientSound | "none",
  ambientVolume: 0.5,
  ambientInBreaks: false, // keep the background sound playing in breaks
  // Desktop notifications, one switch each (see DESKTOP_NOTICES)
  notify: { "focus-end": true, "break-end": true, "pause-ending": true },
  notifyOffered: false, // the "only these notifications" card was answered
  motion: "system" as Motion,
  layout: "rail" as Layout, // where the sidebar lives
  cursor: "classic" as Flavour,
  systemCursor: false, // use the computer's own cursor instead
  companion: true, // the tomato in the corner
  companionHat: "" as HatId | "", // "" = no hat
  companionBox: "wood" as BoxId,
  nickname: "", // what the companion calls you
  nicknameAsked: false, // the "What should I call you?" screen was answered
};

export type Settings = typeof DEFAULT_SETTINGS;

/** The saved settings. Options added in later versions get their default. */
export const settings = persisted<Settings>(
  "pomdora:settings",
  DEFAULT_SETTINGS,
  {
    serialize: JSON.stringify,
    deserialize: (raw) => ({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) }),
  },
);

/** True when animations should be calm: the user's choice, or the system's. */
export function calmMotion(): boolean {
  const { motion } = settings.current;
  return (
    motion === "reduced" ||
    (motion === "system" && prefersReducedMotion.current)
  );
}
