<script lang="ts">
  import { fly } from "svelte/transition";
  import { quiet } from "$lib/notify.svelte";
  import Button from "./Button.svelte";
</script>

<!-- Asked at a calm moment (a break), a few times at most: a browser
     can't tell when the device is muted -->
<section
  class="fixed inset-x-3 bottom-3 z-40 rounded-[20px] bg-surface p-4 shadow-2xl in-data-[layout=dock]:bottom-22 min-[720px]:in-data-[layout=rail]:left-21 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[23rem] sm:p-5"
  aria-labelledby="quiet-offer"
  transition:fly={{ y: 20, duration: 250 }}
>
  <h2 id="quiet-offer" class="font-extrabold">🤫 Somewhere quiet?</h2>
  <p class="mt-1 text-[0.92rem] text-muted">
    Is your device on mute, or are you somewhere you need to stay silent?
    Pomdora can remind you of your breaks with a small note on your screen
    instead of a sound.
  </p>
  <div class="mt-3 flex flex-wrap gap-2 sm:mt-4">
    <Button size="sm" onclick={() => quiet.yes()}>
      Yes, use notifications
    </Button>
    <Button size="sm" variant="quiet" onclick={() => quiet.no()}>
      No, I can hear it
    </Button>
    <Button size="sm" variant="quiet" onclick={() => quiet.later()}>
      Not now
    </Button>
  </div>
</section>
