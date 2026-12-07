<script lang="ts">
  /** A volume slider, from 0 to 1. */
  let {
    value = $bindable(),
    label,
    onchange,
  }: { value: number; label: string; onchange?: () => void } = $props();

  const id = $props.id();
</script>

<div class="flex items-center gap-4 py-2">
  <label for={id} class="shrink-0 font-semibold">{label}</label>
  <input
    {id}
    type="range"
    min="0"
    max="1"
    step="0.05"
    class="w-full cursor-pointer accent-[var(--focus)]"
    bind:value
    {onchange}
  />
</div>
