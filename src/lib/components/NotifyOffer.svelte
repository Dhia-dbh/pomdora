<script lang="ts">
  import { fly } from "svelte/transition";
  import { DESKTOP_NOTICES, desktop } from "$lib/notify.svelte";
  import Button from "./Button.svelte";
</script>

<!-- Asked before the browser's own prompt, with the full list up front -->
<section
  class="fixed bottom-5 left-5 z-40 max-w-[22rem] rounded-[20px] bg-surface p-5 shadow-2xl in-data-[layout=dock]:bottom-22 min-[720px]:in-data-[layout=rail]:left-21"
  aria-labelledby="notify-offer"
  transition:fly={{ y: 20, duration: 250 }}
>
  <h2 id="notify-offer" class="font-extrabold">🔔 A heads-up in other tabs?</h2>
  <p class="mt-1 text-[0.92rem] text-muted">
    Pomdora will only notify you when:
  </p>
  <ul class="mt-1.5 grid gap-0.5 text-[0.92rem] font-semibold">
    {#each Object.values(DESKTOP_NOTICES) as notice (notice)}
      <li>· {notice.toLowerCase()}</li>
    {/each}
  </ul>
  <p class="mt-1.5 text-[0.92rem] text-muted">Nothing else, ever.</p>
  <div class="mt-4 flex gap-2">
    <Button onclick={() => desktop.allow()}>Allow</Button>
    <Button variant="quiet" onclick={() => desktop.decline()}>Not now</Button>
  </div>
</section>
