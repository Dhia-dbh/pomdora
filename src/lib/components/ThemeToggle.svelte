<script lang="ts">
  import { theme } from "$lib/settings.svelte";

  const next = $derived(theme.current === "dark" ? "light" : "dark");
</script>

<button
  type="button"
  class="focus-ring grid size-10 cursor-pointer place-items-center rounded-full border border-line text-muted hover:text-fg"
  aria-label="Switch to {next} mode"
  onclick={() => theme.toggle()}
>
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    {#if theme.current === "dark"}
      <path
        d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"
        fill="currentColor"
      />
    {:else}
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      <path
        d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
    {/if}
  </svg>
</button>
