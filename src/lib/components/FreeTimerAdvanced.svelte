<script lang="ts">
  import {
    efficiency,
    FREE_DEFAULTS,
    FREE_LIMITS,
    tidyOptions,
    type FreeTimerOptions,
  } from "$lib/breaks";
  import { formatMinutes } from "$lib/format";
  import { settings } from "$lib/settings.svelte";
  import Button from "./Button.svelte";
  import Slider from "./Slider.svelte";

  // The free timer's numbers, for people who like to tune: collapsed by
  // default, and each change keeps the others consistent
  const o = $derived(settings.current.free);

  function tidy(): void {
    settings.current.free = tidyOptions(settings.current.free);
  }

  function reset(): void {
    settings.current.free = { ...FREE_DEFAULTS };
  }

  const isDefault = $derived(
    (Object.keys(FREE_DEFAULTS) as (keyof FreeTimerOptions)[]).every(
      (key) => o[key] === FREE_DEFAULTS[key],
    ),
  );

  // What a round of 4 × 25 min with the first breaks comes out at
  const example = $derived.by(() => {
    const shorts = 3 * Math.max(5, Math.round((25 * o.startShare) / 100));
    const room = 100 * (100 / o.earlyTarget - 1) - shorts;
    const long = Math.min(o.longestLong, Math.max(o.shortestLong, room));
    return {
      long: Math.round(long),
      efficiency: Math.round(efficiency(100, shorts + long) * 100),
    };
  });

  const range = (key: keyof FreeTimerOptions) => {
    const [min, max, step] = FREE_LIMITS[key];
    return { min, max, step };
  };

  const hint = "text-[0.86rem] text-muted";
  const group = "mt-3 font-extrabold";
</script>

<details class="group py-2">
  <summary
    class="cursor-pointer rounded-md font-semibold focus-ring marker:text-muted"
  >
    Advanced
  </summary>

  <p class="{hint} mt-2">
    Efficiency is how much of a round you spend focusing: focus ÷ (focus +
    breaks), from a round's first session to the end of its long break. A lower
    target means longer long breaks.
  </p>

  <p class={group}>Efficiency target</p>
  <Slider
    label="Early in the day"
    bind:value={o.earlyTarget}
    {...range("earlyTarget")}
    shown="{o.earlyTarget} %"
    onchange={tidy}
  />
  <Slider
    label="Later on"
    bind:value={o.lateTarget}
    {...range("lateTarget")}
    shown="{o.lateTarget} %"
    onchange={tidy}
  />
  <Slider
    label="Later starts after"
    bind:value={o.switchAfterMin}
    {...range("switchAfterMin")}
    shown={formatMinutes(o.switchAfterMin)}
    onchange={tidy}
  />
  <p class={hint}>Counted in focus time today, breaks not included.</p>

  <p class={group}>Break growth</p>
  <Slider
    label="First break"
    bind:value={o.startShare}
    {...range("startShare")}
    shown="{o.startShare} %"
    onchange={tidy}
  />
  <Slider
    label="Grows by"
    bind:value={o.growthPerHour}
    {...range("growthPerHour")}
    shown="{o.growthPerHour} pt/h"
    onchange={tidy}
  />
  <Slider
    label="Up to"
    bind:value={o.maxShare}
    {...range("maxShare")}
    shown="{o.maxShare} %"
    onchange={tidy}
  />
  <p class={hint}>
    A break is this share of the session before it, growing with each hour of
    focus today. Never shorter than 5 min.
  </p>

  <p class={group}>Long break</p>
  <Slider
    label="Shortest"
    bind:value={o.shortestLong}
    {...range("shortestLong")}
    shown="{o.shortestLong} min"
    onchange={tidy}
  />
  <Slider
    label="Longest"
    bind:value={o.longestLong}
    {...range("longestLong")}
    shown="{o.longestLong} min"
    onchange={tidy}
  />
  <p class={hint}>
    With these numbers, 4 × 25 min earn a long break of about {example.long} min,
    and the round is about {example.efficiency} % focus.
  </p>

  <div class="mt-3">
    <Button size="sm" variant="quiet" disabled={isDefault} onclick={reset}>
      Reset to defaults
    </Button>
  </div>
</details>
