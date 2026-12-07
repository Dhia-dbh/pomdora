<script lang="ts">
  import { NICKNAME_MAX } from "$lib/companion";
  import { settings } from "$lib/settings.svelte";
  import Choice from "./Choice.svelte";
  import CursorPicker from "./CursorPicker.svelte";
  import NotifySettings from "./NotifySettings.svelte";
  import SoundSettings from "./SoundSettings.svelte";
  import Dialog from "./Dialog.svelte";
  import Stepper from "./Stepper.svelte";
  import Switch from "./Switch.svelte";
  import ThemePicker from "./ThemePicker.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  const s = $derived(settings.current);

  const section =
    "mt-5 mb-1 text-[0.8rem] font-extrabold tracking-wider text-muted uppercase first:mt-0";
</script>

<Dialog bind:open title="Settings">
  <h3 class={section}>Profile</h3>
  <label class="grid gap-1 py-2 font-semibold">
    What the companion calls you
    <input
      class="rounded-[10px] border-[1.5px] border-line bg-bg px-3 py-2 font-semibold focus-ring"
      maxlength={NICKNAME_MAX}
      placeholder="Your name"
      bind:value={s.nickname}
    />
  </label>

  <h3 class={section}>Alarm</h3>
  <Choice
    label="The alarm rings for"
    bind:value={s.alarmSeconds}
    options={[
      [5, "5 s"],
      [10, "10 s"],
      [30, "30 s"],
      [0, "Until I stop it"],
    ]}
  />
  <Switch
    bind:checked={s.autoBreak}
    hint="The alarm still rings, so you know it's time to stop."
  >
    Start the break by itself
  </Switch>
  <Switch bind:checked={s.autoFocus}>Start the next session by itself</Switch>
  <Switch
    bind:checked={s.autoExtend}
    hint="Once per session, from your extra-time budget."
  >
    Add 5 extra minutes when focus ends
  </Switch>

  <h3 class={section}>Sounds</h3>
  <SoundSettings />

  <h3 class={section}>Desktop notifications</h3>
  <NotifySettings />

  <h3 class={section}>Streak and calendar</h3>
  <p class="py-2 font-semibold">Shortest session that keeps your streak</p>
  <Stepper
    label="Streak minimum"
    bind:value={s.streakMinimum}
    min={5}
    max={90}
    step={5}
  />
  <Choice
    label="Weeks start on"
    bind:value={s.weekStarts}
    options={[
      ["monday", "Monday"],
      ["sunday", "Sunday"],
    ]}
  />

  <h3 class={section}>Look</h3>
  <p class="pt-2 font-semibold">Theme</p>
  <ThemePicker />
  <p class="pt-3 font-semibold">Cursor</p>
  <CursorPicker />
  <Switch
    bind:checked={s.companion}
    hint="A tomato in the corner who cheers you on, and sometimes bites your cursor."
  >
    Show the companion
  </Switch>
  <Choice
    label="Menu"
    bind:value={s.layout}
    options={[
      ["rail", "Side rail"],
      ["drawer", "Drawer"],
      ["dock", "Dock"],
    ]}
  />
  <Choice
    label="Animations"
    bind:value={s.motion}
    options={[
      ["system", "Like my system"],
      ["reduced", "Calm"],
      ["full", "Lively"],
    ]}
  />
</Dialog>
