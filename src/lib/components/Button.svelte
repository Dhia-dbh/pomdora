<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { float } from "$lib/motion/water";

  type Props = HTMLButtonAttributes & {
    variant?: "primary" | "quiet" | "extra";
  };

  let { variant = "primary", children, ...rest }: Props = $props();

  const variants = {
    primary: "bg-accent text-on-color",
    quiet:
      "border-[1.5px] border-line text-muted hover:border-muted hover:text-fg",
    extra: "border-[1.5px] border-extra text-extra enabled:hover:bg-extra/14",
  };
</script>

<button
  use:float
  type="button"
  class={[
    "min-h-12 cursor-pointer rounded-full px-[1.6rem] font-extrabold focus-ring transition-transform duration-150 active:scale-97 disabled:cursor-not-allowed disabled:opacity-40",
    variants[variant],
  ]}
  {...rest}
>
  {@render children?.()}
</button>
