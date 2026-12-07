<script lang="ts">
  /** Shows a time like "24:59" with digits that roll when they change. */
  let { text }: { text: string } = $props();

  const DIGITS = "0123456789";
</script>

<span class="sr-only">{text}</span>
<span class="inline-flex" aria-hidden="true">
  {#each text as char, i (i)}
    {#if DIGITS.includes(char)}
      <span class="inline-block h-[1em] w-[1ch] overflow-hidden">
        <span class="roll block" style:translate="0 -{Number(char)}em">
          {#each DIGITS as d (d)}<span class="block h-[1em]">{d}</span>{/each}
        </span>
      </span>
    {:else}
      <span>{char}</span>
    {/if}
  {/each}
</span>

<style>
  .roll {
    transition: translate 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  }
</style>
