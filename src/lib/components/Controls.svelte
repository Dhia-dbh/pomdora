<script lang="ts">
  import { PRICES } from "$lib/coins";
  import { room } from "$lib/online/room.svelte";
  import { timer } from "$lib/timer.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Button from "./Button.svelte";
  import Coin from "./Coin.svelte";
  import StopButton from "./StopButton.svelte";
</script>

<div class="flex flex-wrap items-center justify-center gap-3">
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
  <!-- Hold to stop: a small button, so it never competes with Start -->
  {#if timer.isRunning}
    <StopButton />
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
