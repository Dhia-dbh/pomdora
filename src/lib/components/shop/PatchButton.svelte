<script lang="ts">
  import { PRICES } from "$lib/coins";
  import { cursor } from "$lib/cursor.svelte";
  import { toasts } from "$lib/notify.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Button from "../Button.svelte";
  import Coin from "../Coin.svelte";
  import Icon from "../Icon.svelte";

  /** Heals a bitten cursor on the spot, for a few coins. */
  function patch(): void {
    if (cursor.patch()) toasts.show("Good as new! 🩹");
  }
</script>

<Button
  variant="quiet"
  size="sm"
  aria-label="Patch the cursor for {PRICES.patch} coins"
  disabled={!cursor.bitten || wallet.balance < PRICES.patch}
  onclick={patch}
>
  <span class="flex items-center gap-1.5">
    <Icon name="bandage" size={16} />
    Patch it
    <span class="flex items-center gap-1 tabular-nums">
      <Coin size={13} />{PRICES.patch}
    </span>
  </span>
</Button>
