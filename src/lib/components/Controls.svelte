<script lang="ts">
  import { PRICES } from "$lib/coins";
  import { room } from "$lib/online/room.svelte";
  import { timer } from "$lib/timer.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import BreakChoice from "./BreakChoice.svelte";
  import Button from "./Button.svelte";
  import Coin from "./Coin.svelte";
  import StopButton from "./StopButton.svelte";
</script>

<!-- Free plan: the earned break can be adjusted before it starts -->
{#if timer.free && timer.phase === "focus-done"}
  <div class="mb-3"><BreakChoice /></div>
{/if}
<div class="flex flex-wrap items-center justify-center gap-3">
  <!-- The companion's chase stops here: it's the safe zone -->
  <Button
    data-safe-zone
    disabled={!room.canControl}
    title={room.canControl
      ? undefined
      : "Only the host controls this room's timer"}
    onclick={() => timer.primaryAction()}
  >
    {timer.primaryLabel}
  </Button>
  <!-- Free plan: focus ends when you want it to -->
  {#if timer.free && (timer.phase === "focus" || timer.phase === "paused")}
    <Button variant="quiet" onclick={() => timer.takeBreak()}>
      Take a break
    </Button>
  {/if}
  <!-- Hold to stop: a small button, so it never competes with Start -->
  {#if timer.isRunning}
    <StopButton />
  {/if}
  <!-- The finish-early pass: wrap up in the last 20 % -->
  {#if timer.canFinishEarly && !room.shared}
    <Button
      variant="gold"
      disabled={wallet.balance < PRICES.pass}
      title={wallet.balance < PRICES.pass
        ? `Needs ${PRICES.pass} coins`
        : "Finish now; it still counts as a finished session"}
      onclick={() => timer.finishEarly()}
    >
      <span class="flex items-center gap-1.5">
        Finish early · {PRICES.pass}
        <Coin size={16} />
      </span>
    </Button>
  {/if}
</div>
