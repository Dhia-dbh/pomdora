<script lang="ts">
  import hatSheet from "$lib/companion/hats.png";
  import hatData from "$lib/companion/hats.json";
  import goldSheet from "$lib/companion/tomato-gold.png";
  import nightSheet from "$lib/companion/tomato-night.png";
  import seaSheet from "$lib/companion/tomato-sea.png";
  import data from "$lib/companion/tomato.json";
  import woodSheet from "$lib/companion/tomato.png";
  import type { BoxId, HatId } from "$lib/companion";

  /** Plays one animation (an Aseprite tag) from the companion's sheet. */
  let {
    tag,
    scale = 3,
    once = false,
    still = false,
    flip = false,
    box = "wood",
    hat = "",
    onend,
  }: {
    tag: string;
    scale?: number;
    once?: boolean; // stop on the last frame and call `onend`
    still?: boolean; // show the first frame only (calm motion)
    flip?: boolean; // face the other way
    box?: BoxId;
    hat?: HatId | "";
    onend?: () => void;
  } = $props();

  const SHEETS: Record<BoxId, string> = {
    wood: woodSheet,
    sea: seaSheet,
    night: nightSheet,
    gold: goldSheet,
  };
  const tags = new Map(data.meta.frameTags.map((t) => [t.name, t]));
  const heads = data.meta.slices[0].keys; // where a hat sits, per frame
  const hats = new Map(hatData.frames.map((f) => [f.filename, f.frame]));

  let frame = $state(0);

  $effect(() => {
    const { from, to } = tags.get(tag) ?? { from: 0, to: 0 };
    let i = from;
    let timeout = 0;
    frame = i;
    if (still) {
      if (once) timeout = window.setTimeout(() => onend?.(), 800);
      return () => clearTimeout(timeout);
    }
    const next = () => {
      timeout = window.setTimeout(() => {
        if (i < to) i++;
        else if (once) return onend?.();
        else i = from;
        frame = i;
        next();
      }, data.frames[i].duration);
    };
    next();
    return () => clearTimeout(timeout);
  });

  const rect = $derived(data.frames[frame].frame);
  const head = $derived(heads[frame].bounds);
  const hatRect = $derived(hat ? hats.get(hat) : undefined);

  /** A piece of a sheet, scaled up with crisp pixels. */
  const piece = (
    sheet: string,
    r: { x: number; y: number },
    size: { w: number; h: number },
  ) =>
    `background-image: url(${sheet}); background-size: ${size.w * scale}px ${size.h * scale}px; background-position: -${r.x * scale}px -${r.y * scale}px;`;
</script>

<div
  class="relative"
  style:width="{rect.w * scale}px"
  style:height="{rect.h * scale}px"
  style:scale={flip ? "-1 1" : undefined}
>
  <div
    class="pixelated absolute inset-0"
    style={piece(SHEETS[box], rect, data.meta.size)}
  ></div>
  {#if hatRect && head.w > 0}
    <!-- The hat's bottom middle sits on the top of the head -->
    <div
      class="pixelated absolute"
      style:left="{(head.x - hatRect.w / 2) * scale}px"
      style:top="{(head.y - hatRect.h + 3) * scale}px"
      style:width="{hatRect.w * scale}px"
      style:height="{hatRect.h * scale}px"
      style={piece(hatSheet, hatRect, hatData.meta.size)}
    ></div>
  {/if}
</div>

<style>
  .pixelated {
    image-rendering: pixelated;
  }
</style>
