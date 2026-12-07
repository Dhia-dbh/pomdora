<script lang="ts">
  import { history } from "$lib/history.svelte";
  import { timer } from "$lib/timer.svelte";
  import Card from "./Card.svelte";
  import CountUp from "./CountUp.svelte";

  let { plain = false }: { plain?: boolean } = $props();

  const today = $derived(history.today);

  // The running session is saved when it ends, but its pauses and extra
  // time show up right away
  const live = $derived(
    timer.phase === "focus" ||
      timer.phase === "paused" ||
      timer.phase === "focus-done",
  );

  const stats = $derived<[string, number, string][]>([
    ["Sessions", today.sessions, ""],
    ["Focus", today.focusMinutes, "min"],
    [
      "Extra time",
      today.extraMinutes + (live ? timer.extensionUsed : 0),
      "min",
    ],
    ["Pauses", today.pauses + (live ? timer.pausesUsed : 0), ""],
  ]);
</script>

<Card title="Today" {plain}>
  <dl class="grid grid-cols-2 gap-2">
    {#each stats as [label, value, unit] (label)}
      <div class="rounded-[12px] bg-bg px-3 py-2">
        <dd class="text-[1.15rem] font-extrabold tabular-nums">
          <CountUp {value} />{#if unit}<span
              class="ms-1 text-[0.8rem] font-semibold text-muted"
            >
              {unit}
            </span>{/if}
        </dd>
        <dt class="text-[0.8rem] text-muted">{label}</dt>
      </div>
    {/each}
  </dl>
</Card>
