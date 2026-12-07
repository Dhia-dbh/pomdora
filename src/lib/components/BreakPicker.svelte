<script lang="ts">
  import { BREAK_LIMITS } from "$lib/budget";
  import { breakHint } from "$lib/copy";
  import { timer } from "$lib/timer.svelte";
  import Stepper from "./Stepper.svelte";

  /** Called by "Why?", which opens the research section. */
  let { onwhy }: { onwhy: () => void } = $props();

  const limits = $derived(BREAK_LIMITS[timer.breakKind]);
</script>

<div class="grid justify-items-center gap-1">
  <div class="flex items-center gap-3 rounded-full bg-break/9 py-1 ps-4 pe-1">
    <span class="font-semibold">
      {timer.breakKind === "long" ? "Long break" : "Break"}
    </span>
    <Stepper
      label="Break length"
      tone="break"
      compact
      value={timer.breakMinutes}
      min={limits.min}
      max={limits.max}
      onchange={(delta) => timer.changeBreak(delta)}
    />
  </div>
  <p class="text-[0.82rem] text-muted">
    {breakHint(timer.breakMinutes, timer.recommendedBreak, timer.workedMinutes)}
    <a class="link" href="#why" onclick={onwhy}>Why?</a>
  </p>
</div>
