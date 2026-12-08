<script lang="ts">
  import { NAV_ITEMS, REPO_URL, nav } from "$lib/nav.svelte";
  import Icon from "../Icon.svelte";
  import StarMark from "./StarMark.svelte";
</script>

<!-- A slim icon rail on the left; it widens to show labels on hover -->
<nav
  class="group fixed inset-y-0 left-0 z-30 flex w-16 flex-col gap-1.5 bg-surface/80 px-2.5 py-20 backdrop-blur-sm transition-[width] duration-200 ease-out focus-within:w-56 focus-within:shadow-xl hover:w-56 hover:shadow-xl max-[719px]:hidden"
  aria-label="Main"
>
  {#each NAV_ITEMS as item (item.id)}
    <button
      type="button"
      class="flex h-11 cursor-pointer items-center gap-3 overflow-hidden rounded-[12px] px-3 text-left font-bold whitespace-nowrap text-muted focus-ring hover:bg-bg hover:text-fg"
      onclick={() => nav.go(item.id)}
    >
      <Icon name={item.icon} size={20} class="shrink-0" />
      <span
        class="opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {item.label}
      </span>
    </button>
  {/each}
  <a
    href={REPO_URL}
    target="_blank"
    rel="noopener noreferrer"
    class="mt-auto flex h-11 items-center gap-3 overflow-hidden rounded-[12px] px-3 font-bold whitespace-nowrap text-muted focus-ring hover:bg-bg hover:text-fg"
  >
    <StarMark />
    <span
      class="opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
    >
      Star on GitHub
    </span>
  </a>
</nav>
