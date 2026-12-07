<script lang="ts">
  /** A number with − and + buttons, e.g. "Break length: − 5 min +". */
  let {
    value = $bindable(),
    min,
    max,
    step = 1,
    label,
    unit = "min",
    tone = "focus",
    compact = false,
    onchange,
  }: {
    value: number;
    min: number;
    max: number;
    step?: number;
    label: string;
    unit?: string;
    tone?: "focus" | "break";
    compact?: boolean; // smaller, for tight spots
    /** Called instead of changing `value`, for values owned elsewhere. */
    onchange?: (delta: number) => void;
  } = $props();

  function change(delta: number): void {
    if (onchange) onchange(delta);
    else value = Math.min(max, Math.max(min, value + delta));
  }

  const button = $derived([
    "cursor-pointer rounded-full border-[1.5px] font-extrabold focus-ring disabled:cursor-not-allowed disabled:opacity-35",
    compact ? "size-8 text-[1.05rem]" : "size-[2.6rem] text-[1.3rem]",
    tone === "break" ? "border-break text-break" : "border-focus text-focus",
  ]);
</script>

<div
  class={["flex items-center justify-center", compact ? "gap-2" : "gap-4"]}
  role="group"
  aria-label={label}
>
  <button
    type="button"
    class={button}
    aria-label="Less"
    disabled={value <= min}
    onclick={() => change(-step)}
  >
    −
  </button>
  <output
    class={[
      "font-extrabold tabular-nums",
      compact ? "min-w-16 text-[1.05rem]" : "min-w-20 text-[1.4rem]",
    ]}
    aria-live="polite"
  >
    {value}
    {unit}
  </output>
  <button
    type="button"
    class={button}
    aria-label="More"
    disabled={value >= max}
    onclick={() => change(step)}
  >
    +
  </button>
</div>
