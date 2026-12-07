<script lang="ts">
  import CalendarDialog from "./calendar/CalendarDialog.svelte";
  import { streak } from "$lib/streak.svelte";
  import Icon from "./Icon.svelte";

  let open = $state(false);
</script>

<button
  type="button"
  class={[
    "flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line px-3.5 font-extrabold tabular-nums focus-ring hover:border-muted",
    streak.todayCounts ? "text-fg" : "text-muted",
  ]}
  aria-label="Streak: {streak.length} days. Open your history"
  aria-haspopup="dialog"
  onclick={() => (open = true)}
>
  <Icon name="flame" class={streak.length > 0 ? "text-focus" : ""} />
  {streak.length}
</button>

<CalendarDialog bind:open />
