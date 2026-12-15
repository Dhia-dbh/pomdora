<script lang="ts">
  import { history } from "$lib/history.svelte";
  import { timer } from "$lib/timer.svelte";
  import Dialog from "./Dialog.svelte";
  import PlanCard from "./PlanCard.svelte";
  import TodayCard from "./TodayCard.svelte";

  // On narrow screens the side cards become two small tiles, each
  // opening its card, so everything still fits on one screen
  let open = $state<"plan" | "today" | null>(null);

  const tiles = $derived([
    {
      id: "plan" as const,
      label: "Plan",
      value: timer.free
        ? timer.plan.name
        : `${timer.plan.name} ${timer.plan.focus}·${timer.plan.shortBreak}`,
    },
    {
      id: "today" as const,
      label: "Today",
      value: `${history.today.sessions} · ${history.today.focusMinutes} min`,
    },
  ]);
  const titles = {
    plan: "Focus plan",
    today: "Today",
  };
</script>

<div class="grid w-full max-w-[28rem] grid-cols-2 gap-2" data-perch>
  {#each tiles as tile (tile.id)}
    <button
      type="button"
      class="cursor-pointer rounded-[14px] bg-surface px-2.5 py-2 text-left focus-ring"
      aria-haspopup="dialog"
      onclick={() => (open = tile.id)}
    >
      <span class="block text-[0.75rem] text-muted">{tile.label}</span>
      <span class="block truncate text-[0.88rem] font-extrabold tabular-nums">
        {tile.value}
      </span>
    </button>
  {/each}
</div>

<Dialog
  bind:open={() => open !== null, (o) => !o && (open = null)}
  title={open ? titles[open] : ""}
>
  {#if open === "plan"}<PlanCard plain />{/if}
  {#if open === "today"}<TodayCard plain />{/if}
</Dialog>
