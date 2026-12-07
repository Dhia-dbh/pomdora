<script lang="ts">
  import {
    addDays,
    dayKey,
    daysBetween,
    fromKey,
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
    weekOf(dayKey(), first).map((day) =>
      fromKey(day).toLocaleDateString(undefined, { weekday: "short" }),
    ),
  );
  /** Colour strength per level: 0 (none) to 4 (your best day). */
  const STRENGTH = [0, 22, 45, 70, 100];

  const today = dayKey();
  const firstOfMonth = $derived(month.slice(0, 8) + "01");

  // Whole weeks covering the month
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

<div class="grid grid-cols-7 gap-1.5 text-center" role="grid">
  {#each weekdays as day (day)}
    <div class="pb-1 text-[0.75rem] font-bold text-muted" role="columnheader">
      {day}
    </div>
  {/each}
  {#each days as day (day)}
    {@const minutes = totals(byDay.get(day) ?? []).focusMinutes}
    {@const level = dayLevel(minutes, bestMinutes)}
    {@const inMonth = day.slice(0, 7) === firstOfMonth.slice(0, 7)}
    {@const frozen = streak.isFrozen(day)}
    <button
      type="button"
      role="gridcell"
      class={[
        "relative h-11 cursor-pointer rounded-[10px] text-[0.9rem] font-bold tabular-nums focus-ring disabled:cursor-default disabled:opacity-30",
        !inMonth && "opacity-35",
        day === today && "outline-2 outline-offset-1 outline-fg",
        day === selected &&
          "ring-2 ring-accent ring-offset-2 ring-offset-surface",
        level === 4 ? "text-on-color" : "text-fg",
        level === 0 && "bg-track/60",
      ]}
      style:background-color={level > 0
        ? `color-mix(in oklab, var(--focus) ${STRENGTH[level]}%, transparent)`
        : undefined}
      aria-label="{fromKey(day).toDateString()}: {minutes
        ? formatMinutes(minutes)
        : 'no focus'}{frozen ? ', kept by a freeze' : ''}"
      aria-selected={day === selected}
      disabled={day > today}
      onclick={() => (selected = day)}
    >
      {Number(day.slice(8))}
      {#if frozen}
        <Icon
          name="snowflake"
          size={14}
          class="absolute -top-1.5 -right-1.5 rounded-full bg-surface text-ice"
        />
      {/if}
    </button>
  {/each}
</div>
