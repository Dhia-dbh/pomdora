<script lang="ts">
  import { BREAK_ADJUST, SHORTEST_BREAK } from "$lib/breaks";
  import { timer } from "$lib/timer.svelte";
  import Stepper from "./Stepper.svelte";

  // Free plan, once focus ends: the earned break, a little shorter or
  // longer if you like, and the long break when one is due
  const earned = $derived(timer.breakMinutes - timer.breakAdjust);
  const other = $derived(timer.breakKind === "long" ? "short" : "long");
  const otherMinutes = $derived(
    other === "long" ? timer.offer.long : timer.offer.short,
  );
</script>

<div class="flex flex-col items-center gap-1.5">
  <Stepper
    compact
    tone="break"
    label="Break length"
    value={timer.breakMinutes}
    min={Math.max(SHORTEST_BREAK, earned - BREAK_ADJUST)}
    max={earned + BREAK_ADJUST}
    onchange={(delta) => timer.adjustBreak(delta)}
  />
  {#if timer.offer.long !== null}
    <button
      type="button"
      class="cursor-pointer rounded-full px-2 py-1 text-[0.85rem] font-bold text-muted underline-offset-4 focus-ring hover:text-fg hover:underline"
      onclick={() => timer.chooseBreak(other)}
    >
      {other === "long" ? "Long break" : "Short break"} instead · {otherMinutes} min
    </button>
  {/if}
</div>
