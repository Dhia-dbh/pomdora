<script lang="ts">
  import { stats } from "$lib/stats.svelte";
  import Card from "./Card.svelte";
  import FactList from "./FactList.svelte";

  const today = $derived(stats.today);
</script>

<Card title="Today">
  <FactList
    rows={[
      ["Sessions", today.sessions],
      ["Focus time", `${today.focusMinutes} min`],
      ["Extra time", `${today.extensionMinutes} min`],
      ["Pauses", today.pauses],
    ]}
  />
</Card>
