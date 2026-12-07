<script lang="ts" generics="T extends string | number">
  /** Pick one of a few options, shown as a row of buttons. */
  let {
    value = $bindable(),
    options,
    label,
  }: {
    value: T;
    options: readonly (readonly [T, string])[];
    label: string;
  } = $props();
</script>

<div class="grid gap-1.5 py-2">
  <p class="font-semibold">{label}</p>
  <div
    class="flex flex-wrap gap-1.5 rounded-[14px] bg-bg p-1"
    role="radiogroup"
    aria-label={label}
  >
    {#each options as [option, text] (option)}
      <button
        type="button"
        role="radio"
        aria-checked={value === option}
        class="min-h-10 flex-1 cursor-pointer rounded-[10px] px-3 text-[0.92rem] font-bold whitespace-nowrap text-muted focus-ring hover:text-fg aria-checked:bg-surface aria-checked:text-fg aria-checked:shadow-sm"
        onclick={() => (value = option)}
      >
        {text}
      </button>
    {/each}
  </div>
</div>
