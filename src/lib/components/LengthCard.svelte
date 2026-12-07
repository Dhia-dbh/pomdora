<script lang="ts">
  import { PAUSE_MAX_MINUTES, breakLength } from "$lib/budget";
  import { SESSION_PRESETS } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import Card from "./Card.svelte";
  import FactList from "./FactList.svelte";

  const title = "Session length in minutes";

  // The plan for the chosen length
  const plan = $derived<[string, string][]>([
    ["Break afterwards", `${breakLength(timer.sessionMinutes)} min`],
    [
      "Extra time",
      timer.extraBudget === 0 ? "None" : `Up to ${timer.extraBudget} min`,
    ],
    ["Pauses", `${timer.pauseBudget} × ${PAUSE_MAX_MINUTES} min`],
  ]);
</script>

<Card {title}>
  <div class="mb-4 grid grid-cols-6 gap-1.5" role="group" aria-label={title}>
    {#each SESSION_PRESETS as minutes (minutes)}
      {@const selected = minutes === timer.sessionMinutes}
      <!-- Lock the other lengths while a session runs -->
      <button
        type="button"
        class="min-h-[2.6rem] cursor-pointer rounded-[10px] border-[1.5px] border-line font-extrabold focus-ring enabled:hover:border-focus disabled:cursor-not-allowed disabled:opacity-35 aria-pressed:border-focus aria-pressed:bg-focus aria-pressed:text-on-color"
        aria-label="{minutes} minute session"
        aria-pressed={selected}
        disabled={timer.isRunning && !selected}
        onclick={() => timer.setSession(minutes)}
      >
        {minutes}
      </button>
    {/each}
  </div>
  <FactList rows={plan} />
</Card>
