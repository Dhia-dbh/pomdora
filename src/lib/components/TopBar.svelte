<script lang="ts">
  import { cursor } from "$lib/cursor.svelte";
  import { settings } from "$lib/settings.svelte";
  import CoinBadge from "./CoinBadge.svelte";
  import NavDrawer from "./nav/NavDrawer.svelte";
  import PatchButton from "./PatchButton.svelte";
  import StreakButton from "./StreakButton.svelte";
  import ThemeToggle from "./ThemeToggle.svelte";

  // The side rail needs room: on small screens it becomes a menu button
  const layout = $derived(settings.current.layout);
  const patchable = $derived(cursor.bitten && !settings.current.systemCursor);
</script>

<header class="mb-2 flex h-12 shrink-0 items-center justify-between gap-2">
  <div class="flex items-center gap-2.5">
    {#if layout === "drawer"}
      <NavDrawer />
    {:else if layout === "rail"}
      <span class="min-[720px]:hidden"><NavDrawer /></span>
    {/if}
    <!-- On a phone, the patch button borrows the title's room for a while -->
    <p
      class={[
        "text-[1.1rem] font-extrabold",
        patchable && "max-[480px]:sr-only",
      ]}
    >
      Pomdora
    </p>
  </div>
  <div class="flex gap-1.5 sm:gap-2">
    <!-- Only while the cursor has a bite in it -->
    {#if patchable}
      <PatchButton />
    {/if}
    <CoinBadge />
    <StreakButton />
    <ThemeToggle />
  </div>
</header>
