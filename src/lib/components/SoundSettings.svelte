<script lang="ts">
  import { BLOCKED_HELP, desktop, quiet } from "$lib/notify.svelte";
  import { settings } from "$lib/settings.svelte";
  import {
    ALARMS,
    AMBIENTS,
    ambient,
    chime,
    type AlarmSound,
    type AmbientSound,
  } from "$lib/sound";
  import Button from "./Button.svelte";
  import Slider from "./Slider.svelte";
  import Switch from "./Switch.svelte";

  const s = $derived(settings.current);

  const alarms = Object.entries(ALARMS) as [AlarmSound, { name: string }][];
  const ambients = [
    ["none", "Silence"],
    ...Object.entries(AMBIENTS).map(([k, v]) => [k, v.name]),
  ] as [AmbientSound | "none", string][];

  function pickAlarm(sound: AlarmSound): void {
    s.alarmSound = sound;
    chime("focus-end", sound); // a preview
  }

  function pickAmbient(kind: AmbientSound | "none"): void {
    s.ambient = kind;
    if (kind !== "none") ambient.preview(kind); // a 5-second preview
  }

  const option =
    "min-h-10 cursor-pointer rounded-[10px] border-[1.5px] border-line px-3 text-left text-[0.92rem] font-bold focus-ring hover:border-muted aria-checked:border-focus aria-checked:bg-focus/10";
</script>

<p class="py-2 font-semibold">
  Alarm sound <span class="font-normal text-muted">(click to hear it)</span>
</p>
<div
  class="grid grid-cols-2 gap-1.5"
  role="radiogroup"
  aria-label="Alarm sound"
>
  {#each alarms as [sound, { name }] (sound)}
    <button
      type="button"
      role="radio"
      class={option}
      aria-checked={s.alarmSound === sound}
      onclick={() => pickAlarm(sound)}
    >
      {name}
    </button>
  {/each}
</div>
<Slider
  label="Alarm volume"
  bind:value={s.alarmVolume}
  onchange={() => chime("focus-end")}
/>
<!-- Sound off: offer notifications instead, kindly -->
{#if s.alarmVolume === 0 && !s.quietMode}
  <div class="mt-1 rounded-[12px] bg-ice/15 p-3 text-[0.9rem]">
    <p>
      Studying somewhere quiet? Pomdora can show a small note on your screen
      instead, so you still know when to take a break.
    </p>
    <div class="mt-2">
      <Button size="sm" onclick={() => quiet.yes()}>Use notifications</Button>
    </div>
  </div>
{:else if s.alarmVolume === 0 && desktop.permission === "denied"}
  <p class="mt-1 text-[0.86rem] text-muted">{BLOCKED_HELP}</p>
{/if}

<p class="pt-3 pb-2 font-semibold">Background sound while you focus</p>
<div
  class="grid grid-cols-2 gap-1.5 min-[480px]:grid-cols-3"
  role="radiogroup"
  aria-label="Background sound"
>
  {#each ambients as [kind, name] (kind)}
    <button
      type="button"
      role="radio"
      class={option}
      aria-checked={s.ambient === kind}
      onclick={() => pickAmbient(kind)}
    >
      {name}
    </button>
  {/each}
</div>
<Slider
  label="Background volume"
  bind:value={s.ambientVolume}
  onchange={() => ambient.setVolume(s.ambientVolume)}
/>
<Switch bind:checked={s.ambientInBreaks}>Keep playing during breaks</Switch>
