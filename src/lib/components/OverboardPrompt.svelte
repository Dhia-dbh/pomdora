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

  // The window keeps its top edge when the slider shows or hides: it sits
  // where it's centred with the slider open. The slider is always laid
  // out (hidden when off), so its height is known either way.
  let body = $state<HTMLElement>();
  let height = $state(0); // the window's height right now
  let slider = $state(0); // the slider's height
  let vh = $state(innerHeight);

  $effect(() => {
    const dialog = body?.closest("dialog");
    if (!dialog) return;
    const observer = new ResizeObserver(() => (height = dialog.offsetHeight));
    observer.observe(dialog);
    return () => observer.disconnect();
  });

  const top = $derived(
    height ? Math.max(16, (vh - (height + (on ? 0 : slider))) / 2) : undefined,
  );
</script>

<svelte:window bind:innerHeight={vh} />

<Dialog
  bind:open={() => timer.asking, (open) => !open && (timer.asking = false)}
  title="Focus as long as you like"
  {top}
>
  <div class="relative" bind:this={body}>
    <p class="text-muted">
      Only take a break when you feel like it. Pomdora gives you a gentle nudge
      if you go overboard.
    </p>
    <label class="mt-4 flex cursor-pointer items-center gap-3 font-semibold">
      <input
        type="checkbox"
        class="size-5 cursor-pointer accent-[var(--focus)]"
        bind:checked={on}
      />
      Remind me if I go overboard
    </label>
    <div
      class={[!on && "invisible absolute inset-x-0"]}
      bind:offsetHeight={slider}
    >
      <Slider
        label="After"
        bind:value={minutes}
        min={30}
        max={120}
        step={5}
        shown={formatMinutes(minutes)}
      />
    </div>
    <p class="mt-3 text-[0.86rem] text-muted">
      You can change this in Settings.
    </p>
    <div class="mt-5 flex justify-end">
      <Button onclick={() => timer.answerOverboard(on, minutes)}>
        Start focus
      </Button>
    </div>
  </div>
</Dialog>
