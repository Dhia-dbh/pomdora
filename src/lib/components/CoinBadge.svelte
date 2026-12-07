<script lang="ts">
  import { nav } from "$lib/nav.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Coin from "./Coin.svelte";
</script>

<button
  type="button"
  class="flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line px-3.5 font-extrabold tabular-nums focus-ring hover:border-muted"
  aria-label="{wallet.balance} coins. Open the shop"
  aria-haspopup="dialog"
  onclick={() => nav.go("shop")}
>
  <Coin spin={wallet.gains} />
  {wallet.balance}
</button>
