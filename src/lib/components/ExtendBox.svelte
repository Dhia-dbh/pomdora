<script lang="ts">
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";
</script>

<!-- The first 30 s after focus ends: the extra time, on purpose -->
<div
  class="flex flex-wrap items-center justify-center gap-2.5 rounded-full bg-extra/9 py-1.5 ps-4 pe-1.5"
>
  <p class="font-semibold">Almost done with that last step?</p>
  <Button variant="extra" size="sm" onclick={() => timer.takeExtra()}>
    Need more time · +{timer.extraBudget} min
  </Button>
</div>
