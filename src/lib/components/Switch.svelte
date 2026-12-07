<script lang="ts">
  import type { Snippet } from "svelte";

  /** An on/off switch with a label and an optional hint below it. */
  let {
    checked = $bindable(false),
    children,
    hint,
  }: { checked?: boolean; children: Snippet; hint?: string } = $props();

  const id = $props.id();
</script>

<div class="flex items-start justify-between gap-4 py-2">
  <div>
    <label for={id} id="{id}-label" class="cursor-pointer font-semibold">
      {@render children()}
    </label>
    {#if hint}<p class="text-[0.86rem] text-muted">{hint}</p>{/if}
  </div>
  <button
    {id}
    type="button"
    role="switch"
    aria-labelledby="{id}-label"
    aria-checked={checked}
    class="relative mt-0.5 h-7 w-12 shrink-0 cursor-pointer rounded-full bg-track focus-ring transition-colors aria-checked:bg-focus"
    onclick={() => (checked = !checked)}
  >
    <span
      class={[
        "absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform",
        checked && "translate-x-5",
      ]}
    ></span>
  </button>
</div>
