<script lang="ts">
  import { fade } from "svelte/transition";
  import {
    FLAVOUR_REACTIONS,
    SAYINGS,
    approach,
    homeMood,
    withName,
  } from "$lib/companion";
  import { cursor } from "$lib/cursor.svelte";
  import { pick } from "$lib/format";
  import { calmMotion, settings } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import Sprite from "./Sprite.svelte";

  /** How close the cursor may come before the chase starts, in px. */
  const NEAR = 110;
  /** Close enough to bite. */
  const CATCH = 26;
  const SPEED = 220; // px per second, chasing
  const WIND_UP_MS = 400; // a surprised hop in place before it gives chase
  const HOME_SPEED = 340; // px per second, going home
  const GIVE_UP_MS = 5000;

  type Mode = "home" | "chase" | "chomp" | "return";
  let mode = $state<Mode>("home");
  let pos = $state({ x: 0, y: 0 }); // the tomato, relative to its box
  let facingLeft = $state(true);
  let oneShot = $state<string | null>(null); // an animation played once at home
  let speech = $state("");

  let home = $state<HTMLDivElement>(); // the box in the corner
  let pointer = { x: -1e4, y: -1e4, safe: false };
  let chaseStart = 0;
  let restUntil = 0; // no new chase before this
  let nearSince = 0; // calm motion: how long the cursor has been near
  let frame = 0;
  let last = 0;
  let speechTimer = 0;

  const mood = $derived(
    homeMood(timer.phase, timer.extensionUsed, timer.extraLeft),
  );
  // No chasing while you focus: it would only distract
  const playful = $derived(
    settings.current.companion && timer.phase !== "focus",
  );

  /** Now and then, it uses your nickname. */
  function named(line: string): string {
    return Math.random() < 0.5
      ? withName(line, settings.current.nickname)
      : line;
  }

  function say(text: string): void {
    speech = text;
    clearTimeout(speechTimer);
    speechTimer = window.setTimeout(() => (speech = ""), 4000);
  }

  function center(): { x: number; y: number } {
    const box = home!.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }

  function bite(): void {
    if (!cursor.bite()) return;
    say(FLAVOUR_REACTIONS[settings.current.cursor]);
    mode = "chomp";
    setTimeout(() => (mode = pos.x || pos.y ? "return" : "home"), 750);
  }

  function goHome(after: string): void {
    say(after);
    mode = "return";
    run();
  }

  /** The cursor came near while it was resting at home. */
  function noticed(now: number): void {
    if (cursor.bitten) {
      oneShot = "lick";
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
      mode = "chase";
      chaseStart = now;
      run();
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
    if (mode !== "home" || !playful || now < restUntil || !home) return;
    const c = center();
    if (Math.hypot(pointer.x - c.x, pointer.y - c.y) < NEAR) noticed(now);
    else nearSince = 0;
  }

  /** The chase, frame by frame. */
  function run(): void {
    if (frame) return;
    last = performance.now();
    const tick = (now: number) => {
      if (!home) {
        // Switched off mid-chase: back in the box, quietly
        mode = "home";
        pos = { x: 0, y: 0 };
        frame = 0;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const c = center();
      const me = { x: c.x + pos.x, y: c.y + pos.y };
      if (mode === "chase") {
        if (pointer.safe) {
          goHome(SAYINGS.safe);
          oneShot = "cheer";
        } else if (Math.hypot(pointer.x - me.x, pointer.y - me.y) < CATCH) {
          bite();
        } else if (now - chaseStart > GIVE_UP_MS || !playful) {
          goHome(SAYINGS.tooFast);
        } else if (now - chaseStart > WIND_UP_MS) {
          const next = approach(me, pointer, SPEED * dt);
          facingLeft = next.x <= me.x;
          pos = { x: next.x - c.x, y: next.y - c.y };
        }
      } else if (mode === "return") {
        pos = approach(pos, { x: 0, y: 0 }, HOME_SPEED * dt);
        facingLeft = pos.x > 0;
        if (pos.x === 0 && pos.y === 0) {
          mode = "home";
          restUntil = now + 3000;
        }
      }
      frame = mode === "home" ? 0 : requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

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
      pos = { x: 0, y: 0 };
      bite();
      say(SAYINGS.caught);
    }
  }

  /** On touch screens there's no cursor: a tap gets a hello. */
  function tap(): void {
    oneShot = "cheer";
    say(named(pick(SAYINGS.hello)));
  }
</script>

<svelte:window {onpointermove} />
<svelte:document {onvisibilitychange} />

{#if settings.current.companion}
  <div
    bind:this={home}
    class="fixed right-5 bottom-5 z-30 size-24 max-[719px]:in-data-[layout=dock]:bottom-22 max-[719px]:in-data-[layout=rail]:bottom-22"
  >
    {#if mode === "home"}
      <Sprite
        box={settings.current.companionBox}
        hat={settings.current.companionHat}
        tag={oneShot ?? mood}
        once={!!oneShot}
        still={calmMotion()}
        onend={() => (oneShot = null)}
      />
    {:else}
      <Sprite
        box={settings.current.companionBox}
        hat={settings.current.companionHat}
        tag="box"
      />
    {/if}
    <button
      type="button"
      class="absolute inset-0 cursor-pointer rounded-[16px] focus-ring"
      aria-label="Your companion, a tomato. Say hello"
      onclick={tap}
    ></button>

    {#if speech}
      <p
        class="absolute right-0 bottom-[calc(100%+0.4rem)] w-max max-w-[15rem] rounded-[14px] bg-surface px-3.5 py-2 text-[0.9rem] font-semibold shadow-lg"
        role="status"
        transition:fade={{ duration: 150 }}
      >
        {speech}
      </p>
    {/if}
  </div>

  {#if mode !== "home"}
    <!-- Out of the box: hopping after the cursor, or biting it -->
    <div
      class="pointer-events-none fixed right-5 bottom-5 z-40 size-24 max-[719px]:in-data-[layout=dock]:bottom-22 max-[719px]:in-data-[layout=rail]:bottom-22"
      style:translate="{pos.x}px {pos.y}px"
      aria-hidden="true"
    >
      <Sprite
        box={settings.current.companionBox}
        hat={settings.current.companionHat}
        tag={mode === "chomp" ? "chomp" : "hop"}
        flip={!facingLeft}
        once={mode === "chomp"}
        still={calmMotion()}
      />
    </div>
  {/if}
{/if}
