<!-- Pomdora's pixel logo: the companion and the pixel wordmark. Drawn at
     2 screen pixels per art pixel, so the pixels stay sharp. The symbol
     keeps its colours; the wordmark takes the text colour, so it follows
     the theme. With `compact`, phones show the symbol alone. -->
<script lang="ts">
  import { logo } from "$lib/brand";

  let { compact = false }: { compact?: boolean } = $props();

  const SCALE = 2;
  const GAP = 4;
  const wordX = logo.symbolW + GAP;
  const wordW = logo.w - wordX;
</script>

<span class="flex items-center gap-2">
  <svg
    viewBox="0 0 {logo.symbolW} {logo.h}"
    width={logo.symbolW * SCALE}
    height={logo.h * SCALE}
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    {#each logo.symbol as { fill, d } (fill)}
      <path {fill} {d} />
    {/each}
  </svg>
  <svg
    class={compact ? "max-[480px]:hidden" : ""}
    viewBox="{wordX} 0 {wordW} {logo.h}"
    width={wordW * SCALE}
    height={logo.h * SCALE}
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <path fill="currentColor" d={logo.word} />
  </svg>
  <span class="sr-only">Pomdora</span>
</span>
