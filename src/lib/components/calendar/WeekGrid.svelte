<script lang="ts">
  import { addDays, dayKey, fromKey, isWeekend } from "$lib/dates";
  import { formatClock } from "$lib/format";
  import type { SessionRecord } from "$lib/history.svelte";
  import { streak } from "$lib/streak.svelte";
  import Icon from "../Icon.svelte";

  let {
    start,
    byDay,
    selected = $bindable(),
  }: {
    start: string; // the first day of the week
    byDay: Map<string, SessionRecord[]>;
    selected: string;
  } = $props();

  const today = dayKey();
  const days = $derived(Array.from({ length: 7 }, (_, i) => addDays(start, i)));

  /** Minutes since midnight. */
  const ofDay = (ms: number) => {
    const d = new Date(ms);
    return d.getHours() * 60 + d.getMinutes();
  };

  // The hours shown: 8:00 to 20:00, stretched to fit every session
  const range = $derived.by(() => {
    let from = 8 * 60;
    let to = 20 * 60;
    for (const day of days) {
      for (const r of byDay.get(day) ?? []) {
        from = Math.min(from, Math.floor(ofDay(r.start) / 60) * 60);
        to = Math.max(to, Math.ceil(ofDay(r.end) / 60) * 60);
      }
    }
    return { from, to: Math.min(to, 24 * 60) };
  });
  const span = $derived(range.to - range.from);
  const hours = $derived(
    Array.from({ length: span / 60 + 1 }, (_, i) => range.from / 60 + i),
  );
</script>

<div class="grid grid-cols-[2.5rem_repeat(7,1fr)] gap-x-1.5">
  <div></div>
  {#each days as day (day)}
    <button
      type="button"
      class={[
        "cursor-pointer rounded-[8px] pb-1 text-[0.75rem] font-bold focus-ring",
        day === selected
          ? "text-accent"
          : isWeekend(day)
            ? "text-weekend"
            : "text-muted",
        day === today && "underline underline-offset-4",
      ]}
      disabled={day > today}
      onclick={() => (selected = day)}
    >
      {fromKey(day).toLocaleDateString(undefined, { weekday: "short" })}
      {Number(day.slice(8))}
      {#if streak.isFrozen(day)}
        <span class="sr-only">, kept by a freeze</span>
        <Icon name="snowflake" size={12} class="inline text-ice" />
      {/if}
    </button>
  {/each}

  <!-- The hour labels -->
  <div class="relative h-[22rem]">
    {#each hours as hour (hour)}
      <span
        class="absolute -translate-y-1/2 text-[0.7rem] text-muted tabular-nums"
        style:top="{((hour * 60 - range.from) / span) * 100}%"
      >
        {String(hour % 24).padStart(2, "0")}:00
      </span>
    {/each}
  </div>

  {#each days as day (day)}
    <div class="relative h-[22rem] rounded-[8px] bg-track/50">
      {#each byDay.get(day) ?? [] as r (r.id)}
        <button
          type="button"
          class={[
            "absolute inset-x-0.5 min-h-1.5 cursor-pointer rounded-[5px] focus-ring",
            r.outcome === "abandoned" ? "bg-focus/40" : "bg-focus",
          ]}
          style:top="{((ofDay(r.start) - range.from) / span) * 100}%"
          style:height="{((ofDay(r.end) - ofDay(r.start)) / span) * 100}%"
          aria-label="{formatClock(r.start)} to {formatClock(
            r.end,
          )}, {r.workedMin} min"
          title="{formatClock(r.start)} – {formatClock(r.end)}"
          onclick={() => (selected = day)}
        ></button>
      {/each}
    </div>
  {/each}
</div>
