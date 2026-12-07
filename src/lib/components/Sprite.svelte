<script lang="ts">
  import sheet from "$lib/companion/tomato.png";
  import data from "$lib/companion/tomato.json";

  /** Plays one animation (an Aseprite tag) from the companion's sheet. */
  let {
    tag,
    scale = 3,
    once = false,
    still = false,
    flip = false,
    onend,
  }: {
    tag: string;
    scale?: number;
    once?: boolean; // stop on the last frame and call `onend`
    still?: boolean; // show the first frame only (calm motion)
    flip?: boolean; // face the other way
    onend?: () => void;
  } = $props();

  const tags = new Map(data.meta.frameTags.map((t) => [t.name, t]));
  const { w: sheetW, h: sheetH } = data.meta.size;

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
</script>

<div
  class="pixelated"
  style:width="{rect.w * scale}px"
  style:height="{rect.h * scale}px"
  style:background-image="url({sheet})"
  style:background-size="{sheetW * scale}px {sheetH * scale}px"
  style:background-position="-{rect.x * scale}px -{rect.y * scale}px"
  style:scale={flip ? "-1 1" : undefined}
></div>

<style>
  .pixelated {
    image-rendering: pixelated;
  }
</style>
