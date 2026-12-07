<script lang="ts">
  import type { Snippet } from "svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Coin from "../Coin.svelte";

  /** One thing in the shop: a preview, a name, and what you can do with it. */
  let {
    name,
    price,
    owned,
    inUse = false,
    onbuy,
    onuse,
    useLabel = "Use",
    preview,
  }: {
    name: string;
    price: number;
    owned: boolean;
    inUse?: boolean;
    onbuy: () => void;
    onuse?: () => void;
    useLabel?: string;
    preview: Snippet;
  } = $props();

  const short = $derived(price - wallet.balance);
  const action =
    "min-h-9 w-full cursor-pointer rounded-full px-3 text-[0.85rem] font-extrabold focus-ring disabled:cursor-not-allowed";
</script>

<div class="flex flex-col gap-2 rounded-[14px] bg-bg p-3">
  <div class="grid h-20 place-items-center rounded-[10px] bg-surface">
    {@render preview()}
  </div>
  <p class="text-[0.9rem] font-bold">{name}</p>
  {#if !owned}
    <button
      type="button"
      class={[
        action,
        "flex items-center justify-center gap-1.5 bg-focus text-on-color disabled:bg-track disabled:text-muted",
      ]}
      disabled={short > 0}
      onclick={onbuy}
    >
      <Coin size={15} />
      {short > 0 ? `${price} · ${short} to go` : `Buy for ${price}`}
    </button>
  {:else if inUse}
    <p class={[action, "grid place-items-center text-muted"]}>In use ✓</p>
  {:else if onuse}
    <button
      type="button"
      class={[action, "border-[1.5px] border-line text-fg hover:border-muted"]}
      onclick={onuse}
    >
      {useLabel}
    </button>
  {/if}
</div>
