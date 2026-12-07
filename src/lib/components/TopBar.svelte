<script lang="ts">
  import { settings } from "$lib/settings.svelte";
  import CoinBadge from "./CoinBadge.svelte";
  import NavDrawer from "./nav/NavDrawer.svelte";
  import StreakButton from "./StreakButton.svelte";
  import ThemeToggle from "./ThemeToggle.svelte";
</script>

<header class="mb-8 flex items-center justify-between">
  <div class="flex items-center gap-3">
    {#if settings.current.layout === "drawer"}<NavDrawer />{/if}
    <p class="text-[1.1rem] font-extrabold">Pomdora</p>
  </div>
  <div class="flex gap-2">
    <CoinBadge />
    <StreakButton />
    <ThemeToggle />
  </div>
</header>
