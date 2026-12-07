<script lang="ts">
  import { BREAK_LIMITS } from "$lib/budget";
  import { breakHint } from "$lib/copy";
  import { timer } from "$lib/timer.svelte";
  import Stepper from "./Stepper.svelte";

  /** Called by "Why this rhythm?", which opens the research section. */
  let { onwhy }: { onwhy: () => void } = $props();

  const limits = $derived(BREAK_LIMITS[timer.breakKind]);
</script>

<div class="mt-6 max-w-[26rem] rounded-[18px] bg-break/9 px-5 py-4">
  <p class="mb-2.5 font-semibold">
    {timer.breakKind === "long" ? "Long break length" : "Break length"}
  </p>
  <Stepper
    label="Break length"
    tone="break"
    value={timer.breakMinutes}
    min={limits.min}
    max={limits.max}
    onchange={(delta) => timer.changeBreak(delta)}
  />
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
