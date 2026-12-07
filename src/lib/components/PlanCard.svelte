<script lang="ts">
  import { PAUSE_MAX_MINUTES } from "$lib/budget";
  import { ordinal } from "$lib/format";
  import { draftPlan, plans, type Plan } from "$lib/plans.svelte";
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import FactList from "./FactList.svelte";
  import PlanEditor from "./PlanEditor.svelte";

  const title = "Focus plan";

  /** The plan being edited: a new one, an existing one, or none. */
  let editing = $state<"new" | Plan | null>(null);

  const current = $derived(timer.plan);
  const isCustom = $derived(plans.custom.some((p) => p.id === current.id));

  const facts = $derived<[string, string][]>([
    ["Focus", `${current.focus} min`],
    ["Break", `${current.shortBreak} min`],
    [
      "Long break",
      `${current.longBreak} min after every ${ordinal(current.longEvery)}`,
    ],
    [
      "Extra time",
      timer.extraBudget === 0 ? "None" : `Up to ${timer.extraBudget} min`,
    ],
    ["Pauses", `${timer.pauseBudget} × ${PAUSE_MAX_MINUTES} min`],
  ]);

  function save(plan: Omit<Plan, "id">): void {
    if (editing === "new") timer.setPlan(plans.add(plan));
    else if (editing) plans.update({ ...plan, id: editing.id });
    editing = null;
  }

  function remove(id: string): void {
    plans.remove(id);
    editing = null;
    timer.setPlan(plans.current.id); // back to Classic if it was selected
  }
</script>

<Card {title}>
  <div class="mb-4 grid gap-1.5" role="group" aria-label={title}>
    {#each plans.all as plan (plan.id)}
      {@const selected = plan.id === current.id}
      <!-- Lock the other plans while a session runs -->
      <button
        type="button"
        class="flex min-h-[2.8rem] cursor-pointer items-center justify-between gap-3 rounded-[12px] border-[1.5px] border-line px-3.5 text-left focus-ring enabled:hover:border-focus disabled:cursor-not-allowed disabled:opacity-35 aria-pressed:border-focus aria-pressed:bg-focus aria-pressed:text-on-color"
        aria-label="{plan.name}: {plan.focus} min focus, {plan.shortBreak} min break, {plan.longBreak} min long break"
        aria-pressed={selected}
        disabled={(timer.isRunning && !selected) || !!timer.planOverride}
        onclick={() => timer.setPlan(plan.id)}
      >
        <span class="truncate font-extrabold">{plan.name}</span>
        <span class="shrink-0 text-[0.88rem] font-semibold tabular-nums">
          {plan.focus} · {plan.shortBreak} · {plan.longBreak}
        </span>
      </button>
    {/each}
  </div>

  {#if editing}
    <PlanEditor
      plan={editing === "new" ? draftPlan() : editing}
      onsave={save}
      oncancel={() => (editing = null)}
      ondelete={editing === "new"
        ? undefined
        : () => remove((editing as Plan).id)}
    />
  {:else}
    <FactList rows={facts} />
    <div class="mt-4 flex flex-wrap gap-2">
      <Button
        variant="quiet"
        disabled={timer.isRunning}
        onclick={() => (editing = "new")}
      >
        + New plan
      </Button>
      {#if isCustom}
        <Button
          variant="quiet"
          disabled={timer.isRunning}
          onclick={() => (editing = current)}
        >
          Edit
        </Button>
      {/if}
    </div>
  {/if}
</Card>
