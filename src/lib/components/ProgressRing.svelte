<script lang="ts">
  import { formatTime } from "$lib/format";
  import { timer } from "$lib/timer.svelte";
  import AlarmBells from "./AlarmBells.svelte";
  import Companion from "./Companion.svelte";
  import Odometer from "./Odometer.svelte";

  const RADIUS = 88;
  const LENGTH = 2 * Math.PI * RADIUS; // the circle's circumference

  // Animate smoothly, but only after the first draw (no sweep on page load)
  let ready = $state(false);
  $effect(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => (ready = true)));
  });

  const subTime = $derived.by(() => {
    if (timer.phase === "paused") {
      return `Paused for ${formatTime(timer.pausedFor)}`;
    }
    if (timer.phase === "focus-done") {
      return `You worked ${timer.workedMinutes} min`;
    }
    return "";
  });
</script>

<!-- Its size comes from --ring (set by the page to fit the screen) -->
<div id="clock" class="relative aspect-square" style:width="var(--ring)">
  <!-- Rotated so the ring starts at 12 o'clock, not at 3 -->
  <svg
    class="size-full -rotate-90 fill-none stroke-10"
    viewBox="0 0 200 200"
    aria-hidden="true"
  >
    <circle class="stroke-track" cx="100" cy="100" r={RADIUS} />
    <circle
      class={[
        timer.phase === "paused" ? "stroke-ice" : "stroke-accent",
        ready && "[transition:stroke-dashoffset_0.3s_linear,stroke_0.4s_ease]",
      ]}
      cx="100"
      cy="100"
      r={RADIUS}
      stroke-linecap="round"
      style:stroke-dasharray={LENGTH}
      style:stroke-dashoffset={LENGTH * (1 - timer.progress)}
    />
  </svg>
  <!-- The ring's outer edge: the companion can stand on top of it -->
  <div
    class="pointer-events-none absolute inset-[3.5%] rounded-full"
    data-perch="round"
  ></div>
  <AlarmBells />

  <div class="absolute inset-0 flex flex-col items-center justify-center">
    <h1
      class={[
        "mb-[0.4em] text-[max(0.85rem,calc(var(--ring)*0.052))] font-semibold",
        timer.phase === "paused" ? "text-ice" : "text-accent",
      ]}
    >
      {timer.phaseLabel}
    </h1>
    <p
      class="text-[calc(var(--ring)*0.235)] leading-none font-extrabold tracking-[-0.02em] tabular-nums"
      role="timer"
    >
      <Odometer text={formatTime(timer.displayMs)} />
    </p>
    <p
      class="mt-[0.5em] min-h-[1.5em] text-[max(0.78rem,calc(var(--ring)*0.043))] text-muted"
    >
      {subTime}
    </p>
  </div>
  <!-- The companion lives on the clock -->
  <Companion />
</div>
