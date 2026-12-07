<script lang="ts">
  import { formatTime } from "$lib/format";
  import { timer } from "$lib/timer.svelte";
  import AlarmBells from "./AlarmBells.svelte";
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
      const left = Math.max(0, timer.pauseEndsAt - timer.now);
      return `Resumes by itself in ${formatTime(left)}`;
    }
    if (timer.phase === "focus" && timer.extensionUsed > 0) {
      return `Includes ${timer.extensionUsed} extra min`;
    }
    if (timer.phase === "focus-done") {
      return `You worked ${timer.workedMinutes} min`;
    }
    return "";
  });
</script>

<div class="relative aspect-square w-[min(23rem,82vw)]">
  <!-- Rotated so the ring starts at 12 o'clock, not at 3 -->
  <svg
    class="size-full -rotate-90 fill-none stroke-10"
    viewBox="0 0 200 200"
    aria-hidden="true"
  >
    <circle class="stroke-track" cx="100" cy="100" r={RADIUS} />
    <!-- The amber zone: the part of the ring that came from extensions -->
    <circle
      class="stroke-extra opacity-35"
      cx="100"
      cy="100"
      r={RADIUS}
      style:stroke-dasharray={`${LENGTH * timer.extraFraction} ${LENGTH}`}
      style:stroke-dashoffset={-LENGTH * (1 - timer.extraFraction)}
    />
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
  <AlarmBells />

  <div class="absolute inset-0 flex flex-col items-center justify-center">
    <p
      class="text-[clamp(3.5rem,15vw,5.5rem)] leading-none font-extrabold tracking-[-0.02em] tabular-nums"
      role="timer"
    >
      <Odometer text={formatTime(timer.displayMs)} />
    </p>
    <p class="mt-2 min-h-[1.5em] text-[0.95rem] text-muted">{subTime}</p>
  </div>
</div>
