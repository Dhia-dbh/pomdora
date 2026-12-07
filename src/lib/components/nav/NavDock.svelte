<script lang="ts">
  import { NAV_ITEMS, nav } from "$lib/nav.svelte";
  import Icon from "../Icon.svelte";
</script>

<!-- A floating dock at the bottom, labels shown on hover -->
<nav
  class="fixed inset-x-0 bottom-5 z-30 mx-auto flex w-fit gap-1 rounded-full bg-surface p-1.5 shadow-xl"
  aria-label="Main"
>
  {#each NAV_ITEMS as item (item.id)}
    <button
      type="button"
      class="group relative grid size-11 cursor-pointer place-items-center rounded-full text-muted focus-ring hover:bg-bg hover:text-fg"
      aria-label={item.label}
      onclick={() => nav.go(item.id)}
    >
      <Icon name={item.icon} size={20} />
      <span
        class="pointer-events-none absolute bottom-[calc(100%+0.6rem)] rounded-[8px] bg-fg px-2.5 py-1 text-[0.8rem] font-bold whitespace-nowrap text-bg opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        aria-hidden="true"
      >
        {item.label}
      </span>
    </button>
  {/each}
</nav>
