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
  class="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-[26px] bg-fg py-1.5 ps-4 pe-1.5 text-bg shadow-2xl in-data-[layout=dock]:bottom-22 sm:gap-2.5 sm:py-2 sm:ps-5 sm:pe-2"
  role="alert"
>
  <span class="font-extrabold whitespace-nowrap">⏰ Time's up!</span>
  {#if canExtend}
    {#each EXTEND_STEPS as minutes (minutes)}
      <Button
        variant="extra"
        size="sm"
        disabled={minutes > timer.extraLeft}
        onclick={() => timer.extend(minutes)}
      >
        +{minutes}
      </Button>
    {/each}
  {/if}
  <Button size="sm" onclick={() => timer.stopAlarm()}>Stop</Button>
</div>
