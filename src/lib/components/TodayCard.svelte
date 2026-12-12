<script lang="ts">
  import { history } from "$lib/history.svelte";
  import { timer } from "$lib/timer.svelte";
  import Card from "./Card.svelte";
  import CountUp from "./CountUp.svelte";

  let { plain = false }: { plain?: boolean } = $props();

  const today = $derived(history.today);

  // The running session is saved when it ends, but its pauses show up
  // right away
  const live = $derived(
    timer.phase === "focus" ||
      timer.phase === "paused" ||
      timer.phase === "focus-done",
  );

  const stats = $derived<[string, number, string][]>([
    ["Sessions", today.sessions, ""],
    ["Focus", today.focusMinutes, "min"],
    ["Pauses", today.pauses + (live ? timer.pausesUsed : 0), ""],
  ]);
</script>

<!-- One row of three, in the side column and in a dialog -->
<Card title="Today" {plain}>
  <dl class={["grid grid-cols-3", plain ? "gap-2" : "gap-1.5"]}>
    {#each stats as [label, value, unit] (label)}
      <div
        class={["rounded-[12px] bg-bg", plain ? "px-3 py-2" : "px-2 py-1.5"]}
      >
        <dd
          class={[
            "font-extrabold whitespace-nowrap tabular-nums",
            plain ? "text-[1.15rem]" : "text-[1.05rem]",
          ]}
        >
          <CountUp {value} />{#if unit}<span
              class={[
                "font-semibold text-muted",
                plain ? "ms-1 text-[0.8rem]" : "ms-0.5 text-[0.7rem]",
              ]}
            >
              {unit}
            </span>{/if}
        </dd>
        <dt class={["text-muted", plain ? "text-[0.8rem]" : "text-[0.72rem]"]}>
          {label}
        </dt>
      </div>
    {/each}
  </dl>
</Card>
