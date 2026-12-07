<script lang="ts">
  import { PAUSE_MAX_MINUTES } from "$lib/budget";
  import { timer } from "$lib/timer.svelte";
  import Card from "./Card.svelte";

  let { plain = false }: { plain?: boolean } = $props();

  const meterHead = "mb-1.5 flex justify-between gap-4 text-[0.88rem]";
  const marks = "flex min-h-3 flex-wrap gap-1.5";
</script>

<Card title="This session's budget" {plain}>
  <div class="grid gap-3">
    <div>
      <div class={meterHead}>
        <span class="font-semibold">Extra time</span>
        <span class="text-right text-muted">
          {timer.extraBudget === 0
            ? "None at 90 min: that's the maximum."
            : `${timer.extraLeft} of ${timer.extraBudget} min left`}
        </span>
      </div>
      <!-- One block per 5 minutes; used ones are filled in -->
      <div class={marks} aria-hidden="true">
        {#each { length: timer.extraBudget / 5 }, i (i)}
          <span
            class={[
              "h-3.5 w-[2.1rem] rounded border-[1.5px] border-extra",
              i < timer.extensionUsed / 5 && "bg-extra",
            ]}
          ></span>
        {/each}
      </div>
    </div>

    <div>
      <div class={meterHead}>
        <span class="font-semibold">Pauses</span>
        <span class="text-right text-muted">
          {timer.pausesLeft} of {timer.pauseBudget} left, {PAUSE_MAX_MINUTES} min
          each
        </span>
      </div>
      <div class={marks} aria-hidden="true">
        {#each { length: timer.pauseBudget }, i (i)}
          <span
            class={[
              "size-3.5 rounded-full border-[1.5px] border-focus",
              i < timer.pausesUsed && "bg-focus",
            ]}
          ></span>
        {/each}
      </div>
    </div>
  </div>
</Card>
