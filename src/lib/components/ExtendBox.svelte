<script lang="ts">
  import { EXTEND_STEPS } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";
</script>

<div
  class="flex flex-wrap items-center justify-center gap-2.5 rounded-full bg-extra/9 py-1.5 ps-4 pe-1.5"
>
  <p class="font-semibold">Almost done with that last step?</p>
  <div class="flex gap-1.5">
    {#each EXTEND_STEPS as minutes (minutes)}
      <Button
        variant="extra"
        size="sm"
        disabled={minutes > timer.extraLeft}
        onclick={() => timer.extend(minutes)}
      >
        +{minutes}
      </Button>
    {/each}
  </div>
</div>
