<script lang="ts">
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";
</script>

<div
  class="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-[26px] bg-fg py-1.5 ps-4 pe-1.5 text-bg shadow-2xl in-data-[layout=dock]:bottom-22 sm:gap-2.5 sm:py-2 sm:ps-5 sm:pe-2"
  role="alert"
>
  <span class="font-extrabold whitespace-nowrap">
    {timer.ringReason === "overboard"
      ? "⏰ Time for a break?"
      : "⏰ Time's up!"}
  </span>
  {#if timer.ringReason === "overboard"}
    <Button size="sm" onclick={() => timer.takeBreak()}>Take a break</Button>
    <Button size="sm" variant="quiet" onclick={() => timer.stopAlarm()}>
      Keep going
    </Button>
  {:else}
    <Button size="sm" onclick={() => timer.stopAlarm()}>Stop</Button>
  {/if}
</div>
