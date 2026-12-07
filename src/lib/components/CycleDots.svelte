<script lang="ts">
  import { timer } from "$lib/timer.svelte";

  const every = $derived(timer.plan.longEvery);
  // The session in progress, or the next one (1-based)
  const current = $derived(Math.min(timer.cycleDone + 1, every));
</script>

<div
  class="mt-3 flex items-center gap-2 text-[0.82rem] text-muted"
  aria-label="Session {current} of {every} before the long break"
>
  {#each { length: every }, i (i)}
    <span
      class={[
        "size-2.5 rounded-full border-[1.5px] border-focus transition-colors",
        i < timer.cycleDone && "bg-focus",
      ]}
      aria-hidden="true"
    ></span>
  {/each}
  <span aria-hidden="true">{current} of {every}</span>
</div>
