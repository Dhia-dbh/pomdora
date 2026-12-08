<script lang="ts">
  import { FLAVOURS, cursorSvg, type Flavour } from "$lib/cursor";
  import { cursor } from "$lib/cursor.svelte";
  import { settings } from "$lib/settings.svelte";
  import Icon from "./Icon.svelte";
  import PatchButton from "./shop/PatchButton.svelte";
  import Switch from "./Switch.svelte";

  const s = $derived(settings.current);
  const flavours = Object.keys(FLAVOURS) as Flavour[];
  const preview = (f: Flavour) =>
    `data:image/svg+xml,${encodeURIComponent(cursorSvg(f, cursor.stage))}`;
</script>

<div
  class={["grid grid-cols-3 gap-2 py-2", s.systemCursor && "opacity-40"]}
  role="radiogroup"
  aria-label="Cursor"
>
  {#each flavours as flavour (flavour)}
    {@const locked = !cursor.unlocked(flavour)}
    {@const { name, price } = FLAVOURS[flavour]}
    <button
      type="button"
      role="radio"
      class="flex cursor-pointer flex-col items-center gap-1 rounded-[14px] border-2 border-transparent bg-bg p-2.5 text-[0.85rem] font-bold focus-ring disabled:cursor-not-allowed aria-checked:border-focus"
      aria-checked={s.cursor === flavour && !s.systemCursor}
      aria-label={locked ? `${name}, ${price} coins in the shop` : name}
      disabled={locked || s.systemCursor}
      onclick={() => (s.cursor = flavour)}
    >
      <img src={preview(flavour)} alt="" width="32" height="32" />
      <span class="flex items-center gap-1">
        {name}
        {#if locked}
          <span class="flex items-center gap-0.5 text-[0.78rem] text-muted">
            <Icon name="lock" size={12} />{price}
          </span>
        {/if}
      </span>
    </button>
  {/each}
</div>
{#if cursor.bitten && !s.systemCursor}
  <div
    class="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-bg px-3 py-2"
  >
    <p class="text-[0.88rem] text-muted">
      Bitten! It grows back as you focus ({cursor.stage} of 4).
    </p>
    <PatchButton />
  </div>
{/if}
<Switch bind:checked={s.systemCursor}>Use my computer's own cursor</Switch>
