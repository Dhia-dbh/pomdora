<script lang="ts">
  /** A slider: a volume from 0 to 1 by default, or any range. */
  let {
    value = $bindable(),
    label,
    min = 0,
    max = 1,
    step = 0.05,
    shown,
    onchange,
  }: {
    value: number;
    label: string;
    min?: number;
    max?: number;
    step?: number;
    shown?: string; // the value in words, shown after the slider
    onchange?: () => void;
  } = $props();

  const id = $props.id();
</script>

<div class="flex items-center gap-4 py-2">
  <!-- With a value shown (a list of settings), labels share a width so the
       sliders line up -->
  <label for={id} class={["shrink-0 font-semibold", shown && "w-36"]}>
    {label}
  </label>
  <input
    {id}
    type="range"
    {min}
    {max}
    {step}
    class="w-full cursor-pointer accent-[var(--focus)]"
    aria-valuetext={shown}
    bind:value
    {onchange}
  />
  {#if shown}
    <output
      for={id}
      class="w-24 shrink-0 text-right font-extrabold tabular-nums"
    >
      {shown}
    </output>
  {/if}
</div>
