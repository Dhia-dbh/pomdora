<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { float } from "$lib/motion/water";

  type Props = HTMLButtonAttributes & {
    variant?: "primary" | "quiet" | "extra";
    size?: "md" | "sm";
  };

  let { variant = "primary", size = "md", children, ...rest }: Props = $props();

  const variants = {
    primary: "bg-accent text-on-color",
    quiet:
      "border-[1.5px] border-line text-muted hover:border-muted hover:text-fg",
    extra: "border-[1.5px] border-extra text-extra enabled:hover:bg-extra/14",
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
