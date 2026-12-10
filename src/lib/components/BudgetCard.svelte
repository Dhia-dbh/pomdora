<script lang="ts">
  import { PAUSE_MAX_MINUTES, extensionBudget } from "$lib/budget";
  import { timer } from "$lib/timer.svelte";
  import Card from "./Card.svelte";

  let { plain = false }: { plain?: boolean } = $props();

  const meterHead = "mb-1.5 flex justify-between gap-4 text-[0.88rem]";
  const marks = "flex min-h-3 flex-wrap gap-1.5";

  const noExtra = $derived(extensionBudget(timer.sessionMinutes) === 0);
  /** A share of the pool, in %. */
  const share = (minutes: number) =>
    timer.extraPool > 0 ? (100 * Math.max(0, minutes)) / timer.extraPool : 0;
</script>

<Card title="Session budget" {plain}>
  <div class="grid gap-3">
    <div>
      <div class={meterHead}>
        <span class="font-semibold">Extra time</span>
        <span class="text-right text-muted">
          {noExtra
            ? "None at 90 min"
            : `${timer.extraPoolLeft} of ${timer.extraPool} min`}
        </span>
      </div>
      {#if !noExtra}
        <!-- A health bar for the round: it drains from the right, and this
             session may take up to the tick -->
        <div
          class="relative h-3.5 overflow-hidden rounded-full border-[1.5px] border-extra"
          role="meter"
          aria-label="Extra time left until the long break"
          aria-valuemin={0}
          aria-valuemax={timer.extraPool}
          aria-valuenow={timer.extraPoolLeft}
        >
          <span
            class="absolute inset-y-0 left-0 bg-extra transition-[width] duration-500"
            style:width="{share(timer.extraPoolLeft)}%"
          ></span>
          {#if timer.extraLeft > 0 && timer.extraLeft < timer.extraPoolLeft}
            <span
              class="absolute inset-y-0 w-[2px] bg-surface"
              style:left="{share(timer.extraPoolLeft - timer.extraLeft)}%"
            ></span>
          {/if}
        </div>
        <p class="mt-1 text-[0.8rem] text-muted">
          {timer.extraLeft > 0
            ? `Up to ${timer.extraLeft} min this session`
            : "Refills after the long break"}
        </p>
      {/if}
    </div>

    <div>
      <div class={meterHead}>
        <span class="font-semibold">Pauses</span>
        <span class="text-right text-muted">
          {timer.pausesLeft} left · {PAUSE_MAX_MINUTES} min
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
