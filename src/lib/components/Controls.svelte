<script lang="ts">
  import { PRICES } from "$lib/coins";
  import { room } from "$lib/online/room.svelte";
  import { timer } from "$lib/timer.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Button from "./Button.svelte";
  import Coin from "./Coin.svelte";
</script>

<div class="flex flex-wrap justify-center gap-3">
  <!-- The companion's chase stops here: it's the safe zone -->
  <Button
    data-safe-zone
    disabled={timer.primaryDisabled || !room.canControl}
    title={room.canControl
      ? undefined
      : "Only the host controls this room's timer"}
    onclick={() => timer.primaryAction()}
  >
    {timer.primaryLabel}
  </Button>
  {#if timer.isRunning}
    <Button
      variant="quiet"
      disabled={!room.canControl}
      onclick={() => timer.reset()}
    >
      Reset
    </Button>
  {/if}
  <!-- The "Good enough pass": finish early, in the last 20 % -->
  {#if timer.canFinishEarly && !room.shared}
    <Button
      variant="extra"
      disabled={wallet.balance < PRICES.pass}
      title={wallet.balance < PRICES.pass
        ? `Needs ${PRICES.pass} coins`
        : "Finish now; it still counts as a finished session"}
      onclick={() => timer.finishEarly()}
    >
      <span class="flex items-center gap-1.5">
        Good enough! · {PRICES.pass}
        <Coin size={16} />
      </span>
    </Button>
  {/if}
</div>
<p class="mt-3.5 text-[0.85rem] text-muted">
  Keyboard: <kbd>Space</kbd> start or pause, <kbd>R</kbd> reset
</p>
