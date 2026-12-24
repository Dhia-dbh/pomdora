// ==========================================================
// timer.svelte.ts: the timer's state machine.
// The app is always in exactly one phase. Instead of counting down,
// it stores *when* the phase ends, so background tabs stay accurate.
// On the Free plan, focus counts up instead: it stores when focus
// started (moved on by pauses), and the break is earned from it.
// The running session is written down as it goes (checkpoints.ts). One
// that was cut off (a closed tab, a crash, a sleeping computer) comes
// back as a question: carry on, or save it as it is?
// ==========================================================
import { on } from "svelte/events";
import {
  BREAK_MESSAGES,
  BUTTON_LABELS,
  END_MESSAGES,
  phaseLabel,
} from "./copy";
import {
  BREAK_ADJUST,
  chosenBreak,
  NEW_ROUND,
  offerBreaks,
  SHORTEST_BREAK,
  type BreakOffer,
  type Round,
} from "./breaks";
import * as checkpoints from "./checkpoints";
import type { Checkpoint } from "./checkpoints";
import { earnsFinishBonus, PASS_FROM, PRICES } from "./coins";
import { dayKey } from "./dates";
import {
  formatElapsed,
  formatMinutes,
  formatTime,
  MINUTE,
  pick,
} from "./format";
import { history, type Outcome, type SessionRecord } from "./history.svelte";
import { notify, toasts } from "./notify.svelte";
import { savedRoom } from "./online/rooms";
import { persisted } from "./persisted.svelte";
import { plans, type Plan } from "./plans.svelte";
import { settings } from "./settings.svelte";
import { streak } from "./streak.svelte";
import { wallet } from "./wallet.svelte";
import type { AlarmKind } from "./audio/alarms";
import { chime } from "./sound";

export type Phase =
  "idle" | "focus" | "paused" | "focus-done" | "break" | "break-done";

export type BreakKind = "short" | "long";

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
  pausedAt: number;
  pausesUsed: number;
  breakKind: BreakKind;
  startedAt: number;
}

/** While the alarm rings, it chimes again this often. */
const CHIME_EVERY_MS = 2500;

const HOUR = 60 * MINUTE;

/** A free session longer than this is saved as this long (16 h, the
 *  most the server accepts in a day): a timer left running overnight. */
export const LONGEST_FREE_MIN = 16 * 60;

/** The running session is written down this often (and on any change). */
const CHECKPOINT_EVERY_MS = 5000;
/** The clock jumped by more than this while focusing: the computer slept,
 *  or the browser hung. (Background tabs tick once a minute, so not less.) */
const AWAY_MS = 2 * MINUTE;
/** The same, where a stopped page says nothing about you: a phone with its
 *  screen off, or a tab the browser froze to save power. */
const AWAY_FROZEN_MS = HOUR;
/** Less focus than this isn't worth a question. */
const WORTH_ASKING_MS = 10 * 1000;
/** A session from another day can be resumed for this long. */
const RESUME_WITHIN_MS = 4 * HOUR;

/**
 * The long-break cycle counts today's finished sessions from `base`. After
 * a stop, a gap longer than the long break starts a fresh cycle.
 */
const cycle = persisted("pomdora:cycle", { day: "", base: 0, stoppedAt: 0 });

/** The free timer's current round: its sessions and the breaks taken. */
const freeRound = persisted<Round & { day: string }>("pomdora:free-round", {
  ...NEW_ROUND,
  day: "",
});

// Older versions kept an extra-time pool here; it's gone
try {
  localStorage.removeItem("pomdora:extra-spent");
} catch {
  // storage blocked: nothing to clean up
}

export class Timer {
  phase = $state<Phase>("idle");
  message = $state("Pick a plan and press Start.");
  now = $state(Date.now()); // refreshed on every tick
  endTime = $state(0); // the moment (in ms) when the phase ends
  remainingMs = $state(0); // frozen time left while paused
  pausedAt = $state(0); // when the current pause started
  pausesUsed = $state(0);
  breakKind = $state<BreakKind>("short");
  ringing = $state(false); // the alarm is going off
  /** Why it rings: a phase ended, or a free session ran past the reminder. */
  ringReason = $state<"end" | "overboard">("end");
  /** Free plan: the "remind me if I go overboard" question is showing. */
  asking = $state(false);
  #reminded = false; // this session's overboard reminder has rung
  #ringKind: AlarmKind = "focus-end";
  #ringUntil = 0; // when the alarm stops by itself
  #chimesLeft = Infinity; // for a ring of a set number of chimes
  #nextChime = 0;
  #finishedEarlyAt: number | null = null; // minutes worked, with the pass
  #startedAt = 0; // when this focus session started
  #focusEndedAt = 0; // when its focus time ran out
  // ===== The free timer =====
  focusFrom = $state(0); // when focus would have started with no pauses
  #workedMs = $state(0); // the focus done, once a free session ended
  /** The breaks that session earned (`long` only when one is due). */
  offer = $state<BreakOffer>({ short: SHORTEST_BREAK, long: null });
  breakAdjust = $state(0); // the user's − / + on the earned break
  #breakFrom = 0; // when the current break started
  // ===== Sessions that were cut off =====
  /** A session that was cut off, until the user (or the room) decides. */
  interrupted = $state<Checkpoint | null>(null);
  #id = ""; // this session's id, here and in the history
  #lastSeen = Date.now(); // the last time we were running for sure
  #frozen = false; // the browser said it's freezing this tab
  #written = { id: "", state: "", at: 0 }; // the last checkpoint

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
  /** True on the Free plan: focus counts up, and the break is earned. */
  get free(): boolean {
    return !!this.plan.free;
  }
  /** The plan's break: the long one every `longEvery`-th session. On the
   *  Free plan, the break the session earned. */
  get breakMinutes(): number {
    if (this.free) {
      return chosenBreak(this.offer, this.breakKind, this.breakAdjust);
    }
    const { shortBreak, longBreak } = this.plan;
    return this.breakKind === "long" ? longBreak : shortBreak;
  }
  /** Free plan: how long this session has focused so far (pauses don't count). */
  get elapsed(): number {
    if (!this.free) return 0;
    if (this.phase === "focus") return Math.max(0, this.now - this.focusFrom);
    if (this.phase === "paused") {
      return Math.max(0, this.pausedAt - this.focusFrom);
    }
    return this.phase === "focus-done" ? this.#workedMs : 0;
  }
  /** Free plan: the hours completed, so the ring can start a new lap. */
  get lap(): number {
    return Math.floor(this.elapsed / HOUR);
  }
  get phaseLabel(): string {
    // Free: focus ended because you chose to, so nothing is "up"
    if (this.free && this.phase === "focus-done") return "Nice work";
    return phaseLabel(this.phase, this.breakKind);
  }
  /** Where we are in the long-break cycle: 0 = no session done yet. */
  get cycleDone(): number {
    const every = this.plan.longEvery;
    if (this.phase === "break" && this.breakKind === "long") return every;
    if (this.free) return Math.min(this.round.sessions, every);
    return this.#cycleSessions % every;
  }
  /** The free timer's round so far (a new one each day). */
  get round(): Round {
    const { day, ...round } = freeRound.current;
    return day === dayKey() ? round : { ...NEW_ROUND };
  }
  /** Today's finished sessions in this cycle (since a fresh start). */
  get #cycleSessions(): number {
    const { day, base } = cycle.current;
    return history.today.sessions - (day === dayKey() ? base : 0);
  }
  get workedMinutes(): number {
    if (this.free) {
      return Math.min(LONGEST_FREE_MIN, Math.floor(this.elapsed / MINUTE));
    }
    return this.#finishedEarlyAt ?? this.sessionMinutes;
  }
  /** How much of the session is done, while it runs. */
  get sessionDone(): number {
    if (this.phase !== "focus" || this.free) return 0;
    return 1 - this.remaining / (this.sessionMinutes * MINUTE);
  }
  /** The finish-early pass can be used in the last 20 % of the session. */
  get canFinishEarly(): boolean {
    return this.sessionDone >= PASS_FROM && this.sessionDone < 1;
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
  /** How long the current pause has lasted. */
  get pausedFor(): number {
    return this.phase === "paused" ? Math.max(0, this.now - this.pausedAt) : 0;
  }
  /** What the big clock shows. */
  get displayMs(): number {
    if (this.free && this.phase !== "break") return this.elapsed;
    if (this.phase === "idle" || this.phase === "break-done") {
      return this.sessionMinutes * MINUTE;
    }
    return this.phase === "focus-done" ? 0 : this.remaining;
  }
  /** The big clock, as text: time left, or on the Free plan time focused. */
  get clockText(): string {
    const counting = this.free && this.phase !== "break";
    return counting
      ? formatElapsed(this.displayMs)
      : formatTime(this.displayMs);
  }
  /** How much of the phase is done: 0 = nothing, 1 = everything. On the
   *  Free plan, focus sweeps the ring once an hour, like a minute hand. */
  get progress(): number {
    if (this.phase === "idle") return 0;
    if (this.free && (this.phase === "focus" || this.phase === "paused")) {
      return (this.elapsed % HOUR) / HOUR;
    }
    if (this.phase === "focus-done" || this.phase === "break-done") return 1;
    const minutes =
      this.phase === "break" ? this.breakMinutes : this.sessionMinutes;
    const done = 1 - this.remaining / (minutes * MINUTE);
    return Math.min(1, Math.max(0, done));
  }
  get primaryLabel(): string {
    if (this.phase === "focus-done") {
      const kind = this.breakKind === "long" ? "long break" : "break";
      return `Start ${this.breakMinutes}-min ${kind}`;
    }
    return BUTTON_LABELS[this.phase];
  }

  // ===== Actions =====
  #clock(): number {
    return (this.now = Date.now());
  }

  #clearSession(): void {
    this.#finishedEarlyAt = null;
    this.#reminded = false;
    this.pausesUsed = 0;
  }

  /** Saves the session that is ending. */
  #saveSession(outcome: Outcome): void {
    const now = this.#clock();
    const workedMin =
      outcome === "abandoned"
        ? Math.floor((this.sessionMinutes * MINUTE - this.remaining) / MINUTE)
        : this.workedMinutes;
    if (workedMin < 1) return; // reset straight away: nothing to remember
    this.#record({
      id: this.#id || crypto.randomUUID(),
      start: this.#startedAt,
      end: outcome === "abandoned" ? now : this.#focusEndedAt,
      plannedMin: this.sessionMinutes, // 0 on the Free plan
      workedMin,
      pauses: this.pausesUsed,
      outcome,
    });
  }

  /** Adds a session to the history, with the streak and coins it earns. */
  #record(record: SessionRecord): void {
    // One that was cut off on another day isn't part of today's round
    if (record.plannedMin === 0 && dayKey(record.end) === dayKey()) {
      this.#addToRound(record.workedMin);
    }
    history.add(record);
    streak.note(record);
    // The day's first bonus goes to its first session that earns a bonus
    const minimum = settings.current.streakMinimum;
    const earns = (r: SessionRecord) => earnsFinishBonus(r, minimum);
    const firstFinished =
      earns(record) &&
      history.onDay(dayKey(record.start)).filter(earns).length === 1;
    wallet.onSession(record, firstFinished);
    wallet.onStreak(streak.length);
  }

  startFocus(): void {
    // Stopped for longer than a long break: a fresh cycle, from session one
    const { stoppedAt } = cycle.current;
    const longBreak = this.free
      ? settings.current.free.longestLong
      : this.plan.longBreak;
    const started = this.free
      ? this.round.sessions > 0
      : this.#cycleSessions > 0;
    const fresh =
      stoppedAt > 0 &&
      this.#clock() - stoppedAt > longBreak * MINUTE &&
      started;
    if (fresh && this.free) this.#newRound();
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
    this.#id = crypto.randomUUID();
    this.#startedAt = this.#clock();
    this.focusFrom = this.#startedAt;
    // Free: no end time; the session ends when you take a break
    this.endTime = this.free
      ? Infinity
      : this.#startedAt + this.sessionMinutes * MINUTE;
    this.message = fresh
      ? "A fresh start: a new round begins. 🌱"
      : "Focus. One thing at a time.";
  }

  setPlan(id: string): void {
    if (this.isRunning || this.planOverride) return; // a room's plan rules
    plans.select(id);
    this.phase = "idle";
    this.message = this.free
      ? "Adaptive: focus until you need a break, then take the one you earned."
      : `${this.plan.name}: ${this.plan.focus} minutes it is. Press Start when you're ready.`;
  }

  /** Freezes the clock until Resume: as often and as long as you need. */
  pause(): void {
    if (this.phase !== "focus") return;
    this.pausedAt = this.#clock();
    this.remainingMs = this.endTime - this.pausedAt;
    this.pausesUsed++;
    this.phase = "paused";
    this.message = "Paused. The clock waits for you.";
  }

  resume(): void {
    if (this.phase !== "paused") return;
    const now = this.#clock();
    if (this.free) this.focusFrom += now - this.pausedAt;
    this.endTime = now + this.remainingMs;
    this.phase = "focus";
    this.message = "Welcome back. Where were we?";
  }

  #act(action: string, run: () => void): void {
    if (this.gate) this.gate(action, run);
    else run();
  }

  reset(): void {
    this.stopAlarm();
    this.#act("reset", () => this.#reset());
  }

  #reset(): void {
    if (this.phase === "break") this.#noteBreakTaken();
    const stoppedFree =
      this.free && (this.phase === "focus" || this.phase === "paused");
    if (stoppedFree) {
      // On the Free plan every stop finishes the session: no target missed
      this.#endFreeFocus();
      this.#saveSession("full");
    } else if (this.phase === "focus" || this.phase === "paused") {
      this.#saveSession("abandoned");
    } else if (this.phase === "focus-done") {
      this.#saveSession(this.#outcome); // finished, just no break
    }
    this.#clearSession();
    this.phase = "idle";
    this.message = stoppedFree
      ? "Stopped. Every minute counted. 🌱"
      : "Stopped. A full session is ready when you are.";
    cycle.current = { ...cycle.current, stoppedAt: this.#clock() };
  }

  get #outcome(): Outcome {
    return this.#finishedEarlyAt === null ? "full" : "early";
  }

  /**
   * The finish-early pass: ends the session now, in its last 20 %, for
   * coins. It counts as finished; only the time worked is recorded.
   */
  finishEarly(): boolean {
    if (!this.canFinishEarly || !wallet.spend(PRICES.pass)) return false;
    const worked = this.sessionMinutes * MINUTE - this.remaining;
    this.#finishedEarlyAt = Math.floor(worked / MINUTE);
    this.endTime = this.#clock();
    this.finishFocus();
    this.message = "Wrapped up early. Nice work! 🌿";
    return true;
  }

  finishFocus(): void {
    this.#focusEndedAt = this.endTime;
    if (!this.free) this.breakKind = this.#nextBreakKind;
    this.phase = "focus-done";
    this.message = pick(END_MESSAGES);
  }

  /** Free plan: freezes the focus done, and the breaks it earned. */
  #endFreeFocus(): void {
    this.#workedMs = this.elapsed;
    this.endTime = this.#focusEndedAt = this.#clock();
    this.offer = offerBreaks(
      this.round,
      this.workedMinutes,
      history.today.focusMinutes,
      settings.current.free,
    );
    this.breakKind = this.offer.long === null ? "short" : "long";
    this.breakAdjust = 0;
  }

  /** Free plan: the session counts toward its round once it's saved. */
  #addToRound(workedMin: number): void {
    const round = this.round;
    freeRound.current = {
      day: dayKey(),
      sessions: round.sessions + 1,
      focusMin: round.focusMin + workedMin,
      breakMin: round.breakMin,
      dayFocusAtStart:
        round.sessions === 0
          ? history.today.focusMinutes
          : round.dayFocusAtStart,
    };
  }

  #newRound(): void {
    freeRound.current = { ...NEW_ROUND, day: dayKey() };
  }

  /** Free plan: a break ended (or was skipped): note the time it took. */
  #noteBreakTaken(): void {
    if (!this.free) return;
    if (this.breakKind === "long") return this.#newRound();
    const taken = Math.min(
      this.breakMinutes,
      Math.round((this.#clock() - this.#breakFrom) / MINUTE),
    );
    const round = this.round;
    freeRound.current = {
      ...round,
      day: dayKey(),
      breakMin: round.breakMin + Math.max(0, taken),
    };
  }

  /** Free plan: the long break that's offered, or the short one instead. */
  chooseBreak(kind: BreakKind): void {
    if (!this.free || this.phase !== "focus-done") return;
    if (kind === "long" && this.offer.long === null) return;
    this.breakKind = kind;
    this.breakAdjust = 0;
  }

  /** Free plan: a little shorter or longer than earned (±5 min, ≥ 5 min). */
  adjustBreak(delta: number): void {
    if (!this.free || this.phase !== "focus-done") return;
    const next = Math.min(
      BREAK_ADJUST,
      Math.max(-BREAK_ADJUST, this.breakAdjust + delta),
    );
    const base = chosenBreak(this.offer, this.breakKind, 0);
    this.breakAdjust = Math.max(next, SHORTEST_BREAK - base);
  }

  get #nextBreakKind(): BreakKind {
    return (this.#cycleSessions + 1) % this.plan.longEvery === 0
      ? "long"
      : "short";
  }

  /**
   * Free plan: ends focus now and offers the break it earned, which can
   * be adjusted (and, when due, be a long one) before it starts. Focus
   * counted so far is the session; there's no target to miss.
   */
  takeBreak(): void {
    if (!this.free || (this.phase !== "focus" && this.phase !== "paused")) {
      return;
    }
    this.stopAlarm();
    this.#endFreeFocus();
    this.finishFocus();
    const worked = this.workedMinutes;
    this.message =
      this.offer.long === null
        ? `${worked} min of focus earned a ${this.offer.short}-min break. ☕`
        : `${worked} min of focus, and a long break is yours. 🌿`;
  }

  startBreak(): void {
    if (this.phase !== "focus-done") return;
    this.#saveSession(this.#outcome);
    this.phase = "break";
    this.#breakFrom = this.#clock();
    this.endTime = this.#breakFrom + this.breakMinutes * MINUTE;
    this.message = BREAK_MESSAGES[this.breakKind];
  }

  finishBreak(): void {
    this.#noteBreakTaken();
    this.phase = "break-done";
    this.message = "Break's over. Ready for the next one?";
  }

  /** The big button (and the Space key). */
  primaryAction(): void {
    // The overboard reminder ringing: the button just quiets it
    if (this.ringing && this.phase === "focus") return this.stopAlarm();
    this.stopAlarm();
    this.#act(PRIMARY_ACTIONS[this.phase], () => this.#primary());
  }

  #primary(): void {
    switch (this.phase) {
      case "idle":
      case "break-done":
        // Free, the first time: ask about the overboard reminder first
        if (this.free && !settings.current.overboardAsked && !this.gate) {
          this.asking = true;
          return;
        }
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
      pausedAt: this.pausedAt,
      pausesUsed: this.pausesUsed,
      breakKind: this.breakKind,
      startedAt: this.#startedAt,
    };
  }

  /**
   * Takes on the room's timer. Everyone keeps their own history, so a
   * change that ends a session saves it here too.
   */
  restore(s: TimerState): void {
    const mine = this.interrupted;
    const goesOn =
      mine?.startedAt === s.startedAt && ["focus", "paused"].includes(s.phase);
    if (goesOn)
      this.interrupted = null; // back in it, nothing lost
    else if (mine) this.#keepInterrupted(mine);
    const sessionOver = ["break", "break-done", "idle"].includes(s.phase);
    const was = this.phase;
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
    if (s.phase === "focus" && s.startedAt !== this.#startedAt) {
      this.#clearSession();
    }
    if (goesOn) this.#id = mine!.id;
    else if (s.startedAt !== this.#startedAt) this.#id = crypto.randomUUID();
    this.#startedAt = s.startedAt;
    this.phase = s.phase;
    this.endTime = s.endTime;
    this.remainingMs = s.remainingMs;
    this.pausedAt = s.pausedAt ?? 0;
    this.pausesUsed = s.pausesUsed;
    this.breakKind = s.breakKind;
    this.#clock();
  }

  /** Free plan: the answer to the overboard question, then focus starts. */
  answerOverboard(on: boolean, minutes: number): void {
    settings.current.overboard = { on, minutes };
    settings.current.overboardAsked = true;
    this.asking = false;
    if (this.phase === "idle" || this.phase === "break-done") {
      this.startFocus();
    }
  }

  // ===== The alarm =====
  /** Rings for the alarm setting's time, or exactly `times` chimes. */
  #ring(kind: AlarmKind, times?: number): void {
    const now = this.#clock();
    const seconds = settings.current.alarmSeconds;
    this.ringing = true;
    this.ringReason = "end";
    this.#ringKind = kind;
    // A set number of chimes counts them down; otherwise it rings for a time
    this.#chimesLeft = times ? times - 1 : Infinity;
    this.#ringUntil = times || seconds <= 0 ? Infinity : now + seconds * 1000;
    this.#nextChime = now + CHIME_EVERY_MS;
    chime(kind);
  }

  stopAlarm(): void {
    this.ringing = false;
  }

  /** Focus time is up: the alarm rings, and the break may start by itself. */
  #focusTimeUp(): void {
    this.finishFocus();
    this.#ring("focus-end");
    notify(
      `Session done! Nice work. Time for a ${this.breakMinutes}-min ${this.breakKind === "long" ? "long break" : "break"}. ☕`,
      "focus-end",
    );
    // In a shared room, the room decides: no one's own automatic settings
    if (settings.current.autoBreak && !this.gate) this.startBreak();
  }

  /**
   * Free plan: focus went past the reminder. The alarm chimes 3 times,
   * once per session, and the timer keeps counting.
   */
  #overboard(): void {
    this.#reminded = true;
    this.#ring("focus-end", 3);
    this.ringReason = "overboard";
    const focused = formatMinutes(this.workedMinutes);
    this.message = `${focused} of focus. A break would feel great now. ☕`;
    notify(
      `You've been focusing for ${focused}. A break would feel great now. ☕`,
      "overboard",
    );
  }

  #breakTimeUp(): void {
    this.finishBreak();
    this.#ring("break-end");
    notify("Break's over. Ready when you are! 🍅", "break-end");
    if (settings.current.autoFocus && !this.gate) this.startFocus();
  }

  // ===== Every 250 ms: check the clock against endTime =====
  tick(): void {
    const now = this.#clock();
    if (this.ringing && now >= this.#ringUntil) {
      this.stopAlarm();
    } else if (this.ringing && now >= this.#nextChime) {
      if (this.#chimesLeft <= 0) {
        this.stopAlarm();
      } else {
        chime(this.#ringKind);
        this.#chimesLeft--;
        this.#nextChime = now + CHIME_EVERY_MS;
      }
    }

    const { overboard } = settings.current;
    if (
      this.free &&
      this.phase === "focus" &&
      overboard.on &&
      !this.#reminded &&
      this.elapsed >= overboard.minutes * MINUTE
    ) {
      this.#overboard();
    } else if (this.phase === "focus" && now >= this.endTime) {
      this.#focusTimeUp();
    } else if (this.phase === "break" && now >= this.endTime) {
      this.#breakTimeUp();
    }
  }

  /** Starts ticking; returns a function that stops it. */
  start(): () => void {
    this.#lastSeen = Date.now();
    const id = setInterval(() => this.#pulse(), 250);
    // The last chances to write the session down before the page goes
    const leaving = () => this.#pulse(true);
    const off = [
      on(window, "pagehide", leaving),
      on(document, "visibilitychange", () => document.hidden && leaving()),
      on(document, "freeze", () => {
        leaving();
        this.#frozen = true;
      }),
      // Brought back by the Back button, as it was when it was left: its
      // session may have gone on elsewhere since
      on(window, "pageshow", (event) => event.persisted && location.reload()),
    ];
    return () => {
      clearInterval(id);
      for (const stop of off) stop();
    };
  }

  // ===== Sessions that were cut off =====
  /** One heartbeat: were we away? Then tick, and write the session down. */
  #pulse(leaving = false): void {
    const now = Date.now();
    const limit =
      this.#frozen || matchMedia("(pointer: coarse)").matches
        ? AWAY_FROZEN_MS
        : AWAY_MS;
    // In a shared room the clock is everyone's: it runs on without you
    const away = now - this.#lastSeen > limit && !this.gate;
    if (away && this.phase === "focus") this.#cutOff();
    this.#frozen = false;
    this.#lastSeen = now;
    if (!leaving) this.tick();
    this.#writeDown(leaving);
  }

  #checkpoint(): Checkpoint {
    return {
      ...this.snapshot(),
      id: this.#id,
      seen: this.#lastSeen,
      plan: this.plan,
      shared: !!this.gate,
      focusFrom: this.focusFrom,
      focusEndedAt: this.#focusEndedAt,
      finishedEarlyAt: this.#finishedEarlyAt,
      workedMs: this.#workedMs,
      offer: this.offer,
      breakAdjust: this.breakAdjust,
      breakFrom: this.#breakFrom,
      reminded: this.#reminded,
    };
  }

  /** Writes the session down when it changed, and every few seconds. */
  #writeDown(now = false): void {
    const live = this.isRunning || this.phase === "focus-done";
    const { id, state, at } = this.#written;
    if (id && (!live || id !== this.#id)) {
      checkpoints.drop(id); // over, and in the history
      this.#written = { id: "", state: "", at: 0 };
    }
    if (!live || !this.#id) return;
    if (id !== this.#id) checkpoints.hold(this.#id);
    const next = `${this.phase} ${this.pausesUsed} ${this.breakAdjust}`;
    const due = this.#lastSeen - at >= CHECKPOINT_EVERY_MS;
    if (!now && !due && id === this.#id && state === next) return;
    if (checkpoints.save(this.#checkpoint())) {
      this.#written = { id: this.#id, state: next, at: this.#lastSeen };
    }
  }

  /** We were away mid-focus: the session waits where we last saw it. */
  #cutOff(): void {
    const cp = this.#checkpoint();
    checkpoints.save(cp);
    this.#written = { id: "", state: "", at: 0 }; // kept until the answer
    this.stopAlarm();
    this.#clearSession();
    this.phase = "idle";
    this.message = "Your session is waiting for you.";
    this.#ask(cp);
  }

  /** Looks for sessions that were cut off. Call it once, on opening. */
  async recover(): Promise<void> {
    await history.ready;
    await checkpoints.watch((cp) => this.#found(cp));
  }

  #found(cp: Checkpoint): void {
    const now = this.#clock();
    if (cp.phase === "break") return this.#foundBreak(cp);
    const saved = history.sessions.some((r) => r.id === cp.id);
    if (saved || checkpoints.focusedMs(cp) < WORTH_ASKING_MS) {
      return checkpoints.drop(cp.id);
    }
    const recent =
      dayKey(cp.startedAt) === dayKey() || now - cp.seen < RESUME_WITHIN_MS;
    const hasPlan = plans.all.some((p) => p.id === cp.plan.id);
    if (cp.shared && savedRoom()) {
      this.interrupted = cp; // the room says if it goes on: see restore()
    } else if (recent && hasPlan && !checkpoints.isFinished(cp)) {
      this.#ask(cp);
    } else {
      this.#keepInterrupted(cp);
    }
  }

  /** A break goes on by the clock, whether we're here or not. */
  #foundBreak(cp: Checkpoint): void {
    const today = dayKey(cp.breakFrom) === dayKey();
    if (cp.shared || !today || this.phase !== "idle") {
      return checkpoints.drop(cp.id);
    }
    this.#carryOn(cp);
    if (this.now < cp.endTime) {
      this.message = BREAK_MESSAGES[cp.breakKind];
      return;
    }
    this.#noteBreakTaken();
    this.#clearSession();
    this.phase = "idle";
    checkpoints.drop(cp.id);
  }

  /** One question at a time: an older session is saved as it is. */
  #ask(cp: Checkpoint): void {
    if (this.interrupted) this.#keepInterrupted(this.interrupted);
    this.interrupted = cp;
  }

  /** The cut-off session to ask about now, if it's a good moment. */
  get toAsk(): Checkpoint | null {
    const free = this.phase === "idle" || this.phase === "break-done";
    return free && !this.interrupted?.shared ? this.interrupted : null;
  }

  /** Saves a cut-off session with the focus it had; returns its minutes. */
  #keep(cp: Checkpoint): number {
    const record = checkpoints.toRecord(cp, LONGEST_FREE_MIN);
    if (this.interrupted?.id === cp.id) this.interrupted = null;
    if (record.workedMin >= 1) this.#record(record);
    if (!this.isRunning) {
      cycle.current = { ...cycle.current, stoppedAt: record.end };
    }
    checkpoints.drop(cp.id);
    return record.workedMin;
  }

  /** The same, with a note, when there was nothing to ask. */
  #keepInterrupted(cp: Checkpoint): void {
    const minutes = this.#keep(cp);
    if (minutes < 1) return;
    toasts.show(
      `Your last session was cut off. Its ${formatMinutes(minutes)} of focus are saved. 🌱`,
      9000,
    );
  }

  /** The room isn't coming back: its cut-off session is yours to keep. */
  roomGone(): void {
    if (this.interrupted?.shared) this.#keepInterrupted(this.interrupted);
  }

  /** Puts the timer back exactly where a checkpoint left it. */
  #carryOn(cp: Checkpoint): void {
    if (cp.plan.id !== plans.current.id) plans.select(cp.plan.id);
    this.#id = cp.id;
    this.#startedAt = cp.startedAt;
    this.phase = cp.phase;
    this.endTime = cp.endTime;
    this.remainingMs = cp.remainingMs;
    this.pausedAt = cp.pausedAt;
    this.pausesUsed = cp.pausesUsed;
    this.breakKind = cp.breakKind;
    this.focusFrom = cp.focusFrom;
    this.#focusEndedAt = cp.focusEndedAt;
    this.#finishedEarlyAt = cp.finishedEarlyAt;
    this.#workedMs = cp.workedMs;
    this.offer = cp.offer;
    this.breakAdjust = cp.breakAdjust;
    this.#breakFrom = cp.breakFrom;
    this.#reminded = cp.reminded;
    this.#clock();
  }

  /**
   * The answer to "Your session was interrupted":
   * - "resume": carry on from there; the time away isn't focus.
   * - "count": you kept focusing, so the time away counts too.
   * - "hold": not now. It waits, paused, and nothing is lost.
   * - "finish": save it with the focus it had.
   */
  answerInterrupted(answer: "resume" | "count" | "hold" | "finish"): void {
    const cp = this.interrupted;
    if (!cp) return;
    if (answer === "finish") {
      const minutes = this.#keep(cp);
      this.phase = "idle";
      this.message =
        minutes < 1
          ? "Stopped. A full session is ready when you are."
          : `${formatMinutes(minutes)} of focus saved. Every minute counted. 🌱`;
      return;
    }
    this.interrupted = null;
    this.#carryOn(cp);
    if (cp.phase === "focus" && answer !== "count") {
      // As if you had paused at the moment it was cut off
      this.phase = "paused";
      this.pausedAt = cp.seen;
      this.remainingMs = cp.endTime - cp.seen;
    }
    if (answer === "resume") this.resume();
    else if (answer === "hold") {
      this.message = "Paused where you left off. The clock waits for you.";
    } else this.message = "Welcome back. That time counts too.";
  }
}

export const timer = new Timer();
