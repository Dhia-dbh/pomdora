<script lang="ts">
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";
</script>

<div class="flex flex-wrap justify-center gap-3">
  <!-- The companion's chase stops here: it's the safe zone -->
  <Button
    data-safe-zone
    disabled={timer.primaryDisabled}
    onclick={() => timer.primaryAction()}
  >
    {timer.primaryLabel}
  </Button>
  {#if timer.isRunning}
    <Button variant="quiet" onclick={() => timer.reset()}>Reset</Button>
  {/if}
</div>
<p class="mt-3.5 text-[0.85rem] text-muted">
  Keyboard: <kbd>Space</kbd> start or pause, <kbd>R</kbd> reset
</p>
