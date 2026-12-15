<script lang="ts">
  import { PRICES } from "$lib/coins";
  import { room } from "$lib/online/room.svelte";
  import { timer } from "$lib/timer.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import BreakChoice from "./BreakChoice.svelte";
  import Button from "./Button.svelte";
  import Coin from "./Coin.svelte";
  import StopButton from "./StopButton.svelte";

  const pausing = $derived(timer.phase === "focus");
</script>

<!-- Free plan: the earned break can be adjusted before it starts -->
{#if timer.free && timer.phase === "focus-done"}
  <div class="mb-3" data-tour="break"><BreakChoice /></div>
{/if}
<div class="flex flex-wrap items-center justify-center gap-3">
  <!-- The companion's chase stops here: it's the safe zone -->
  <!-- During focus it's a pause icon on ice, like the frozen clock -->
  <Button
    data-safe-zone
    data-tour="start"
    variant={pausing ? "ice" : "primary"}
    disabled={!room.canControl}
    aria-label={pausing ? timer.primaryLabel : undefined}
    title={!room.canControl
      ? "Only the host controls this room's timer"
      : pausing
        ? "Pause (Space)"
        : undefined}
    onclick={() => timer.primaryAction()}
  >
    {#if pausing}
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="currentColor"
        aria-hidden="true"
      >
        <rect x="6" y="4.5" width="4.2" height="15" rx="1.4" />
        <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" />
      </svg>
    {:else}
      {timer.primaryLabel}
    {/if}
  </Button>
  <!-- Free plan: focus ends when you want it to -->
  {#if timer.free && (timer.phase === "focus" || timer.phase === "paused")}
    <Button
      variant="quiet"
      data-tour="take-break"
      onclick={() => timer.takeBreak()}
    >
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
