// ==========================================================
// timer.svelte.ts: the timer's state machine.
// The app is always in exactly one phase. Instead of counting down,
// it stores *when* the phase ends, so background tabs stay accurate.
// ==========================================================
import {
  BREAK_LIMITS,
  PAUSE_MAX_MINUTES,
  SHOW_EXTEND_BEFORE_END_MINUTES,
  breakKindAfter,
  breakLength,
  extensionBudget,
  pauseBudget,
  type BreakKind,
} from "./budget";
import {
  BREAK_MESSAGES,
  BUTTON_LABELS,
  END_MESSAGES,
  EXTEND_MESSAGES,
  NO_BUDGET_MESSAGE,
  phaseLabel,
} from "./copy";
import { PASS_FROM, PRICES } from "./coins";
import { dayKey } from "./dates";
import { MINUTE, pick } from "./format";
import { history, type Outcome } from "./history.svelte";
import { notify } from "./notify.svelte";
import { persisted } from "./persisted.svelte";
import { plans, type Plan } from "./plans.svelte";
import { settings } from "./settings.svelte";
import { streak } from "./streak.svelte";
import { wallet } from "./wallet.svelte";
import type { AlarmKind } from "./audio/alarms";
import { chime } from "./sound";

/** What the big button does in each phase, in words (for room votes). */
const PRIMARY_ACTIONS: Record<Phase, string> = {
  idle: "start a session",
  "break-done": "start a session",
  focus: "pause",
  paused: "resume",
  "focus-done": "start the break",
  break: "skip the break",
};

/** The shared part of the timer, sent to the others in a study room. */
export interface TimerState {
  phase: Phase;
  endTime: number;
  remainingMs: number;
  pauseEndsAt: number;
  pausesUsed: number;
  extensionUsed: number;
  breakMinutes: number;
  recommendedBreak: number;
  breakKind: BreakKind;
  startedAt: number;
}

/** While the alarm rings, it chimes again this often. */
const CHIME_EVERY_MS = 2500;

/**
 * The long-break cycle counts today's finished sessions from `base`. After
 * a stop, a gap longer than the long break starts a fresh cycle.
 */
const cycle = persisted("pomdora:cycle", { day: "", base: 0, stoppedAt: 0 });

/** A heads-up this long before a pause ends by itself. */
const PAUSE_WARNING_MS = 30 * 1000;

export type Phase =
  "idle" | "focus" | "paused" | "focus-done" | "break" | "break-done";

export class Timer {
  phase = $state<Phase>("idle");
  message = $state("Pick a plan and press Start.");
  now = $state(Date.now()); // refreshed on every tick
  endTime = $state(0); // the moment (in ms) when the phase ends
  remainingMs = $state(0); // frozen time left while paused
  pauseEndsAt = $state(0); // the moment the current pause ends by itself
  pausesUsed = $state(0);
  extensionUsed = $state(0); // extra minutes used this session
  breakMinutes = $state(5); // the break the user will take
  recommendedBreak = $state(5);
  breakKind = $state<BreakKind>("short");
  ringing = $state(false); // the alarm is going off
  #ringKind: AlarmKind = "focus-end";
  #ringUntil = 0; // when the alarm stops by itself
  #nextChime = 0;
  #autoExtended = false; // the automatic +5 happens once per session
  #finishedEarlyAt: number | null = null; // minutes worked, with the pass
  #pauseWarned = false; // "the pause ends in 30 s" was said
  #extensionsCount = 0; // how often "+" was pressed this session
  #startedAt = 0; // when this focus session started
  #focusEndedAt = 0; // when its focus time (extra time included) ran out

  /**
   * Set by a shared study room: decides whether, and when, a user's action
   * runs (only the host, or after a vote...). Without a room, actions run.
   */
  gate: ((action: string, run: () => void) => void) | null = null;
  /** A shared room's plan, the same for everyone in it. */
  planOverride = $state<Plan | null>(null);

  // ===== Values computed from the state =====
  get plan(): Plan {
    return this.planOverride ?? plans.current;
  }
  get sessionMinutes(): number {
    return this.plan.focus;
  }
  get phaseLabel(): string {
    return phaseLabel(this.phase, this.breakKind);
  }
  /** Where we are in the long-break cycle: 0 = no session done yet. */
  get cycleDone(): number {
    const every = this.plan.longEvery;
    if (this.phase === "break" && this.breakKind === "long") return every;
    return this.#cycleSessions % every;
  }
  /** Today's finished sessions in this cycle (since a fresh start). */
  get #cycleSessions(): number {
    const { day, base } = cycle.current;
    return history.today.sessions - (day === dayKey() ? base : 0);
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
    return this.#finishedEarlyAt ?? this.sessionMinutes + this.extensionUsed;
  }
  /** How much of the planned session (extra time not counted) is done. */
  get plannedDone(): number {
    if (this.phase !== "focus") return 0;
    const elapsed = this.workedMinutes * MINUTE - this.remaining;
    return elapsed / (this.sessionMinutes * MINUTE);
  }
  /** The "Good enough pass" can be used in the last 20 % of the session. */
  get canFinishEarly(): boolean {
    return this.plannedDone >= PASS_FROM && this.plannedDone < 1;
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
    if (this.phase === "focus-done") {
      const kind = this.breakKind === "long" ? "long break" : "break";
      return `Start ${this.breakMinutes}-min ${kind}`;
    }
    if (this.primaryDisabled) return "No pauses left";
    return BUTTON_LABELS[this.phase];
  }

  // ===== Actions =====
  #clock(): number {
    return (this.now = Date.now());
  }

  #clearSession(): void {
    this.#autoExtended = false;
    this.#finishedEarlyAt = null;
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
    const record = {
      id: crypto.randomUUID(),
      start: this.#startedAt,
      end: outcome === "abandoned" ? now : this.#focusEndedAt,
      plannedMin: this.sessionMinutes,
      workedMin,
      extraMin: this.extensionUsed,
      pauses: this.pausesUsed,
      outcome,
    };
    history.add(record);
    streak.note(record);
    const firstFinished =
      outcome !== "abandoned" && history.today.sessions === 1;
    wallet.onSession(record, firstFinished);
    wallet.onStreak(streak.length);
  }

  startFocus(): void {
    // Stopped for longer than a long break: a fresh cycle, from session one
    const { stoppedAt } = cycle.current;
    const fresh =
      stoppedAt > 0 &&
      this.#clock() - stoppedAt > this.plan.longBreak * MINUTE &&
      this.#cycleSessions > 0;
    if (fresh) {
      cycle.current = {
        day: dayKey(),
        base: history.today.sessions,
        stoppedAt: 0,
      };
    } else if (stoppedAt > 0) {
      cycle.current = { ...cycle.current, stoppedAt: 0 };
    }
    this.#clearSession();
    this.phase = "focus";
    this.#startedAt = this.#clock();
    this.endTime = this.#startedAt + this.sessionMinutes * MINUTE;
    this.message = fresh
      ? "A fresh start: a new round begins. 🌱"
      : "Focus. One thing at a time.";
  }

  setPlan(id: string): void {
    if (this.isRunning || this.planOverride) return; // a room's plan rules
    plans.select(id);
    this.phase = "idle";
    this.message = `${this.plan.name}: ${this.plan.focus} minutes it is. Press Start when you're ready.`;
  }

  pause(): void {
    if (this.phase !== "focus" || this.pausesLeft <= 0) return;
    const now = this.#clock();
    this.remainingMs = this.endTime - now;
    this.pauseEndsAt = now + PAUSE_MAX_MINUTES * MINUTE;
    this.#pauseWarned = false;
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

  #act(action: string, run: () => void): void {
    if (this.gate) this.gate(action, run);
    else run();
  }

  extend(minutes: number): void {
    if (minutes > this.extraLeft) return; // not enough budget
    this.stopAlarm();
    this.#act(`add ${minutes} minutes`, () => this.#extend(minutes));
  }

  #extend(minutes: number): void {
    if (minutes > this.extraLeft) return;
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
    this.stopAlarm();
    this.#act("reset", () => this.#reset());
  }

  #reset(): void {
    if (this.phase === "focus" || this.phase === "paused") {
      this.#saveSession("abandoned");
    } else if (this.phase === "focus-done") {
      this.#saveSession(this.#outcome); // finished, just no break
    }
    this.#clearSession();
    this.phase = "idle";
    this.message = "Stopped. A full session is ready when you are.";
    cycle.current = { ...cycle.current, stoppedAt: this.#clock() };
  }

  get #outcome(): Outcome {
    return this.#finishedEarlyAt === null ? "full" : "early";
  }

  /**
   * The "Good enough pass": ends the session now, in its last 20 %, for
   * coins. It counts as finished; only the time worked is recorded.
   */
  finishEarly(): boolean {
    if (!this.canFinishEarly || !wallet.spend(PRICES.pass)) return false;
    const worked = this.workedMinutes * MINUTE - this.remaining;
    this.#finishedEarlyAt = Math.floor(worked / MINUTE);
    this.endTime = this.#clock();
    this.finishFocus();
    this.message = "Good enough! You finished early, and that's fine. 🌿";
    return true;
  }

  finishFocus(): void {
    this.#focusEndedAt = this.endTime;
    const { focus, shortBreak, longBreak, longEvery } = this.plan;
    this.breakKind = breakKindAfter(this.#cycleSessions, longEvery);
    const planned = this.breakKind === "long" ? longBreak : shortBreak;
    this.recommendedBreak = this.#clampBreak(
      breakLength(planned, focus, this.workedMinutes),
    );
    this.breakMinutes = this.recommendedBreak;
    this.phase = "focus-done";
    this.message = this.extraLeft > 0 ? pick(END_MESSAGES) : NO_BUDGET_MESSAGE;
  }

  startBreak(): void {
    if (this.phase !== "focus-done") return;
    this.#saveSession(this.#outcome);
    this.phase = "break";
    this.endTime = this.#clock() + this.breakMinutes * MINUTE;
    this.message = BREAK_MESSAGES[this.breakKind];
  }

  finishBreak(): void {
    this.phase = "break-done";
    this.message = "Break's over. Ready for the next one?";
  }

  #clampBreak(minutes: number): number {
    const { min, max } = BREAK_LIMITS[this.breakKind];
    return Math.min(max, Math.max(min, minutes));
  }

  changeBreak(delta: number): void {
    if (this.phase !== "focus-done") return;
    this.#act(delta > 0 ? "lengthen the break" : "shorten the break", () => {
      this.breakMinutes = this.#clampBreak(this.breakMinutes + delta);
    });
  }

  /** The big button (and the Space key). */
  primaryAction(): void {
    this.stopAlarm();
    this.#act(PRIMARY_ACTIONS[this.phase], () => this.#primary());
  }

  #primary(): void {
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

  // ===== Study rooms: sharing the timer =====
  snapshot(): TimerState {
    return {
      phase: this.phase,
      endTime: this.endTime,
      remainingMs: this.remainingMs,
      pauseEndsAt: this.pauseEndsAt,
      pausesUsed: this.pausesUsed,
      extensionUsed: this.extensionUsed,
      breakMinutes: this.breakMinutes,
      recommendedBreak: this.recommendedBreak,
      breakKind: this.breakKind,
      startedAt: this.#startedAt,
    };
  }

  /**
   * Takes on the room's timer. Everyone keeps their own history, so a
   * change that ends a session saves it here too.
   */
  restore(s: TimerState): void {
    const was = this.phase;
    const sessionOver = ["break", "break-done", "idle"].includes(s.phase);
    if (sessionOver && was === "focus-done") {
      this.#saveSession(this.#outcome);
    } else if (sessionOver && (was === "focus" || was === "paused")) {
      if (s.phase === "idle") {
        this.#saveSession("abandoned"); // someone reset it mid-session
      } else {
        // The room's session ended a moment before this clock noticed
        this.#focusEndedAt = this.endTime;
        this.#saveSession("full");
      }
    }
    if (s.phase === "focus" && s.startedAt !== this.#startedAt)
      this.#clearSession();
    this.#startedAt = s.startedAt;
    this.phase = s.phase;
    this.endTime = s.endTime;
    this.remainingMs = s.remainingMs;
    this.pauseEndsAt = s.pauseEndsAt;
    this.pausesUsed = s.pausesUsed;
    this.extensionUsed = s.extensionUsed;
    this.breakMinutes = s.breakMinutes;
    this.recommendedBreak = s.recommendedBreak;
    this.breakKind = s.breakKind;
    this.#clock();
  }

  // ===== The alarm =====
  #ring(kind: AlarmKind): void {
    const now = this.#clock();
    const seconds = settings.current.alarmSeconds;
    this.ringing = true;
    this.#ringKind = kind;
    this.#ringUntil = seconds > 0 ? now + seconds * 1000 : Infinity;
    this.#nextChime = now + CHIME_EVERY_MS;
    chime(kind);
  }

  stopAlarm(): void {
    this.ringing = false;
  }

  /** Focus time is up: extend, start the break, or wait, as the settings say. */
  #focusTimeUp(): void {
    // In a shared room, the room decides: no one's own automatic settings
    const { autoExtend, autoBreak } = this.gate
      ? { autoExtend: false, autoBreak: false }
      : settings.current;
    if (autoExtend && !this.#autoExtended && this.extraLeft >= 5) {
      this.#autoExtended = true;
      this.#extend(5);
      this.message = "5 more minutes, as you asked. Finish that thought. ✍️";
      return;
    }
    this.finishFocus();
    this.#ring("focus-end");
    notify(
      `Session done! Nice work. Time for a ${this.breakMinutes}-min ${this.breakKind === "long" ? "long break" : "break"}. ☕`,
      "focus-end",
    );
    if (autoBreak) this.startBreak();
  }

  #breakTimeUp(): void {
    this.finishBreak();
    this.#ring("break-end");
    notify("Break's over. Ready when you are! 🍅", "break-end");
    if (settings.current.autoFocus && !this.gate) this.startFocus();
  }

  // ===== The tick: runs 4 times per second =====
  tick(): void {
    const now = this.#clock();
    if (this.ringing && now >= this.#ringUntil) {
      this.stopAlarm();
    } else if (this.ringing && now >= this.#nextChime) {
      chime(this.#ringKind);
      this.#nextChime = now + CHIME_EVERY_MS;
    }

    if (this.phase === "focus" && now >= this.endTime) {
      this.#focusTimeUp();
    } else if (this.phase === "break" && now >= this.endTime) {
      this.#breakTimeUp();
    } else if (this.phase === "paused" && now >= this.pauseEndsAt) {
      this.resume(true); // the 3 minutes are over
    } else if (
      this.phase === "paused" &&
      !this.#pauseWarned &&
      this.pauseEndsAt - now <= PAUSE_WARNING_MS
    ) {
      this.#pauseWarned = true;
      notify("Your pause ends in 30 seconds. 🙂", "pause-ending");
    }
  }

  /** Starts ticking; returns a function that stops it. */
  start(): () => void {
    const id = setInterval(() => this.tick(), 250);
    return () => clearInterval(id);
  }
}

export const timer = new Timer();
