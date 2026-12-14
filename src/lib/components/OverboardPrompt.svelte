<script lang="ts">
  import { formatMinutes } from "$lib/format";
  import { settings } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import Button from "./Button.svelte";
  import Dialog from "./Dialog.svelte";
  import Slider from "./Slider.svelte";

  // Asked once, before the first free session: after that it's a setting
  let on = $state(settings.current.overboard.on);
  let minutes = $state(settings.current.overboard.minutes);
</script>

<Dialog
  bind:open={() => timer.asking, (open) => !open && (timer.asking = false)}
  title="Focus as long as you like"
>
  <p class="text-muted">
    The Adaptive timer counts up, and you take a break when you feel like it.
    Pomdora can give you a gentle nudge if a session runs long.
  </p>
  <label class="mt-4 flex cursor-pointer items-center gap-3 font-semibold">
    <input
      type="checkbox"
      class="size-5 cursor-pointer accent-[var(--focus)]"
      bind:checked={on}
    />
    Remind me if I go overboard
  </label>
  {#if on}
    <Slider
      label="After"
      bind:value={minutes}
      min={30}
      max={120}
      step={5}
      shown={formatMinutes(minutes)}
    />
    <p class="text-[0.86rem] text-muted">
      The alarm plays 3 times, then the timer keeps counting until you take your
      break.
    </p>
  {/if}
  <p class="mt-3 text-[0.86rem] text-muted">You can change this in Settings.</p>
  <div class="mt-5 flex justify-end">
    <Button onclick={() => timer.answerOverboard(on, minutes)}>
      Start focus
    </Button>
  </div>
</Dialog>
