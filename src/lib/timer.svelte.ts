// ==========================================================
// timer.svelte.ts: the timer's state machine.
// The app is always in exactly one phase. Instead of counting down,
// it stores *when* the phase ends, so background tabs stay accurate.
// ==========================================================
import {
  BREAK_MAX,
  BREAK_MIN,
  PAUSE_MAX_MINUTES,
  SHOW_EXTEND_BEFORE_END_MINUTES,
  breakLength,
  extensionBudget,
  pauseBudget,
} from "./budget";
import {
  BUTTON_LABELS,
  END_MESSAGES,
  EXTEND_MESSAGES,
  NO_BUDGET_MESSAGE,
} from "./copy";
import { MINUTE, pick } from "./format";
import { history, type Outcome } from "./history.svelte";
import { session } from "./settings.svelte";
import { chime } from "./sound";

export type Phase =
  "idle" | "focus" | "paused" | "focus-done" | "break" | "break-done";

export class Timer {
  phase = $state<Phase>("idle");
  message = $state("Pick a session length and press Start.");
  now = $state(Date.now()); // refreshed on every tick
  endTime = $state(0); // the moment (in ms) when the phase ends
  remainingMs = $state(0); // frozen time left while paused
  pauseEndsAt = $state(0); // the moment the current pause ends by itself
  pausesUsed = $state(0);
  extensionUsed = $state(0); // extra minutes used this session
  breakMinutes = $state(5); // the break the user will take
  recommendedBreak = $state(5);
  #extensionsCount = 0; // how often "+" was pressed this session
  #startedAt = 0; // when this focus session started
  #focusEndedAt = 0; // when its focus time (extra time included) ran out

  // ===== Values computed from the state =====
  get sessionMinutes(): number {
    return session.current;
  }
  get extraBudget(): number {
    return extensionBudget(this.sessionMinutes);
  }
  get pauseBudget(): number {
    return pauseBudget(this.sessionMinutes);
  }
  get pausesLeft(): number {
    return this.pauseBudget - this.pausesUsed;
  }
  get extraLeft(): number {
    return this.extraBudget - this.extensionUsed;
  }
  get workedMinutes(): number {
    return this.sessionMinutes + this.extensionUsed;
  }
  get isRunning(): boolean {
    return (
      this.phase === "focus" ||
      this.phase === "paused" ||
      this.phase === "break"
    );
  }
  get remaining(): number {
    if (this.phase === "paused") return this.remainingMs;
    return Math.max(0, this.endTime - this.now);
  }
  /** What the big clock shows. */
  get displayMs(): number {
    if (this.phase === "idle" || this.phase === "break-done") {
      return this.sessionMinutes * MINUTE;
    }
    return this.phase === "focus-done" ? 0 : this.remaining;
  }
  /** How much of the phase is done: 0 = nothing, 1 = everything. */
  get progress(): number {
    if (this.phase === "idle") return 0;
    if (this.phase === "focus-done" || this.phase === "break-done") return 1;
    const minutes =
      this.phase === "break" ? this.breakMinutes : this.workedMinutes;
    const done = 1 - this.remaining / (minutes * MINUTE);
    return Math.min(1, Math.max(0, done));
  }
  /** The part of the ring that came from extensions. */
  get extraFraction(): number {
    if (this.phase === "break" || this.phase === "break-done") return 0;
    return this.extensionUsed / this.workedMinutes;
  }
  get inOvertime(): boolean {
    return (
      this.phase === "focus" &&
      this.progress > this.sessionMinutes / this.workedMinutes
    );
  }
  /** The +5 / +10 box: in the last 2 minutes, or when the session has ended. */
  get showExtend(): boolean {
    const nearEnd =
      this.phase === "focus" &&
      this.remaining <= SHOW_EXTEND_BEFORE_END_MINUTES * MINUTE;
    return (nearEnd || this.phase === "focus-done") && this.extraBudget > 0;
  }
  /** When the pauses are used up, the Pause button can't be clicked. */
  get primaryDisabled(): boolean {
    return this.phase === "focus" && this.pausesLeft <= 0;
  }
  get primaryLabel(): string {
    if (this.phase === "focus-done")
      return `Start ${this.breakMinutes}-min break`;
    if (this.primaryDisabled) return "No pauses left";
    return BUTTON_LABELS[this.phase];
  }

  // ===== Actions =====
  #clock(): number {
    return (this.now = Date.now());
  }

  #clearSession(): void {
    this.pausesUsed = 0;
    this.extensionUsed = 0;
    this.#extensionsCount = 0;
  }

  /** Saves the session that is ending to the history. */
  #saveSession(outcome: Outcome): void {
    const now = this.#clock();
    const workedMin =
      outcome === "abandoned"
        ? Math.floor((this.workedMinutes * MINUTE - this.remaining) / MINUTE)
        : this.workedMinutes;
    if (workedMin < 1) return; // reset straight away: nothing to remember
    history.add({
      id: crypto.randomUUID(),
      start: this.#startedAt,
      end: outcome === "abandoned" ? now : this.#focusEndedAt,
      plannedMin: this.sessionMinutes,
      workedMin,
      extraMin: this.extensionUsed,
      pauses: this.pausesUsed,
      outcome,
    });
  }

  startFocus(): void {
    this.#clearSession();
    this.phase = "focus";
    this.#startedAt = this.#clock();
    this.endTime = this.#startedAt + this.sessionMinutes * MINUTE;
    this.message = "Focus. One thing at a time.";
  }

  setSession(minutes: number): void {
    if (this.isRunning) return;
    session.current = minutes;
    this.phase = "idle";
    this.message = `${minutes} minutes it is. Press Start when you're ready.`;
  }

  pause(): void {
    if (this.phase !== "focus" || this.pausesLeft <= 0) return;
    const now = this.#clock();
    this.remainingMs = this.endTime - now;
    this.pauseEndsAt = now + PAUSE_MAX_MINUTES * MINUTE;
    this.pausesUsed++;
    this.phase = "paused";
    this.message = `Paused. The timer continues in ${PAUSE_MAX_MINUTES} minutes either way.`;
  }

  resume(auto = false): void {
    if (this.phase !== "paused") return;
    this.endTime = this.#clock() + this.remainingMs;
    this.phase = "focus";
    this.message = auto
      ? "Pause over. Back to it."
      : "Welcome back. Where were we?";
  }

  extend(minutes: number): void {
    if (minutes > this.extraLeft) return; // not enough budget
    if (this.phase === "focus-done") {
      this.endTime = this.#clock() + minutes * MINUTE; // already over: overtime starts now
      this.phase = "focus";
    } else if (this.phase === "focus") {
      this.endTime += minutes * MINUTE; // still running: just move the end
    } else {
      return;
    }
    this.message =
      EXTEND_MESSAGES[
        Math.min(this.#extensionsCount, EXTEND_MESSAGES.length - 1)
      ];
    this.extensionUsed += minutes;
    this.#extensionsCount++;
  }

  reset(): void {
    if (this.phase === "focus" || this.phase === "paused") {
      this.#saveSession("abandoned");
    } else if (this.phase === "focus-done") {
      this.#saveSession("full"); // finished, just no break
    }
    this.#clearSession();
    this.phase = "idle";
    this.message = "Reset. Start again whenever you're ready.";
  }

  finishFocus(): void {
    this.#focusEndedAt = this.endTime;
    this.recommendedBreak = breakLength(this.workedMinutes);
    this.breakMinutes = this.recommendedBreak;
    this.phase = "focus-done";
    this.message = this.extraLeft > 0 ? pick(END_MESSAGES) : NO_BUDGET_MESSAGE;
  }

  startBreak(): void {
    if (this.phase !== "focus-done") return;
    this.#saveSession("full");
    this.phase = "break";
    this.endTime = this.#clock() + this.breakMinutes * MINUTE;
    this.message = "Stand up, stretch, look out of a window.";
  }

  finishBreak(): void {
    this.phase = "break-done";
    this.message = "Break's over. Ready for the next one?";
  }

  changeBreak(delta: number): void {
    if (this.phase !== "focus-done") return;
    this.breakMinutes = Math.min(
      BREAK_MAX,
      Math.max(BREAK_MIN, this.breakMinutes + delta),
    );
  }

  /** The big button (and the Space key). */
  primaryAction(): void {
    switch (this.phase) {
      case "idle":
      case "break-done":
        return this.startFocus();
      case "focus":
        return this.pause();
      case "paused":
        return this.resume();
      case "focus-done":
        return this.startBreak();
      case "break":
        return this.finishBreak(); // "Skip break"
    }
  }

  // ===== The tick: runs 4 times per second =====
  tick(): void {
    const now = this.#clock();
    if (this.phase === "focus" && now >= this.endTime) {
      this.finishFocus();
      chime("focus-end");
    } else if (this.phase === "break" && now >= this.endTime) {
      this.finishBreak();
      chime("break-end");
    } else if (this.phase === "paused" && now >= this.pauseEndsAt) {
      this.resume(true); // the 3 minutes are over
    }
  }

  /** Starts ticking; returns a function that stops it. */
  start(): () => void {
    const id = setInterval(() => this.tick(), 250);
    return () => clearInterval(id);
  }
}

export const timer = new Timer();
