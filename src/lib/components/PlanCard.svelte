<script lang="ts">
  import { ordinal } from "$lib/format";
  import { draftPlan, plans, type Plan } from "$lib/plans.svelte";
  import { timer } from "$lib/timer.svelte";
  import Card from "./Card.svelte";
  import Dialog from "./Dialog.svelte";
  import PlanEditor from "./PlanEditor.svelte";

  let { plain = false }: { plain?: boolean } = $props();

  const title = "Focus plan";

  /** The plan being edited: a new one, an existing one, or none. */
  let editing = $state<"new" | Plan | null>(null);

  const current = $derived(timer.plan);
  const isCustom = $derived(plans.custom.some((p) => p.id === current.id));
  // Plans are locked while a session runs, and in a room with a shared plan
  const locked = $derived(timer.isRunning || !!timer.planOverride);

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

  const link =
    "cursor-pointer text-[0.85rem] font-bold text-muted underline-offset-4 hover:text-fg hover:underline focus-ring disabled:cursor-not-allowed disabled:opacity-40";
</script>

<Card {title} {plain}>
  <div class="flex flex-wrap gap-1.5" role="group" aria-label={title}>
    {#each plans.all as plan (plan.id)}
      {@const selected = plan.id === current.id}
      <button
        type="button"
        class={[
          "flex cursor-pointer items-baseline gap-1.5 rounded-full border-[1.5px] border-line px-3 py-1.5 focus-ring enabled:hover:border-focus disabled:cursor-not-allowed disabled:opacity-35 aria-pressed:border-focus aria-pressed:bg-focus aria-pressed:text-on-color",
          // Adaptive takes the whole row; the fixed plans wrap below it
          plan.free && "w-full justify-center",
        ]}
        aria-label={plan.free
          ? `${plan.name}: focus until you need a break, breaks adjust to your focus`
          : `${plan.name}: ${plan.focus} min focus, ${plan.shortBreak} min break, ${plan.longBreak} min long break`}
        aria-pressed={selected}
        data-tour={plan.free ? "adaptive" : "fixed"}
        disabled={locked && !selected}
        onclick={() => timer.setPlan(plan.id)}
      >
        <span class="max-w-[9rem] truncate text-[0.9rem] font-extrabold">
          {plan.name}
        </span>
        <span class="text-[0.78rem] font-semibold tabular-nums opacity-80">
          {plan.free
            ? "count up"
            : `${plan.focus}·${plan.shortBreak}·${plan.longBreak}`}
        </span>
      </button>
    {/each}
  </div>

  <!-- The chips already say the minutes: only what they don't -->
  <p class="mt-2.5 text-[0.85rem] leading-snug text-muted">
    {#if current.free}
      Focus until you feel you need a break. Break times and session numbers
      adjust to match.
    {:else}
      Long break after every {ordinal(current.longEvery)} session
    {/if}
  </p>
  <div class="mt-2 flex gap-4">
    <button
      type="button"
      class={link}
      disabled={locked}
      onclick={() => (editing = "new")}
    >
      + New plan
    </button>
    {#if isCustom}
      <button
        type="button"
        class={link}
        disabled={locked}
        onclick={() => (editing = current)}
      >
        Edit
      </button>
    {/if}
  </div>
</Card>

<!-- The editor opens in its own window, so the side column stays short -->
<Dialog
  bind:open={() => editing !== null, (open) => !open && (editing = null)}
  title={editing === "new" ? "New plan" : "Edit plan"}
>
  {#if editing}
    <PlanEditor
      plan={editing === "new" ? draftPlan() : editing}
      onsave={save}
      oncancel={() => (editing = null)}
      ondelete={editing === "new"
        ? undefined
        : () => remove((editing as Plan).id)}
    />
  {/if}
</Dialog>
