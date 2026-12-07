<script lang="ts">
  import { fade } from "svelte/transition";
  import {
    FLAVOUR_REACTIONS,
    SAYINGS,
    approach,
    homeMood,
    pickPerch,
    withName,
  } from "$lib/companion";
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

  type Mode = "home" | "walk" | "perched" | "chase" | "chomp";
  let mode = $state<Mode>("home");
  let pos = $state({ x: 0, y: 0 });
  let target: { x: number; y: number } | "home" = "home";
  let facingLeft = $state(true);
  let oneShot = $state<string | null>(null); // played once at home
  let speech = $state("");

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
      } else if (mode === "walk") {
        const to = target === "home" ? homeFeet() : target;
        const next = approach(pos, to, WALK_SPEED * dt);
        if (next.x !== pos.x) facingLeft = next.x < pos.x;
        pos = next;
        if (pos.x === to.x && pos.y === to.y) arrive();
      }
      frame =
        mode === "walk" || mode === "chase" ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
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
    {#if mode === "home"}
      <button
        type="button"
        class="absolute inset-0 cursor-pointer rounded-[12px] focus-ring"
        aria-label="Your companion, a tomato. Say hello"
        onclick={tap}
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
    <!-- Out of the box: strolling, perched somewhere, chasing or biting -->
    <div
      class="fixed z-40"
      style:left="{pos.x - SIZE / 2}px"
      style:top="{pos.y - 30 * SCALE}px"
      style:width="{SIZE}px"
      style:height="{SIZE}px"
    >
      <Sprite
        tag={mode === "chomp" ? "chomp" : mode === "perched" ? "stand" : "hop"}
        scale={SCALE}
        flip={!facingLeft}
        once={mode === "chomp"}
        {...sprite}
      />
      {#if mode === "perched"}
        <button
          type="button"
          class="absolute inset-0 cursor-pointer rounded-[12px] focus-ring"
          aria-label="Your companion, a tomato. Say hello"
          onclick={tap}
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
