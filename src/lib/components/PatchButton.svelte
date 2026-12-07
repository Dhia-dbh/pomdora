<script lang="ts">
  import { scale } from "svelte/transition";
  import { cursor } from "$lib/cursor.svelte";
  import { toasts } from "$lib/notify.svelte";
  import Icon from "./Icon.svelte";

  /** Heals a bitten cursor on the spot: free, as often as you like. */
  function patch(): void {
    cursor.patch();
    toasts.show("Good as new! 🩹");
  }
</script>

<button
  type="button"
  class="flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-focus/60 px-3 font-extrabold text-focus focus-ring hover:border-focus hover:bg-focus/10"
  aria-label="Patch me: heal the bitten cursor"
  onclick={patch}
  transition:scale={{ start: 0.6, duration: 180 }}
>
  <Icon name="bandage" size={18} />
  <span class="max-[480px]:sr-only">Patch me</span>
</button>
