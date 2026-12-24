<script lang="ts">
  import { focusedMs, type Checkpoint } from "$lib/checkpoints";
  import { formatClock, formatMinutes, MINUTE } from "$lib/format";
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";
  import Dialog from "./Dialog.svelte";

  let { cp }: { cp: Checkpoint } = $props();

  /** After this long, "I kept focusing" would only be a slip. */
  const COUNT_UP_TO_MS = 4 * 60 * MINUTE;

  const seconds = $derived(Math.floor(focusedMs(cp) / 1000));
  const focused = $derived(
    seconds < 60 ? `${seconds} s` : formatMinutes(Math.floor(seconds / 60)),
  );
  const away = $derived(Math.max(0, timer.now - cp.seen));
  const awayMin = $derived(Math.floor(away / MINUTE));
  const ago = $derived(
    awayMin < 1 ? "just now" : `${formatMinutes(awayMin)} ago`,
  );

  // What the time away would add: on a plan, never past its end
  const extraMin = $derived(
    cp.phase === "focus" && away <= COUNT_UP_TO_MS
      ? Math.floor(Math.min(away, cp.endTime - cp.seen) / MINUTE)
      : 0,
  );
</script>

<!-- Closing it (Esc, a click outside) loses nothing: the session is paused -->
<Dialog
  bind:open={() => true, (open) => !open && timer.answerInterrupted("hold")}
  title="Your session was interrupted"
>
  <p>
    Pomdora stopped at {formatClock(cp.seen)}, {ago}.
    <strong>
      Your {focused} of focus {seconds === 1 ? "is" : "are"} safe.
    </strong>
  </p>
  <p class="mt-2 text-muted">Want to pick up where you left off?</p>
  <div class="mt-5 flex flex-wrap gap-2">
    <Button onclick={() => timer.answerInterrupted("resume")}>Resume</Button>
    <Button variant="quiet" onclick={() => timer.answerInterrupted("finish")}>
      Finish here
    </Button>
  </div>
  {#if extraMin >= 1}
    <p class="mt-4 text-[0.92rem] text-muted">
      Kept focusing while Pomdora was away?
      <button
        type="button"
        class="cursor-pointer rounded-md link focus-ring"
        onclick={() => timer.answerInterrupted("count")}
      >
        Count those {formatMinutes(extraMin)} too
      </button>
    </p>
  {/if}
</Dialog>
