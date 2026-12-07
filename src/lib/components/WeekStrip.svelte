<script lang="ts">
  import { dayKey, fromKey, isWeekend, weekOf } from "$lib/dates";
  import { nav } from "$lib/nav.svelte";
  import { settings } from "$lib/settings.svelte";
  import { streak } from "$lib/streak.svelte";
  import { timer } from "$lib/timer.svelte";
  import Icon from "./Icon.svelte";

  /** This week at a glance: which days kept the streak. Opens the history. */

  /** How each day did, for screen readers. */
  const STATES = {
    kept: "kept the streak",
    frozen: "kept by a freeze",
    missed: "no session",
    open: "today, still time",
    ahead: "",
  } as const;

  // timer.now ticks all the time, so a new week shows up at midnight
  const today = $derived(dayKey(timer.now));
  const days = $derived(
    weekOf(today, settings.current.weekStarts).map((day) => ({
      day,
      letter: fromKey(day).toLocaleDateString(undefined, { weekday: "narrow" }),
      name: fromKey(day).toLocaleDateString(undefined, { weekday: "long" }),
      weekend: isWeekend(day),
      state: (streak.counts(day)
        ? "kept"
        : streak.isFrozen(day)
          ? "frozen"
          : day < today
            ? "missed"
            : day === today
              ? "open" // still time today
              : "ahead") as keyof typeof STATES,
    })),
  );
  const kept = $derived(
    days.filter((d) => d.state === "kept" || d.state === "frozen").length,
  );
</script>

<section class="rounded-[16px] bg-surface p-2" data-perch>
  <h2 class="sr-only">This week</h2>
  <button
    type="button"
    class="grid w-full cursor-pointer grid-cols-7 rounded-[12px] focus-ring"
    aria-label="This week: {kept} of 7 days kept. {days
      .filter((d) => d.state !== 'ahead')
      .map((d) => `${d.name}, ${STATES[d.state]}`)
      .join('. ')}. Open your history"
    aria-haspopup="dialog"
    onclick={() => nav.go("history")}
  >
    {#each days as d, i (d.day)}
      {@const joinLeft = d.weekend && days[i - 1]?.weekend}
      {@const joinRight = d.weekend && days[i + 1]?.weekend}
      <span
        class={[
          "flex flex-col items-center gap-1.5 py-2",
          d.weekend && "bg-weekend/16 text-weekend",
          d.weekend && !joinLeft && "rounded-l-[10px]",
          d.weekend && !joinRight && "rounded-r-[10px]",
          !d.weekend && "rounded-[10px] text-muted",
          d.day === today && "font-extrabold text-fg",
        ]}
        aria-hidden="true"
      >
        <span
          class={[
            "text-[0.75rem] leading-none font-bold",
            d.day === today && "underline decoration-2 underline-offset-4",
          ]}
        >
          {d.letter}
        </span>
        <span class="grid size-5 place-items-center">
          {#if d.state === "kept"}
            <Icon name="flame" size={18} class="fill-focus text-focus" />
          {:else if d.state === "frozen"}
            <Icon name="snowflake" size={16} class="text-ice" />
          {:else if d.state === "open"}
            <span
              class="size-3.5 rounded-full border-[1.5px] border-dashed border-current"
            ></span>
          {:else}
            <span
              class={[
                "size-1.5 rounded-full bg-current",
                d.state === "ahead" ? "opacity-25" : "opacity-50",
              ]}
            ></span>
          {/if}
        </span>
      </span>
    {/each}
  </button>
</section>
