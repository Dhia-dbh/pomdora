<script lang="ts">
  import { settings } from "$lib/settings.svelte";
  import CoinBadge from "./CoinBadge.svelte";
  import NavDrawer from "./nav/NavDrawer.svelte";
  import StreakButton from "./StreakButton.svelte";
  import ThemeToggle from "./ThemeToggle.svelte";

  // The side rail needs room: on small screens it becomes a menu button
  const layout = $derived(settings.current.layout);
</script>

<header class="mb-2 flex h-12 shrink-0 items-center justify-between gap-2">
  <div class="flex items-center gap-2.5">
    {#if layout === "drawer"}
      <NavDrawer />
    {:else if layout === "rail"}
      <span class="min-[720px]:hidden"><NavDrawer /></span>
    {/if}
    <p class="text-[1.1rem] font-extrabold">Pomdora</p>
  </div>
  <div class="flex gap-1.5 sm:gap-2">
    <CoinBadge />
    <StreakButton />
    <ThemeToggle />
  </div>
</header>
