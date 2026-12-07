<script lang="ts">
  import {
    addDays,
    dayKey,
    daysBetween,
    fromKey,
    isWeekend,
    weekOf,
    weekStart,
  } from "$lib/dates";
  import { formatMinutes } from "$lib/format";
  import { totals, type SessionRecord } from "$lib/history.svelte";
  import { settings } from "$lib/settings.svelte";
  import { dayLevel } from "$lib/streak";
  import { streak } from "$lib/streak.svelte";
  import Icon from "../Icon.svelte";

  let {
    month,
    byDay,
    bestMinutes,
    selected = $bindable(),
  }: {
    month: string; // any day in the month to show
    byDay: Map<string, SessionRecord[]>;
    bestMinutes: number;
    selected: string;
  } = $props();

  const first = $derived(settings.current.weekStarts);
  // The weekday names, in order from the first day of the week
  const weekdays = $derived(
    weekOf(dayKey(), first).map((day) => ({
      name: fromKey(day).toLocaleDateString(undefined, { weekday: "short" }),
      weekend: isWeekend(day),
    })),
  );
  /** The focus mark's length per level: 0 (none) to 4 (your best day). */
  const BAR = [0, 7, 12, 17, 22];

  const today = dayKey();
  const firstOfMonth = $derived(month.slice(0, 8) + "01");

  // Whole weeks covering the month (days of other months stay blank)
  const days = $derived.by(() => {
    const d = fromKey(firstOfMonth);
    const last = dayKey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const start = weekStart(firstOfMonth, first);
    const end = addDays(weekStart(last, first), 6); // the end of the last week
    return Array.from({ length: daysBetween(start, end) + 1 }, (_, i) =>
      addDays(start, i),
    );
  });
</script>

<!-- A calm grid of numbers: weekends in their own colour, a small mark
     under each day for its focus time (next to your best day) -->
<div class="grid grid-cols-7 text-center">
  {#each weekdays as { name, weekend } (name)}
    <div
      class={[
        "pb-2 text-[0.75rem] font-bold",
        weekend ? "text-weekend" : "text-muted",
      ]}
      aria-hidden="true"
    >
      {name}
    </div>
  {/each}
  {#each days as day (day)}
    {#if day.slice(0, 7) !== firstOfMonth.slice(0, 7)}
      <div></div>
    {:else}
      {@const minutes = totals(byDay.get(day) ?? []).focusMinutes}
      {@const level = dayLevel(minutes, bestMinutes)}
      {@const frozen = streak.isFrozen(day)}
      <button
        type="button"
        class="group flex cursor-pointer flex-col items-center gap-1 rounded-[10px] pt-1 pb-1.5 focus-ring disabled:cursor-default disabled:opacity-35"
        aria-label="{fromKey(day).toDateString()}: {minutes
          ? formatMinutes(minutes)
          : 'no focus'}{frozen ? ', kept by a freeze' : ''}"
        aria-pressed={day === selected}
        aria-current={day === today ? "date" : undefined}
        disabled={day > today}
        onclick={() => (selected = day)}
      >
        <span
          class={[
            "grid size-9 place-items-center rounded-full text-[0.95rem] tabular-nums transition-colors",
            day === selected
              ? "bg-fg font-extrabold text-bg"
              : [
                  isWeekend(day) ? "text-weekend" : "text-fg",
                  "group-enabled:group-hover:bg-track",
                  day === today
                    ? "font-extrabold ring-[1.5px] ring-fg/45 ring-inset"
                    : "font-semibold",
                ],
          ]}
        >
          {Number(day.slice(8))}
        </span>
        <span class="flex h-2.5 items-center" aria-hidden="true">
          {#if frozen}
            <Icon name="snowflake" size={11} class="text-ice" />
          {:else if level > 0}
            <span
              class="h-[3px] rounded-full bg-focus"
              style:width="{BAR[level]}px"
            ></span>
          {/if}
        </span>
      </button>
    {/if}
  {/each}
</div>

<p
  class="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[0.75rem] text-muted"
>
  <span class="flex items-center gap-1.5">
    <span class="h-[3px] w-4 rounded-full bg-focus" aria-hidden="true"></span>
    Focus time: the longest line is your best day
  </span>
  <span class="flex items-center gap-1">
    <Icon name="snowflake" size={11} class="text-ice" /> A freeze kept the streak
  </span>
</p>
