<script lang="ts">
  import { BREAK_MAX, BREAK_MIN } from "$lib/budget";
  import { breakHint } from "$lib/copy";
  import { timer } from "$lib/timer.svelte";

  /** Called by "Why this rhythm?", which opens the research section. */
  let { onwhy }: { onwhy: () => void } = $props();

  const stepper =
    "size-[2.6rem] cursor-pointer rounded-full border-[1.5px] border-break text-[1.3rem] font-extrabold text-break disabled:cursor-not-allowed disabled:opacity-35";
</script>

<div class="mt-6 max-w-[26rem] rounded-[18px] bg-break/9 px-5 py-4">
  <p class="mb-2.5 font-semibold">Break length</p>
  <div class="flex items-center justify-center gap-4">
    <button
      type="button"
      class={stepper}
      aria-label="Shorter break"
      disabled={timer.breakMinutes <= BREAK_MIN}
      onclick={() => timer.changeBreak(-1)}
    >
      −
    </button>
    <output
      class="min-w-20 text-[1.4rem] font-extrabold tabular-nums"
      aria-live="polite"
    >
      {timer.breakMinutes} min
    </output>
    <button
      type="button"
      class={stepper}
      aria-label="Longer break"
      disabled={timer.breakMinutes >= BREAK_MAX}
      onclick={() => timer.changeBreak(1)}
    >
      +
    </button>
  </div>
  <p class="mt-3.5 text-left text-[0.92rem] text-muted">
    {breakHint(timer.breakMinutes, timer.recommendedBreak, timer.workedMinutes)}
  </p>
  <a
    class="mt-1.5 inline-block text-[0.88rem] link"
    href="#why"
    onclick={onwhy}
  >
    Why this rhythm?
  </a>
</div>
