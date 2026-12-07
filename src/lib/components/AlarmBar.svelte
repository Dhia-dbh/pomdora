<script lang="ts">
  import { EXTEND_STEPS } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";

  // +5 / +10 make sense only when a focus session just ended
  const canExtend = $derived(
    timer.phase === "focus-done" && timer.extraLeft > 0,
  );
</script>

<div
  class="fixed inset-x-0 bottom-5 z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center justify-center gap-2.5 rounded-full bg-fg py-2 ps-5 pe-2 text-bg shadow-2xl in-data-[layout=dock]:bottom-22"
  role="alert"
>
  <span class="font-extrabold">⏰ Time's up!</span>
  {#if canExtend}
    {#each EXTEND_STEPS as minutes (minutes)}
      <Button
        variant="extra"
        disabled={minutes > timer.extraLeft}
        onclick={() => timer.extend(minutes)}
      >
        +{minutes}
      </Button>
    {/each}
  {/if}
  <Button onclick={() => timer.stopAlarm()}>Stop</Button>
</div>
