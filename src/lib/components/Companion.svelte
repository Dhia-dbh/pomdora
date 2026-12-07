<script lang="ts">
  import { fade } from "svelte/transition";
  import {
    FLAVOUR_REACTIONS,
    SAYINGS,
    approach,
    homeMood,
    pickPerch,
    stepBody,
    throwSpeed,
    withName,
    type Body,
  } from "$lib/companion";
  import chuteSheet from "$lib/companion/parachute.png";
  import { cursor } from "$lib/cursor.svelte";
  import { pick } from "$lib/format";
  import { calmMotion, settings } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import Sprite from "./Sprite.svelte";

  // Lives on the clock (this component sits inside the ring): its box
  // rests on the rim at about two o'clock. Out of the box, the tomato
  // moves in screen coordinates: `pos` is where its feet are.

  const SCALE = 2;
  const SIZE = 32 * SCALE;
  /** How close the cursor may come before the chase starts, in px. */
  const NEAR = 110;
  /** Close enough to bite. */
  const CATCH = 26;
  const CHASE_SPEED = 220; // px per second
  const WALK_SPEED = 150;
  const WIND_UP_MS = 400; // a surprised hop in place before it gives chase
  const GIVE_UP_MS = 5000;
  /** Between two strolls around the page, in ms. */
  const STROLL_EVERY = [20_000, 45_000];
  const PERCH_FOR = [6_000, 12_000];

  type Mode =
    | "home"
    | "walk"
    | "perched"
    | "chase"
    | "chomp"
    | "held" // carried by a finger or the mouse
    | "fly"; // thrown: falling, maybe under its parachute
  let mode = $state<Mode>("home");
  let pos = $state({ x: 0, y: 0 });
  let target: { x: number; y: number } | "home" = "home";
  let facingLeft = $state(true);
  let oneShot = $state<string | null>(null); // played once at home
  let speech = $state("");
  let body: Body = { x: 0, y: 0, vx: 0, vy: 0, chute: false };
  let chute = $state(false); // the parachute is open
  let sway = $state(0); // degrees, swinging under the parachute
  let usedChute = false;

  /** A press on the companion: a tap, or the start of carrying it. */
  let grab: {
    id: number;
    from: { x: number; y: number };
    offset: { x: number; y: number };
    samples: { x: number; y: number; t: number }[];
    dragging: boolean;
  } | null = null;
  /** Which button holds the press (it must stay on the page until let go). */
  let grabbedFrom = $state<"home" | "out" | null>(null);

  let home = $state<HTMLDivElement>();
  let pointer = { x: -1e4, y: -1e4, safe: false };
  let chaseStart = 0;
  let restUntil = 0; // no new chase before this
  let nearSince = 0; // calm motion: how long the cursor has been near
  let frame = 0;
  let last = 0;
  let timers = { speech: 0, stroll: 0, perch: 0 };

  const mood = $derived(
    homeMood(timer.phase, timer.extensionUsed, timer.extraLeft),
  );
  // It stays on the clock while you focus: anything else would distract
  const playful = $derived(
    settings.current.companion && timer.phase !== "focus",
  );
  const sprite = $derived({
    box: settings.current.companionBox,
    hat: settings.current.companionHat,
    still: calmMotion(),
  });

  /** Now and then, it uses your nickname. */
  function named(line: string): string {
    return Math.random() < 0.5
      ? withName(line, settings.current.nickname)
      : line;
  }

  function say(text: string): void {
    speech = text;
    clearTimeout(timers.speech);
    timers.speech = window.setTimeout(() => (speech = ""), 4000);
  }

  /** Where its feet are when it sits on the box lid, on screen. */
  function homeFeet(): { x: number; y: number } {
    const box = home!.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + 19 * SCALE };
  }

  /** The middle of the tomato, wherever it is (for the cursor checks). */
  function middle(): { x: number; y: number } {
    const feet = mode === "home" ? homeFeet() : pos;
    return { x: feet.x, y: feet.y - 7 * SCALE };
  }

  /** Out of the box: start moving from the lid. */
  function leave(next: Mode): void {
    if (mode === "home") pos = homeFeet();
    mode = next;
    clearTimeout(timers.stroll);
    run();
  }

  function goHome(after?: string): void {
    if (after) say(after);
    target = "home";
    mode = "walk";
    run();
  }

  function bite(): void {
    if (!cursor.bite()) return;
    say(FLAVOUR_REACTIONS[settings.current.cursor]);
    if (mode === "home") pos = homeFeet();
    mode = "chomp";
    setTimeout(() => goHome(), 750);
  }

  /** A stroll: off to the top of a card, the buttons, or the floor. */
  function stroll(): void {
    if (mode !== "home" || !playful || calmMotion() || !home) return;
    const perches = [...document.querySelectorAll("[data-perch]")].map((el) =>
      el.getBoundingClientRect(),
    );
    const spot = pickPerch(perches, homeFeet(), {
      width: innerWidth,
      height: innerHeight,
    });
    if (!spot) return planStroll();
    target = spot;
    leave("walk");
  }

  function planStroll(): void {
    clearTimeout(timers.stroll);
    const [min, max] = STROLL_EVERY;
    timers.stroll = window.setTimeout(
      stroll,
      min + Math.random() * (max - min),
    );
  }

  /** The cursor came near while it was resting. */
  function noticed(now: number): void {
    if (cursor.bitten) {
      if (mode === "home") oneShot = "lick";
      say(SAYINGS.lick);
      restUntil = now + 6000;
    } else if (calmMotion()) {
      // No chase in calm mode: a single chomp, after a moment
      nearSince ||= now;
      if (now - nearSince > 500) {
        nearSince = 0;
        restUntil = now + 4000;
        bite();
      }
    } else {
      chaseStart = now;
      clearTimeout(timers.perch);
      leave("chase");
    }
  }

  function onpointermove(event: PointerEvent): void {
    if (event.pointerType !== "mouse") return;
    const target = event.target as Element | null;
    pointer = {
      x: event.clientX,
      y: event.clientY,
      safe: !!target?.closest?.("[data-safe-zone]"),
    };
    const now = performance.now();
    const resting = mode === "home" || mode === "perched";
    if (!resting || !playful || now < restUntil || !home) return;
    const me = middle();
    if (Math.hypot(pointer.x - me.x, pointer.y - me.y) < NEAR) noticed(now);
    else nearSince = 0;
  }

  /** Moving around, frame by frame. */
  function run(): void {
    if (frame) return;
    last = performance.now();
    const tick = (now: number) => {
      if (!home) {
        // Switched off while out: back in the box, quietly
        mode = "home";
        frame = 0;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (mode === "chase") {
        const me = middle();
        if (pointer.safe) {
          oneShot = "cheer";
          goHome(SAYINGS.safe);
        } else if (Math.hypot(pointer.x - me.x, pointer.y - me.y) < CATCH) {
          bite();
        } else if (now - chaseStart > GIVE_UP_MS || !playful) {
          goHome(SAYINGS.tooFast);
        } else if (now - chaseStart > WIND_UP_MS) {
          const feet = { x: pointer.x, y: pointer.y + 7 * SCALE };
          const next = approach(pos, feet, CHASE_SPEED * dt);
          facingLeft = next.x <= pos.x;
          pos = next;
        }
      } else if (mode === "fly") {
        const world = {
          left: SIZE / 2,
          right: innerWidth - SIZE / 2,
          top: 30 * SCALE,
          floor: innerHeight - 4,
        };
        const { body: next, landed } = stepBody(body, dt, world);
        body = next;
        pos = { x: next.x, y: next.y };
        chute = next.chute;
        usedChute ||= next.chute;
        sway = chute ? Math.sin(now / 380) * 9 : 0;
        if (Math.abs(next.vx) > 30) facingLeft = next.vx < 0;
        if (landed) land();
      } else if (mode === "walk") {
        const to = target === "home" ? homeFeet() : target;
        const next = approach(pos, to, WALK_SPEED * dt);
        if (next.x !== pos.x) facingLeft = next.x < pos.x;
        pos = next;
        if (pos.x === to.x && pos.y === to.y) arrive();
      }
      frame =
        mode === "walk" || mode === "chase" || mode === "fly"
          ? requestAnimationFrame(tick)
          : 0;
    };
    frame = requestAnimationFrame(tick);
  }

  /** Back on the ground after a throw: a word, a little rest, then home. */
  function land(): void {
    sway = 0;
    if (usedChute || Math.random() < 0.4) say(pick(SAYINGS.landed));
    usedChute = false;
    mode = "perched";
    timers.perch = window.setTimeout(
      () => mode === "perched" && goHome(),
      3000 + Math.random() * 2000,
    );
  }

  // ===== Carrying and throwing it (finger or mouse) =====
  function grabStart(event: PointerEvent, from: "home" | "out"): void {
    if (event.button > 0) return; // only a plain press
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    const feet = from === "home" ? homeFeet() : pos;
    const at = { x: event.clientX, y: event.clientY };
    grab = {
      id: event.pointerId,
      from: at,
      offset: { x: feet.x - at.x, y: feet.y - at.y },
      samples: [{ ...at, t: performance.now() }],
      dragging: false,
    };
    grabbedFrom = from;
  }

  function grabMove(event: PointerEvent): void {
    if (!grab || event.pointerId !== grab.id) return;
    const at = { x: event.clientX, y: event.clientY };
    grab.samples = [...grab.samples.slice(-7), { ...at, t: performance.now() }];
    if (
      !grab.dragging &&
      Math.hypot(at.x - grab.from.x, at.y - grab.from.y) > 6
    ) {
      // It's a drag, not a tap: pick it up
      grab.dragging = true;
      if (mode === "home") pos = homeFeet();
      clearTimeout(timers.stroll);
      clearTimeout(timers.perch);
      mode = "held";
      chute = false;
      sway = 0;
    }
    if (grab.dragging) {
      const next = { x: at.x + grab.offset.x, y: at.y + grab.offset.y };
      if (next.x !== pos.x) facingLeft = next.x < pos.x;
      pos = next;
    }
  }

  function grabEnd(event: PointerEvent): void {
    if (!grab || event.pointerId !== grab.id) return;
    const done = grab;
    grab = null;
    grabbedFrom = null;
    if (!done.dragging) return tap();
    if (calmMotion()) return goHome(); // no flying in calm mode
    // Let go: thrown with the speed of the last moves (or simply dropped)
    const { vx, vy } =
      event.type === "pointercancel"
        ? { vx: 0, vy: 0 }
        : throwSpeed(done.samples);
    body = { x: pos.x, y: pos.y, vx, vy, chute: false };
    usedChute = false;
    mode = "fly";
    run();
  }

  function arrive(): void {
    if (target === "home") {
      mode = "home";
      restUntil = performance.now() + 3000;
      planStroll();
      return;
    }
    mode = "perched";
    const [min, max] = PERCH_FOR;
    timers.perch = window.setTimeout(
      () => mode === "perched" && goHome(),
      min + Math.random() * (max - min),
    );
  }

  // Strolls happen only when it may play, and never in calm mode
  $effect(() => {
    if (playful && !sprite.still && mode === "home") planStroll();
    else clearTimeout(timers.stroll);
    if (!playful && mode === "perched") goHome(); // back to the clock for focus
  });
  $effect(() => () => Object.values(timers).forEach(clearTimeout));

  // The admin panel (dev server only) can send it on a stroll right away
  $effect(() => {
    if (!import.meta.env.DEV) return;
    const go = () => stroll();
    window.addEventListener("pomdora:stroll", go);
    return () => window.removeEventListener("pomdora:stroll", go);
  });

  // It pops out when a session starts, and cheers when one ends
  let lastPhase = timer.phase;
  $effect(() => {
    const phase = timer.phase;
    if (
      phase === "focus" &&
      (lastPhase === "idle" || lastPhase === "break-done")
    )
      oneShot = "peek";
    if (phase === "focus-done" && lastPhase === "focus")
      say(named(pick(SAYINGS.done)));
    lastPhase = phase;
  });

  // Coming back to the tab while the timer runs: caught you!
  let hiddenAt = 0;
  function onvisibilitychange(): void {
    if (document.hidden) {
      hiddenAt = Date.now();
    } else if (
      settings.current.companion &&
      timer.isRunning &&
      hiddenAt &&
      Date.now() - hiddenAt > 10_000 &&
      !cursor.bitten
    ) {
      bite();
      say(SAYINGS.caught);
    }
  }

  /** On touch screens there's no cursor: a tap gets a hello. */
  function tap(): void {
    if (mode === "home") oneShot = "cheer";
    say(named(pick(SAYINGS.hello)));
  }
</script>

<svelte:window {onpointermove} />
<svelte:document {onvisibilitychange} />

{#if settings.current.companion}
  <!-- Home: the box on the clock's rim (the ring is its positioning box) -->
  <div
    bind:this={home}
    class="absolute z-10 -translate-x-1/2 -translate-y-[94%]"
    style:left="93.7%"
    style:top="34%"
    style:width="{SIZE}px"
    style:height="{SIZE}px"
  >
    {#if mode === "home"}
      <Sprite
        tag={oneShot ?? mood}
        scale={SCALE}
        once={!!oneShot}
        onend={() => (oneShot = null)}
        {...sprite}
      />
    {:else}
      <Sprite tag="box" scale={SCALE} {...sprite} />
    {/if}
    {#if mode === "home" || grabbedFrom === "home"}
      <button
        type="button"
        class="absolute inset-0 cursor-grab touch-none rounded-[12px] focus-ring select-none"
        aria-label="Your companion, a tomato. Say hello, or drag to carry it"
        onpointerdown={(e) => grabStart(e, "home")}
        onpointermove={grabMove}
        onpointerup={grabEnd}
        onpointercancel={grabEnd}
        onclick={(e) => e.detail === 0 && tap()}
      ></button>
    {/if}
    {#if speech && mode === "home"}
      <p
        class="absolute bottom-[calc(100%+0.3rem)] left-1/2 w-max max-w-[14rem] -translate-x-1/2 rounded-[14px] bg-surface px-3 py-1.5 text-[0.88rem] font-semibold shadow-lg"
        role="status"
        transition:fade={{ duration: 150 }}
      >
        {speech}
      </p>
    {/if}
  </div>

  {#if mode !== "home"}
    <!-- Out of the box: strolling, perched, chasing, biting, carried or flying -->
    <div
      class="fixed z-40"
      style:left="{pos.x - SIZE / 2}px"
      style:top="{pos.y - 30 * SCALE}px"
      style:width="{SIZE}px"
      style:height="{SIZE}px"
      style:rotate="{sway}deg"
      style:transform-origin="50% {-12 * SCALE}px"
    >
      {#if mode === "fly" && chute}
        <!-- The parachute: its strings end at the raised hands -->
        <div
          class="parachute absolute left-0"
          style:top="{-6 * SCALE}px"
          style:width="{SIZE}px"
          style:height="{24 * SCALE}px"
          style:background-image="url({chuteSheet})"
          style:background-size="{2 * SIZE}px {24 * SCALE}px"
          style:--frame="{-SIZE}px"
          aria-hidden="true"
        ></div>
      {/if}
      <Sprite
        tag={mode === "chomp"
          ? "chomp"
          : mode === "perched"
            ? "stand"
            : mode === "held"
              ? "held"
              : mode === "fly"
                ? chute
                  ? "float"
                  : "fall"
                : "hop"}
        scale={SCALE}
        flip={!facingLeft}
        once={mode === "chomp"}
        {...sprite}
      />
      {#if mode !== "chomp" || grabbedFrom === "out"}
        <button
          type="button"
          class="absolute inset-0 cursor-grab touch-none rounded-[12px] focus-ring select-none"
          aria-label="Your companion, a tomato. Say hello, or drag to carry it"
          onpointerdown={(e) => grabStart(e, "out")}
          onpointermove={grabMove}
          onpointerup={grabEnd}
          onpointercancel={grabEnd}
          onclick={(e) => e.detail === 0 && tap()}
        ></button>
      {/if}
      {#if speech}
        <p
          class="absolute bottom-[calc(100%+0.3rem)] left-1/2 w-max max-w-[14rem] -translate-x-1/2 rounded-[14px] bg-surface px-3 py-1.5 text-[0.88rem] font-semibold shadow-lg"
          role="status"
          transition:fade={{ duration: 150 }}
        >
          {speech}
        </p>
      {/if}
    </div>
  {/if}
{/if}

<style>
  .parachute {
    image-rendering: pixelated;
    animation: canopy 1s steps(1) infinite;
  }
  /* Two frames: the canopy sways a little */
  @keyframes canopy {
    0% {
      background-position: 0 0;
    }
    50% {
      background-position: var(--frame) 0;
    }
  }
</style>
