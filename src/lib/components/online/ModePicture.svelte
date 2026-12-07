<script lang="ts">
  import type { RoomMode } from "$lib/online/rooms";

  /** A small picture of who controls the clock, for each room mode. */
  let { mode, size = 72 }: { mode: RoomMode; size?: number } = $props();
</script>

<svg
  viewBox="0 0 72 48"
  width={size}
  height={(size * 48) / 72}
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#if mode === "apart"}
    <!-- Three clocks, each on its own time -->
    {#each [[14, 28, -60], [36, 24, 30], [58, 28, 120]] as [x, y, turn] (x)}
      <circle cx={x} cy={y} r="9" />
      <path d="M{x} {y}v-5.5" transform="rotate({turn} {x} {y})" />
      <path d="M{x} {y}h3.5" />
    {/each}
  {:else if mode === "host"}
    <!-- One clock, and a crown for the one who runs it -->
    <circle cx="36" cy="30" r="13" />
    <path d="M36 30v-8M36 30l5 3" />
    <path
      d="M27 11l3 5 6-6 6 6 3-5v8H27Z"
      fill="currentColor"
      fill-opacity="0.25"
    />
  {:else if mode === "anyone"}
    <!-- One clock with many hands reaching for it -->
    <circle cx="36" cy="26" r="12" />
    <path d="M36 26v-7M36 26l4 3" />
    {#each [[12, 26], [60, 26], [36, 46]] as [x, y] (x * 100 + y)}
      <circle cx={x} cy={y} r="3.5" fill="currentColor" fill-opacity="0.25" />
      <path
        d="M{x} {y}L{36 + (x - 36) * 0.55} {26 + (y - 26) * 0.55}"
        stroke-dasharray="2 3"
      />
    {/each}
  {:else}
    <!-- A ballot box, with a vote going in -->
    <path d="M18 24h36v18H18ZM28 24h16" />
    <path d="M30 6h12v14H30Z" fill="currentColor" fill-opacity="0.15" />
    <path d="M33 13l2.5 2.5L40 10" />
  {/if}
</svg>
