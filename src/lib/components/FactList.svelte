<script lang="ts">
  /** Label/value pairs, e.g. ["Pauses", "2 × 3 min"]. */
  let { rows }: { rows: [string, string | number][] } = $props();
</script>

<dl class="grid gap-[0.45rem] text-[0.95rem]">
  {#each rows as [label, value] (label)}
    <div class="flex justify-between gap-4">
      <dt class="text-muted">{label}</dt>
      <dd class="font-extrabold tabular-nums">{value}</dd>
    </div>
  {/each}
</dl>
