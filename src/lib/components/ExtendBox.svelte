<script lang="ts">
  import { EXTEND_STEPS } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";
</script>

<div class="mt-6 rounded-[18px] bg-extra/9 px-5 py-4">
  <p class="mb-3 font-semibold">Almost done with that last step?</p>
  <div class="flex justify-center gap-2.5">
    {#each EXTEND_STEPS as minutes (minutes)}
      <Button
        variant="extra"
        disabled={minutes > timer.extraLeft}
        onclick={() => timer.extend(minutes)}
      >
        +{minutes} min
      </Button>
    {/each}
  </div>
</div>
