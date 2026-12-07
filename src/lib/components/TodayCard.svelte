<script lang="ts">
  import { history } from "$lib/history.svelte";
  import { timer } from "$lib/timer.svelte";
  import Card from "./Card.svelte";
  import FactList from "./FactList.svelte";

  const today = $derived(history.today);

  // The running session is saved when it ends, but its pauses and extra
  // time show up right away
  const live = $derived(
    timer.phase === "focus" ||
      timer.phase === "paused" ||
      timer.phase === "focus-done",
  );
</script>

<Card title="Today">
  <FactList
    rows={[
      ["Sessions", today.sessions],
      ["Focus time", today.focusMinutes, "min"],
      [
        "Extra time",
        today.extraMinutes + (live ? timer.extensionUsed : 0),
        "min",
      ],
      ["Pauses", today.pauses + (live ? timer.pausesUsed : 0)],
    ]}
  />
</Card>
