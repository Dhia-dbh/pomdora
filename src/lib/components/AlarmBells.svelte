<script lang="ts">
  import { untrack } from "svelte";
  import { timer } from "$lib/timer.svelte";

  // Drawn over the ring (viewBox 0 0 200 200): two old alarm-clock bells
  // and the hammer between them
  const R = 101; // distance of the bells from the centre
  const ANGLE = 40; // degrees from the top
  const rad = (ANGLE * Math.PI) / 180;
  const BELLS = [-1, 1].map((side) => ({
    x: 100 + side * R * Math.sin(rad),
    y: 100 - R * Math.cos(rad),
    turn: side * ANGLE,
  }));

  /** Ice shards that fly off when a pause ends: [dx, dy, spin]. */
  const SHARDS = [
    [-16, -14, -120],
    [-6, -22, 80],
    [8, -20, 140],
    [17, -10, -90],
    [-19, 2, 60],
    [19, 4, -150],
    [-9, 10, 110],
    [10, 12, -70],
  ];

  const shown = $derived(
    timer.ringing ||
      ["focus", "paused", "focus-done", "break"].includes(timer.phase),
  );
  const frozen = $derived(timer.phase === "paused");

  // Moments worth a little animation: a pause ending, extra time added
  let shatters = $state(0);
  let snoozes = $state(0);
  let lastPhase = timer.phase;
  let lastOvertime = timer.inOvertime;
  $effect(() => {
    const phase = timer.phase;
    if (lastPhase === "paused" && phase === "focus") untrack(() => shatters++);
    lastPhase = phase;
  });
  $effect(() => {
    const overtime = timer.inOvertime;
    if (overtime && !lastOvertime) untrack(() => snoozes++);
    lastOvertime = overtime;
  });
</script>

<svg
  class="pointer-events-none absolute inset-0 size-full overflow-visible"
  viewBox="0 0 200 200"
  aria-hidden="true"
  style:color={frozen ? "var(--ice)" : "var(--accent)"}
>
  {#if timer.ringing}
    {#each [0, 0.6, 1.2] as delay (delay)}
      <circle
        class="ripple"
        cx="100"
        cy="100"
        r="88"
        style:animation-delay="{delay}s"
      />
    {/each}
  {/if}

  <g
    class={[
      "rig",
      shown && "shown",
      timer.ringing && "ringing",
      timer.phase === "focus" && "ticking",
    ]}
  >
    {#key snoozes}
      <g class={snoozes > 0 ? "snooze" : ""}>
        <!-- The hammer, between the bells -->
        <g class="hammer">
          <line
            x1="100"
            y1="8"
            x2="100"
            y2="-2"
            stroke="currentColor"
            stroke-width="2.6"
            stroke-linecap="round"
          />
          <circle cx="100" cy="-4.5" r="3.6" fill="currentColor" />
        </g>

        {#each BELLS as bell, i (i)}
          <g transform="translate({bell.x} {bell.y}) rotate({bell.turn})">
            <g class="bell">
              <line
                x1="0"
                y1="5"
                x2="0"
                y2="11"
                stroke="currentColor"
                stroke-width="3"
                stroke-linecap="round"
              />
              <path
                d="M-14 5C-14-6-7.5-12.5 0-12.5S14-6 14 5Z"
                fill="currentColor"
              />
              <path
                d="M-16.5 5.5H16.5"
                stroke="currentColor"
                stroke-width="3.2"
                stroke-linecap="round"
              />
              <circle cx="0" cy="-14.5" r="2.6" fill="currentColor" />
              <!-- A highlight, so the dome reads as metal -->
              <path
                d="M-8.5 0C-8.5-5-5.5-8.5-2-9.5"
                stroke="white"
                stroke-opacity="0.45"
                stroke-width="2"
                stroke-linecap="round"
                fill="none"
              />
              <!-- Frost: it creeps over the bell while paused -->
              <g class={["frost", frozen && "on"]}>
                <path
                  d="M-14 5C-14-6-7.5-12.5 0-12.5S14-6 14 5Z"
                  fill="white"
                  fill-opacity="0.35"
                />
                <path
                  d="M0-9V2M-4.8-6.2 4.8-.8M-4.8-.8 4.8-6.2M-10 2-7-1M10 2 7-1"
                  pathLength="1"
                  stroke="white"
                  stroke-width="1.3"
                  stroke-linecap="round"
                />
              </g>
            </g>
          </g>
        {/each}
      </g>
    {/key}
  </g>

  {#key shatters}
    {#if shatters > 0}
      {#each BELLS as bell, i (i)}
        {#each SHARDS as [dx, dy, spin], k (k)}
          <path
            class="shard"
            d="M0-3 2.5 2-2.5 1.5Z"
            fill="var(--ice)"
            style:--from="translate({bell.x}px, {bell.y}px)"
            style:--to="translate({bell.x + dx * 1.6}px, {bell.y + dy * 1.6}px)
            rotate({spin}deg)"
          />
        {/each}
      {/each}
    {/if}
  {/key}
</svg>

<style>
  /* Hidden, the bells sink into the circle; shown, they pop up */
  .rig {
    transform-box: view-box;
    transform-origin: 100px 100px;
    transform: scale(0.8);
    opacity: 0;
    transition:
      transform 0.25s ease-in,
      opacity 0.2s ease-in;
  }
  .rig.shown {
    transform: none;
    opacity: 1;
    transition:
      transform 0.55s cubic-bezier(0.34, 1.7, 0.5, 1),
      opacity 0.2s ease-out;
  }

  .bell,
  .hammer {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  /* While focusing: a faint wobble, like a clock that's ticking */
  .ticking .bell {
    animation: wobble 2s ease-in-out infinite alternate;
  }
  /* Time's up: the bells shake and the hammer rattles between them */
  .ringing .bell {
    animation: shake 0.11s linear infinite alternate;
  }
  .ringing .hammer {
    animation: rattle 0.11s linear infinite alternate;
  }
  .snooze {
    transform-box: view-box;
    transform-origin: 100px 100px;
    animation: snooze 0.6s cubic-bezier(0.34, 1.6, 0.5, 1);
  }

  .frost {
    opacity: 0;
    transition: opacity 0.9s ease-out;
  }
  .frost path:last-child {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    transition: stroke-dashoffset 1.2s ease-out 0.3s;
  }
  .frost.on {
    opacity: 1;
  }
  .frost.on path:last-child {
    stroke-dashoffset: 0;
  }

  .ripple {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    transform-box: view-box;
    transform-origin: 100px 100px;
    animation: ripple 1.8s cubic-bezier(0.2, 0.6, 0.3, 1) infinite both;
  }

  .shard {
    animation: shatter 0.7s cubic-bezier(0.2, 0.7, 0.3, 1) forwards;
  }

  @keyframes wobble {
    from {
      rotate: -2deg;
    }
    to {
      rotate: 2deg;
    }
  }
  @keyframes shake {
    from {
      rotate: -9deg;
    }
    to {
      rotate: 9deg;
    }
  }
  @keyframes rattle {
    from {
      rotate: -24deg;
    }
    to {
      rotate: 24deg;
    }
  }
  @keyframes snooze {
    30% {
      translate: 0 -7px;
      color: var(--extra);
    }
    to {
      translate: 0 0;
    }
  }
  @keyframes ripple {
    from {
      transform: scale(1);
      opacity: 0.55;
    }
    to {
      transform: scale(1.32);
      opacity: 0;
    }
  }
  @keyframes shatter {
    from {
      transform: var(--from);
      opacity: 1;
    }
    to {
      transform: var(--to);
      opacity: 0;
    }
  }
</style>
