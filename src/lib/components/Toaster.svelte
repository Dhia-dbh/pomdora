<script lang="ts">
  import { fly } from "svelte/transition";
  import { toasts } from "$lib/notify.svelte";
</script>

<div
  class="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4"
  aria-live="polite"
>
  {#each toasts.list as toast (toast.id)}
    <button
      type="button"
      class="pointer-events-auto max-w-[28rem] cursor-pointer rounded-[16px] bg-fg px-5 py-3 text-left font-semibold text-bg shadow-xl"
      title="Dismiss"
      transition:fly={{ y: -16, duration: 220 }}
      onclick={() => toasts.dismiss(toast.id)}
    >
      {toast.text}
    </button>
  {/each}
</div>
