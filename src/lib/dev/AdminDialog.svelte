<script lang="ts">
  // ==========================================================
  // Admin (dev only): shortcuts for testing the timer and the rest.
  // Loaded only by the dev server (import.meta.env.DEV), never built.
  // ==========================================================
  import Button from "$lib/components/Button.svelte";
  import Dialog from "$lib/components/Dialog.svelte";
  import { cursor } from "$lib/cursor.svelte";
  import { addDays, dayKey } from "$lib/dates";
  import { formatTime, MINUTE } from "$lib/format";
  import { history } from "$lib/history.svelte";
  import { notify } from "$lib/notify.svelte";
  import { settings } from "$lib/settings.svelte";
  import { chime } from "$lib/sound";
  import { timer } from "$lib/timer.svelte";
  import { tour } from "$lib/tour.svelte";
  import { wallet } from "$lib/wallet.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let left = $state("00:10"); // mm:ss

  const focusing = $derived(
    timer.phase === "focus" || timer.phase === "paused",
  );
  /** Adaptive focus counts up: it has no time left to set. */
  const countingUp = $derived(timer.free && focusing);

  /** Ends the current phase now: the next tick does the rest. */
  function finishNow(): void {
    if (countingUp) return timer.takeBreak(); // Adaptive: no end time
    if (timer.phase === "paused") timer.resume();
    timer.endTime = Date.now();
  }

  /**
   * Study time, as if it had passed: Adaptive counts further up, a fixed
   * plan gets closer to its end. Starts focus if none is running.
   */
  function addStudy(minutes: number): void {
    if (timer.phase === "idle" || timer.phase === "break-done") {
      timer.startFocus();
    }
    if (timer.phase !== "focus" && timer.phase !== "paused") return;
    const ms = minutes * MINUTE;
    if (timer.free) timer.focusFrom -= ms;
    else if (timer.phase === "paused") {
      timer.remainingMs = Math.max(0, timer.remainingMs - ms);
    } else timer.endTime -= ms;
  }

  function replayTour(): void {
    if (timer.isRunning || timer.phase === "focus-done") timer.reset();
    open = false;
    tour.start();
  }

  /** The time left, as "mm:ss" (or just minutes). */
  function setLeft(text: string): void {
    const [m, s = "0"] = text.split(":");
    const ms = (Number(m) * 60 + Number(s)) * 1000;
    if (!Number.isFinite(ms)) return;
    if (timer.phase === "paused") timer.remainingMs = ms;
    else timer.endTime = Date.now() + ms;
  }

  /** Turns the break being offered (or running) into a long one. */
  function makeBreakLong(): void {
    timer.breakKind = "long";
    if (timer.phase === "break")
      timer.endTime = Date.now() + timer.breakMinutes * MINUTE;
  }

  /** Focus ends now, and the break that follows is long. */
  async function longBreakNext(): Promise<void> {
    if (timer.phase === "idle" || timer.phase === "break-done")
      timer.startFocus();
    timer.endTime = Date.now();
    await new Promise((r) => setTimeout(r, 400));
    makeBreakLong();
  }

  function ring(): void {
    chime(timer.phase === "break" ? "break-end" : "focus-end");
    timer.ringing = true;
    setTimeout(() => (timer.ringing = false), 8000);
  }

  /** A finished session right now, so things that need one can be tried. */
  function fakeSession(minutes = 25): void {
    const end = Date.now();
    const start = end - minutes * MINUTE;
    history.add({
      id: crypto.randomUUID(),
      start,
      end,
      plannedMin: minutes,
      workedMin: minutes,
      pauses: 0,
      outcome: "full",
    });
  }

  function showNicknamePrompt(): void {
    if (!history.sessions.some((r) => r.outcome !== "abandoned")) fakeSession();
    settings.current.nicknameAsked = false;
    open = false;
  }

  /** Sets the streak to `days` (ending yesterday), then reloads. */
  function setStreak(days: number): void {
    const today = dayKey();
    const list = Array.from({ length: days }, (_, i) => addDays(today, -1 - i));
    localStorage.setItem(
      "pomdora:streak",
      JSON.stringify({ days: list, frozen: [], freezes: 1 }),
    );
    localStorage.removeItem("pomdora:streak-checked");
    location.reload();
  }

  const section =
    "mt-5 mb-2 text-[0.8rem] font-extrabold tracking-wider text-muted uppercase first:mt-0";
  const row = "flex flex-wrap gap-2";
  const field =
    "w-24 rounded-[10px] border-[1.5px] border-line bg-bg px-3 py-2 font-semibold tabular-nums focus-ring";
</script>

<Dialog bind:open title="Admin (dev only)">
  <p class="rounded-[12px] bg-bg px-3 py-2 text-[0.88rem] text-muted">
    Only on the local dev server. Phase: <strong class="text-fg">
      {timer.phase}
    </strong>
    {#if countingUp}
      · studied:
      <strong class="text-fg tabular-nums">{formatTime(timer.elapsed)}</strong>
    {:else}
      · left:
      <strong class="text-fg tabular-nums">
        {formatTime(timer.remaining)}
      </strong>
    {/if}
    · break:
    <strong class="text-fg">
      {timer.breakMinutes} min ({timer.breakKind})
    </strong>
  </p>

  <h3 class={section}>Timer</h3>
  <div class={row}>
    <Button
      variant="quiet"
      onclick={() =>
        timer.phase === "idle" || timer.phase === "break-done"
          ? timer.startFocus()
          : finishNow()}
    >
      {timer.phase === "idle" || timer.phase === "break-done"
        ? "Start focus"
        : "Finish this phase now"}
    </Button>
    <Button variant="quiet" disabled={timer.free} onclick={longBreakNext}>
      Finish focus → long break
    </Button>
    <Button
      variant="quiet"
      disabled={timer.free ||
        (timer.phase !== "focus-done" && timer.phase !== "break")}
      onclick={makeBreakLong}
    >
      Make this break long
    </Button>
  </div>
  <div class={[row, "mt-3 items-center"]}>
    <span class="font-semibold">Time left</span>
    <input
      class={field}
      bind:value={left}
      disabled={countingUp}
      aria-label="Time left, minutes:seconds"
    />
    <Button variant="quiet" disabled={countingUp} onclick={() => setLeft(left)}>
      Set
    </Button>
    {#each ["00:10", "01:00", "01:59"] as preset (preset)}
      <Button
        variant="quiet"
        disabled={countingUp}
        onclick={() => setLeft(preset)}
      >
        {preset}
      </Button>
    {/each}
  </div>
  {#if countingUp}
    <p class="mt-1.5 text-[0.82rem] text-muted">
      Adaptive counts up, so there's no time left: add study time instead.
    </p>
  {/if}

  <h3 class={section}>Study time</h3>
  <div class={row}>
    {#each [1, 5, 15, 30, 60] as minutes (minutes)}
      <Button variant="quiet" onclick={() => addStudy(minutes)}>
        +{minutes} min
      </Button>
    {/each}
  </div>

  <h3 class={section}>Alarm and notifications</h3>
  <div class={row}>
    <Button variant="quiet" onclick={ring}>Ring the alarm</Button>
    <Button variant="quiet" onclick={() => notify("A test toast. Hello! 👋")}>
      Show a toast
    </Button>
    <Button
      variant="quiet"
      onclick={() => notify("A test desktop notification", "focus-end")}
    >
      Desktop notification (hide the tab)
    </Button>
  </div>

  <h3 class={section}>Coins, cursor, companion</h3>
  <div class={row}>
    <Button variant="quiet" onclick={() => wallet.earn(100, "from the admin")}>
      +100 coins
    </Button>
    <Button variant="quiet" onclick={() => cursor.bite(false)}>
      Bite the cursor (just for fun)
    </Button>
    <Button variant="quiet" onclick={() => cursor.bite(true)}>
      Bite the cursor (saved)
    </Button>
    <Button variant="quiet" onclick={() => cursor.track("focus-done", 1)}>
      Heal the cursor
    </Button>
    <Button variant="quiet" onclick={replayTour}>Replay the tour</Button>
    <Button variant="quiet" onclick={showNicknamePrompt}>
      Ask for the nickname again
    </Button>
    <Button
      variant="quiet"
      onclick={() => {
        open = false;
        dispatchEvent(new Event("pomdora:stroll"));
      }}
    >
      Send the companion on a stroll
    </Button>
  </div>

  <h3 class={section}>History and streak</h3>
  <div class={row}>
    <Button variant="quiet" onclick={() => fakeSession()}>
      Add a finished session
    </Button>
    {#each [2, 6, 13, 29] as days (days)}
      <Button variant="quiet" onclick={() => setStreak(days)}>
        Streak: {days} days
      </Button>
    {/each}
  </div>
</Dialog>
