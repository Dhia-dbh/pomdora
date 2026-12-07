<script lang="ts">
  import { THEMES, theme, type ThemeId } from "$lib/themes.svelte";
  import Icon from "./Icon.svelte";

  const ids = Object.keys(THEMES) as ThemeId[];
</script>

<div
  class="grid grid-cols-2 gap-2 py-2 min-[480px]:grid-cols-3"
  role="radiogroup"
  aria-label="Theme"
>
  {#each ids as id (id)}
    {@const locked = !theme.unlocked(id)}
    {@const { name, price } = THEMES[id]}
    <!-- Each card carries its own theme, so it previews itself -->
    <button
      type="button"
      role="radio"
      data-theme={id}
      class="cursor-pointer rounded-[14px] border-2 border-transparent bg-bg p-2.5 text-left text-fg focus-ring disabled:cursor-not-allowed aria-checked:border-focus"
      aria-checked={theme.current === id}
      aria-label={locked ? `${name}, ${price} coins in the shop` : name}
      disabled={locked}
      onclick={() => theme.set(id)}
    >
      <span class="flex h-9 items-center gap-1.5 rounded-[9px] bg-surface px-2">
        <span class="size-3 rounded-full bg-focus"></span>
        <span class="size-3 rounded-full bg-break"></span>
        <span class="size-3 rounded-full bg-extra"></span>
        <span class="size-3 rounded-full bg-ice"></span>
      </span>
      <span
        class="mt-2 flex items-center justify-between gap-1 text-[0.88rem] font-bold"
      >
        {name}
        {#if locked}
          <span class="flex items-center gap-1 text-[0.8rem] text-muted">
            <Icon name="lock" size={13} />{price}
          </span>
        {:else if theme.current === id}
          <Icon name="check" size={15} class="text-focus" />
        {/if}
      </span>
    </button>
  {/each}
</div>
