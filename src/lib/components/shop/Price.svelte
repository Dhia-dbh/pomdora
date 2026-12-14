<script lang="ts">
  import { focusToEarn } from "$lib/coins";
  import { formatMinutes } from "$lib/format";
  import { timer } from "$lib/timer.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Coin from "../Coin.svelte";

  /** A price, and (when it's out of reach) the focus time still needed. */
  let { price }: { price: number } = $props();

  // Free sessions have no set length: count in sessions of 25 min, the
  // shortest that earns the finish bonus by default
  const minutes = $derived(
    focusToEarn(price - wallet.balance, timer.free ? 25 : timer.sessionMinutes),
  );
</script>

<span class="flex items-center gap-1.5 font-extrabold tabular-nums">
  <Coin size={15} />{price}
</span>
{#if minutes > 0}
  <span class="block text-[0.78rem] text-muted">
    About {formatMinutes(minutes)} of focus to go
  </span>
{/if}
