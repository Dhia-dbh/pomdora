// ==========================================================
// settings.svelte.ts: the user's choices, remembered between visits.
// ==========================================================
import { prefersReducedMotion } from "svelte/motion";
import type { AlarmSound } from "./audio/alarms";
import type { AmbientSound } from "./audio/ambient";
import { FREE_DEFAULTS, tidyOptions } from "./breaks";
import type { BoxId, HatId } from "./companion";
import type { Flavour } from "./cursor";
import type { WeekStart } from "./dates";
import { persisted } from "./persisted.svelte";

export type Motion = "system" | "reduced" | "full";
export type Layout = "rail" | "drawer" | "dock";

/** Every option in the settings panel, with its default. */
export const DEFAULT_SETTINGS = {
  alarmSeconds: 10, // how long the alarm rings; 0 = until it's stopped
  autoBreak: false, // start the break when focus ends
  autoFocus: false, // start the next session when the break ends
  streakMinimum: 25, // the shortest session that keeps a streak going
  free: { ...FREE_DEFAULTS }, // the free timer's breaks (advanced)
  // Free timer: a nudge when a session runs long (asked once, then here)
  overboard: { on: false, minutes: 90 },
  overboardAsked: false,
  weekStarts: "monday" as WeekStart, // the first day in calendars
  alarmSound: "chime" as AlarmSound,
  alarmVolume: 0.7, // 0 to 1
  ambient: "none" as AmbientSound | "none",
  ambientVolume: 0.5,
  ambientInBreaks: false, // keep the background sound playing in breaks
  // Desktop notifications, one switch each (see DESKTOP_NOTICES)
  notify: { "focus-end": true, "break-end": true, overboard: true },
  notifyOffered: false, // the "only these notifications" card was answered
  // Somewhere quiet (a library, a muted device): notifications instead of
  // sound, also when the window is just behind another one
  quietMode: false,
  quietAsked: { times: 0, lastAt: 0, done: false }, // "Somewhere quiet?"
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

/**
 * Saved settings, read back. Options added in later versions get their
 * default, including new ones inside the grouped options.
 */
export function readSettings(raw: string): Settings {
  const saved = JSON.parse(raw) as Partial<Settings>;
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    notify: { ...DEFAULT_SETTINGS.notify, ...saved.notify },
    overboard: { ...DEFAULT_SETTINGS.overboard, ...saved.overboard },
    quietAsked: { ...DEFAULT_SETTINGS.quietAsked, ...saved.quietAsked },
    free: tidyOptions({ ...DEFAULT_SETTINGS.free, ...saved.free }),
  };
}

/** The saved settings. */
export const settings = persisted<Settings>(
  "pomdora:settings",
  DEFAULT_SETTINGS,
  { serialize: JSON.stringify, deserialize: readSettings },
);

/** True when animations should be calm: the user's choice, or the system's. */
export function calmMotion(): boolean {
  const { motion } = settings.current;
  return (
    motion === "reduced" ||
    (motion === "system" && prefersReducedMotion.current)
  );
}
