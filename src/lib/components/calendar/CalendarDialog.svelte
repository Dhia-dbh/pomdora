<script lang="ts">
  import { streakText } from "$lib/copy";
  import { addDays, dayKey, fromKey, weekStart } from "$lib/dates";
  import { history, totals } from "$lib/history.svelte";
  import { settings } from "$lib/settings.svelte";
  import { MAX_FREEZES } from "$lib/streak";
  import { streak } from "$lib/streak.svelte";
  import Choice from "../Choice.svelte";
  import Dialog from "../Dialog.svelte";
  import Icon from "../Icon.svelte";
  import DayDetails from "./DayDetails.svelte";
  import MonthGrid from "./MonthGrid.svelte";
  import WeekGrid from "./WeekGrid.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let view = $state<"month" | "week">("month");
  const first = $derived(settings.current.weekStarts);
  let selected = $state(dayKey());
  // The month or week on screen: any day inside it
  let shown = $state(dayKey());

  const byDay = $derived(history.byDay);
  const bestMinutes = $derived(
    Math.max(0, ...[...byDay.values()].map((s) => totals(s).focusMinutes)),
  );

  const heading = $derived(
    view === "month"
      ? fromKey(shown).toLocaleDateString(undefined, {
          month: "long",
          year: "numeric",
        })
      : `Week of ${fromKey(weekStart(shown, first)).toLocaleDateString(undefined, { day: "numeric", month: "long" })}`,
  );

  function move(step: number): void {
    if (view === "week") {
      shown = addDays(shown, step * 7);
    } else {
      const d = fromKey(shown);
      shown = dayKey(new Date(d.getFullYear(), d.getMonth() + step, 1));
    }
  }

  const arrow =
    "grid size-9 cursor-pointer place-items-center rounded-full border border-line text-muted focus-ring hover:text-fg disabled:opacity-30 disabled:cursor-not-allowed";
  // No looking into the future
  const atEnd = $derived(
    view === "week"
      ? weekStart(shown, first) >= weekStart(dayKey(), first)
      : shown.slice(0, 7) >= dayKey().slice(0, 7),
  );
</script>

<Dialog bind:open title="Your focus history" wide>
  <div class="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-[0.95rem]">
    <span class="flex items-center gap-1.5 font-extrabold">
      <Icon name="flame" class="text-focus" />{streakText(streak.length)}
    </span>
    {#if streak.best > 0}<span class="text-muted">
        Best: {streak.best} days
      </span>{/if}
    <span
      class="flex items-center gap-1.5 text-muted"
      title="Freezes keep your streak when you miss a day"
    >
      <Icon name="snowflake" class="text-ice" />
      {streak.freezes} of {MAX_FREEZES} freezes
    </span>
  </div>

  <Choice
    label="View"
    bind:value={view}
    options={[
      ["month", "Month"],
      ["week", "Week"],
    ]}
  />

  <div class="my-3 flex items-center justify-between">
    <button
      type="button"
      class={arrow}
      aria-label="Earlier"
      onclick={() => move(-1)}
    >
      ‹
    </button>
    <p class="font-extrabold">{heading}</p>
    <button
      type="button"
      class={arrow}
      aria-label="Later"
      disabled={atEnd}
      onclick={() => move(1)}
    >
      ›
    </button>
  </div>

  {#if view === "month"}
    <MonthGrid month={shown} {byDay} {bestMinutes} bind:selected />
  {:else}
    <WeekGrid start={weekStart(shown, first)} {byDay} bind:selected />
  {/if}

  <DayDetails day={selected} sessions={byDay.get(selected) ?? []} />
</Dialog>
