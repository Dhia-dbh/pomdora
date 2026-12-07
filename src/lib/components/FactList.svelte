<script lang="ts">
  import CountUp from "./CountUp.svelte";

  /**
   * Label/value pairs, e.g. ["Pauses", "2 × 3 min"]. Numbers count up when
   * they change, with an optional unit: ["Focus time", 50, "min"].
   */
  let { rows }: { rows: [string, string | number, string?][] } = $props();
</script>

<dl class="grid gap-[0.45rem] text-[0.95rem]">
  {#each rows as [label, value, unit] (label)}
    <div class="flex justify-between gap-4">
      <dt class="text-muted">{label}</dt>
      <dd class="font-extrabold tabular-nums">
        {#if typeof value === "number"}<CountUp {value} />{unit
            ? ` ${unit}`
            : ""}{:else}{value}{/if}
      </dd>
    </div>
  {/each}
</dl>
