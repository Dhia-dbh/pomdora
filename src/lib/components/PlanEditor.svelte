<script lang="ts">
  import { untrack } from "svelte";
  import { NAME_MAX, PLAN_LIMITS, type Plan } from "$lib/plans.svelte";
  import Button from "./Button.svelte";
  import Stepper from "./Stepper.svelte";

  let {
    plan,
    onsave,
    oncancel,
    ondelete,
  }: {
    plan: Omit<Plan, "id">;
    onsave: (plan: Omit<Plan, "id">) => void;
    oncancel: () => void;
    /** Only for plans that already exist. */
    ondelete?: () => void;
  } = $props();

  // Edit a copy of the plan as it was when the editor opened,
  // so "Cancel" leaves it untouched
  let draft = $state(untrack(() => ({ ...plan })));

  const fields = [
    ["focus", "Focus"],
    ["shortBreak", "Break"],
    ["longBreak", "Long break"],
    ["longEvery", "Long break after every"],
  ] as const;

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    onsave({ ...draft, name: draft.name.trim() || `${draft.focus} min` });
  }
</script>

<form class="mt-4 grid gap-3.5 rounded-[14px] bg-bg p-4" onsubmit={submit}>
  <label class="grid gap-1 text-[0.92rem] font-semibold">
    Name
    <input
      class="rounded-[10px] border-[1.5px] border-line bg-surface px-3 py-2 font-semibold focus-ring"
      maxlength={NAME_MAX}
      bind:value={draft.name}
    />
  </label>
  {#each fields as [key, label] (key)}
    {@const [min, max, step] = PLAN_LIMITS[key]}
    <div>
      <p class="mb-1 text-[0.92rem] font-semibold">{label}</p>
      <Stepper
        {label}
        {min}
        {max}
        {step}
        unit={key === "longEvery" ? "sessions" : "min"}
        tone={key === "focus" ? "focus" : "break"}
        bind:value={draft[key]}
      />
    </div>
  {/each}
  <div class="flex flex-wrap justify-center gap-2.5">
    <Button type="submit">Save plan</Button>
    <Button variant="quiet" onclick={oncancel}>Cancel</Button>
    {#if ondelete}
      <Button variant="quiet" onclick={ondelete}>Delete</Button>
    {/if}
  </div>
</form>
