<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { float } from "$lib/motion/water";

  type Props = HTMLButtonAttributes & {
    variant?: "primary" | "quiet" | "gold" | "ice";
    size?: "md" | "sm";
  };

  let { variant = "primary", size = "md", children, ...rest }: Props = $props();

  const variants = {
    primary: "bg-accent text-on-color",
    quiet:
      "border-[1.5px] border-line text-muted hover:border-muted hover:text-fg",
    gold: "border-[1.5px] border-gold text-gold enabled:hover:bg-gold/14",
    // Frozen over, like the clock when it's paused: ice with a frosty shine
    ice: "bg-ice bg-[linear-gradient(140deg,rgb(255_255_255/0.45),rgb(255_255_255/0)_45%,rgb(255_255_255/0.12)_70%,rgb(255_255_255/0)_80%)] text-on-color shadow-[inset_0_1px_0_rgb(255_255_255/0.55),inset_0_-2px_0_rgb(0_0_0/0.08)]",
  };
  const sizes = {
    md: "min-h-12 px-[1.6rem]",
    sm: "min-h-9 px-3.5 text-[0.92rem]",
  };
</script>

<button
  use:float
  type="button"
  class={[
    "cursor-pointer rounded-full font-extrabold focus-ring transition-transform duration-150 active:scale-97 disabled:cursor-not-allowed disabled:opacity-40",
    sizes[size],
    variants[variant],
  ]}
  {...rest}
>
  {@render children?.()}
</button>
