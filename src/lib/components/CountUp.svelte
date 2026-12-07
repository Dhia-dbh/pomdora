<script lang="ts">
  import { Tween } from "svelte/motion";
  import { calmMotion } from "$lib/settings.svelte";

  /** A number that counts up (or down) to its new value. */
  let { value }: { value: number } = $props();

  const shown = new Tween(0, { duration: 0 });
  $effect(() => {
    void shown.set(value, { duration: calmMotion() ? 0 : 700 });
  });
</script>

{Math.round(shown.current)}
