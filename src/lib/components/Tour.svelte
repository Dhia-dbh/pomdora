<script lang="ts">
  // ==========================================================
  // The first-visit tour: the screen darkens, a soft spotlight shows
  // the part that matters, and the companion says what it does. Some
  // steps wait for a click on the lit button; nothing else can be
  // clicked meanwhile.
  // ==========================================================
  import { cubicOut } from "svelte/easing";
  import { Tween } from "svelte/motion";
  import { fade, fly } from "svelte/transition";
  import { calmMotion, settings } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import { tour } from "$lib/tour.svelte";
  import Button from "./Button.svelte";
  import Sprite from "./Sprite.svelte";

  interface Step {
    /** What to light up: a selector (every visible match counts). */
    target: string;
    say: string;
    /** Added when the lit button is on screen to be clicked. */
    tap?: string;
    /** The clock: a round spotlight. */
    round?: boolean;
    /** A button to move on with. Without one, the lit button is clicked. */
    next?: string;
    /** Moves on by itself once this is true (after the lit click). */
    until?: () => boolean;
    /** Runs when the step is left with its button. */
    after?: () => void;
    /** Its place in the steps that count ("1/3"); others show none. */
    count?: number;
    /** The lit part can be played with while this holds, though a
     * button moves on. */
    open?: () => boolean;
  }

  const STEPS: Step[] = [
    {
      target: "#clock",
      round: true,
      say: "Adaptive timer is HERE!",
      next: "Show me",
    },
    {
      target: '[data-tour="adaptive"]',
      say: "This is Adaptive: no set length.",
      tap: "Tap it.",
      count: 1,
    },
    {
      target: '[data-tour="start"]',
      say: "Press Start, and focus for as long as it feels good.",
      until: () => timer.phase === "focus",
      count: 2,
    },
    {
      target: "#clock",
      round: true,
      say: "See? It counts up. No countdown, no rush.",
      next: "Next",
    },
    {
      target: '[data-tour="take-break"]',
      say: "Feeling tired? Take a break whenever you like.",
      until: () => timer.phase === "focus-done",
      count: 3,
    },
    {
      target: '[data-tour="break"], [data-tour="start"]',
      say: "Longer focus earns a longer break. Fine-tune it with − and +.",
      next: "Next",
      // Try − and +, even start the break (then hands off: no skipping it)
      open: () => timer.phase === "focus-done",
      // That was practice: back to the start (under a minute, so
      // nothing is saved)
      after: () => {
        if (timer.phase === "idle") return;
        timer.reset();
        timer.message = "All set. Press Start when you're ready.";
      },
    },
    {
      target: '[data-tour="fixed"]',
      say: "Prefer fixed timers? Classic and Deep are always one tap away.",
      next: "Got it",
    },
  ];

  /** How many steps count toward "1/3". */
  const COUNTED = STEPS.filter((s) => s.count).length;

  const PAD = 10; // around the target
  const GAP = 14; // between the spotlight and the companion's card
  const EDGE = 16; // from the screen's edges

  const step = $derived(STEPS[tour.step]);
  const motion = () => (calmMotion() ? 0 : 420);

  type Box = { x: number; y: number; w: number; h: number; r: number };
  const hole = new Tween<Box>(
    { x: 0, y: 0, w: 0, h: 0, r: 0 },
    { duration: 0, easing: cubicOut },
  );
  const card = new Tween({ x: 0, y: 0 }, { duration: 0, easing: cubicOut });
  /** A step that's done being played with: its spotlight goes dark too. */
  const shut = $derived(!!step?.open && !step.open());
  const lit = new Tween(1, { duration: 0, easing: cubicOut });
  $effect(() => {
    void lit.set(shut ? 0 : 1, { duration: motion() });
  });
  let found = $state(false); // the target is on screen
  let moving = $state(false);
  let placed = false; // the first spot is taken at once, not tweened
  let vw = $state(innerWidth);
  let vh = $state(innerHeight);
  let cw = $state(0); // the card's size
  let ch = $state(0);
  let shake = $state(0); // a click outside the spotlight: a little nudge

  /** The visible targets of a step, as one box (null: none on screen). */
  function measure(selector: string): DOMRect | null {
    let box: DOMRect | null = null;
    for (const el of document.querySelectorAll(selector)) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (!box) {
        box = r;
        continue;
      }
      const x = Math.min(box.left, r.left);
      const y = Math.min(box.top, r.top);
      box = new DOMRect(
        x,
        y,
        Math.max(box.right, r.right) - x,
        Math.max(box.bottom, r.bottom) - y,
      );
    }
    return box;
  }

  /** Where the card goes: under the spotlight, else above, else aside. */
  function cardSpot(h: Box): { x: number; y: number } {
    if (!found) return { x: (vw - cw) / 2, y: (vh - ch) / 2 };
    const clampX = (x: number) => Math.min(Math.max(EDGE, x), vw - cw - EDGE);
    const clampY = (y: number) => Math.min(Math.max(EDGE, y), vh - ch - EDGE);
    const middle = h.x + h.w / 2 - cw / 2;
    if (h.y + h.h + GAP + ch <= vh - EDGE) {
      return { x: clampX(middle), y: h.y + h.h + GAP };
    }
    if (h.y - GAP - ch >= EDGE) return { x: clampX(middle), y: h.y - GAP - ch };
    const beside =
      h.x + h.w + GAP + cw <= vw - EDGE ? h.x + h.w + GAP : h.x - GAP - cw;
    return { x: clampX(beside), y: clampY(h.y + h.h / 2 - ch / 2) };
  }

  let moveTimer = 0;
  function go(to: Box): void {
    const duration = placed ? motion() : 0;
    void hole.set(to, { duration });
    void card.set(cardSpot(to), { duration });
    placed = true;
    if (duration) {
      moving = true;
      clearTimeout(moveTimer);
      moveTimer = window.setTimeout(() => (moving = false), duration);
    }
  }

  // Follow the target, frame by frame: it may move, appear or grow
  $effect(() => {
    if (!step) return;
    const { target, round } = step;
    const first = document.querySelector(target);
    first?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    let last = "";
    let frame = 0;
    const loop = () => {
      const r = measure(target);
      found = !!r;
      const to: Box = r
        ? {
            x: r.left - PAD,
            y: r.top - PAD,
            w: r.width + PAD * 2,
            h: r.height + PAD * 2,
            r: round
              ? (r.width + PAD * 2) / 2
              : Math.min(26, r.height / 2 + PAD),
          }
        : { x: vw / 2, y: vh / 2, w: 0, h: 0, r: 0 };
      const key = [to.x, to.y, to.w, to.h, cw, ch, vw, vh]
        .map(Math.round)
        .join();
      if (key !== last) {
        last = key;
        go(to);
      }
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  });

  // A step done by the lit click moves on by itself
  $effect(() => {
    if (step?.until?.()) tour.next();
  });

  // The Adaptive chip: its click is the step
  function onclick(event: MouseEvent): void {
    if (tour.step !== 1) return;
    const chip = (event.target as Element).closest('[data-tour="adaptive"]');
    if (chip) tour.next();
  }

  function proceed(): void {
    step?.after?.();
    if (tour.step >= STEPS.length - 1) tour.end();
    else tour.next();
  }

  /** The lit button is to be clicked to move on. */
  const clickable = $derived(!!step && !step.next && found);
  /** The way through the dark: only the spotlight, when it's to be used. */
  const reachable = $derived(clickable || (!!step?.open?.() && found));
  const blocker = $derived.by(() => {
    const outside = `M0 0H${vw}V${vh}H0Z`;
    if (!reachable) return `path("${outside}")`;
    const { x, y, w, h } = hole.current;
    return `path(evenodd, "${outside} M${x} ${y}h${w}v${h}h${-w}Z")`;
  });

  function nudge(): void {
    shake++;
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Escape" && tour.active && !timer.asking) tour.end();
  }

  // The companion faces the spotlight
  const facingRight = $derived(
    hole.current.x + hole.current.w / 2 > card.current.x + 32,
  );
  // The overboard question opens over the tour: step aside meanwhile
  const hidden = $derived(timer.asking);
</script>

<svelte:window
  bind:innerWidth={vw}
  bind:innerHeight={vh}
  {onkeydown}
  onclickcapture={onclick}
/>

{#if step && !hidden}
  <div
    class="tour"
    role="dialog"
    aria-modal="true"
    aria-label="A quick tour of the Adaptive timer"
    transition:fade={{ duration: calmMotion() ? 0 : 250 }}
  >
    <!-- The dark, with a soft-edged hole where the eyes should go -->
    <svg
      class="pointer-events-none fixed inset-0 z-[80] size-full"
      aria-hidden="true"
    >
      <defs>
        <filter id="tour-feather" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
        <mask id="tour-hole" maskUnits="userSpaceOnUse">
          <rect width={vw} height={vh} fill="white" />
          <rect
            x={hole.current.x}
            y={hole.current.y}
            width={Math.max(0, hole.current.w)}
            height={Math.max(0, hole.current.h)}
            rx={hole.current.r}
            fill="black"
            fill-opacity={lit.current}
            filter="url(#tour-feather)"
          />
        </mask>
      </defs>
      <rect
        width={vw}
        height={vh}
        fill="rgb(6 5 16 / 0.7)"
        mask="url(#tour-hole)"
      />
    </svg>

    <!-- Clicks only reach the spotlight (and only when it's to be clicked) -->
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div
      class="fixed inset-0 z-[81]"
      style:clip-path={blocker}
      onclick={nudge}
    ></div>

    <!-- A glow round the button to press -->
    {#if clickable}
      <div
        class="tour-glow pointer-events-none fixed z-[81]"
        style:left="{hole.current.x + 4}px"
        style:top="{hole.current.y + 4}px"
        style:width="{hole.current.w - 8}px"
        style:height="{hole.current.h - 8}px"
        style:border-radius="{hole.current.r}px"
      ></div>
    {/if}

    <!-- The companion, and what it says -->
    <div
      class="fixed z-[82] flex w-[min(22rem,calc(100vw-2rem))] items-end gap-1"
      style:left="{card.current.x}px"
      style:top="{card.current.y}px"
      bind:clientWidth={cw}
      bind:clientHeight={ch}
    >
      <div class="shrink-0" class:tour-hop={moving && !calmMotion()}>
        <Sprite
          tag={moving ? "hop" : "stand"}
          scale={2}
          flip={facingRight}
          still={calmMotion()}
          box={settings.current.companionBox}
          hat={settings.current.companionHat}
        />
      </div>
      {#key shake}
        <div
          class={[
            "tour-bubble relative min-w-0 flex-1 rounded-[16px] bg-surface px-4 py-3 text-fg shadow-xl",
            shake && !calmMotion() && "tour-shake",
          ]}
        >
          {#key tour.step}
            <p
              class="text-[0.95rem] leading-snug font-semibold"
              aria-live="polite"
              in:fly={{ y: calmMotion() ? 0 : 6, duration: 220 }}
            >
              {step.say}
              {#if clickable && step.tap}{step.tap}{/if}
            </p>
          {/key}
          <div class="mt-2.5 flex items-center justify-between gap-3">
            <span class="flex items-center gap-2">
              <!-- No skipping the hello: it's one tap to start -->
              {#if tour.step > 0}
                <button
                  type="button"
                  class="cursor-pointer rounded-md text-[0.82rem] font-bold text-muted underline-offset-4 focus-ring hover:text-fg hover:underline"
                  onclick={() => tour.end()}
                >
                  Skip
                </button>
              {/if}
              {#if step.count}
                <span class="text-[0.78rem] text-muted tabular-nums">
                  {step.count}/{COUNTED}
                </span>
              {/if}
            </span>
            {#if step.next || !found}
              <Button size="sm" onclick={proceed}>{step.next ?? "Next"}</Button>
            {:else}
              <span class="text-[0.8rem] font-semibold text-muted">
                Tap the glowing button
              </span>
            {/if}
          </div>
        </div>
      {/key}
    </div>
  </div>
{/if}

<style>
  /* A ring that breathes round the button to press */
  .tour-glow {
    box-shadow:
      0 0 0 2px var(--focus),
      0 0 18px 2px var(--focus);
    animation: tour-breathe 1.6s ease-in-out infinite;
  }
  @keyframes tour-breathe {
    50% {
      box-shadow:
        0 0 0 3px var(--focus),
        0 0 30px 6px var(--focus);
      opacity: 0.75;
    }
  }

  /* The speech bubble's tail, pointing at the companion */
  .tour-bubble::before {
    content: "";
    position: absolute;
    left: -6px;
    bottom: 18px;
    width: 12px;
    height: 12px;
    background: var(--surface);
    transform: rotate(45deg);
    border-radius: 2px;
  }

  /* On its way to the next spot, it hops */
  .tour-hop {
    animation: tour-hop 0.42s ease-out;
  }
  @keyframes tour-hop {
    40% {
      transform: translateY(-14px);
    }
  }

  /* A click in the dark: the bubble shakes its head */
  .tour-shake {
    animation: tour-shake 0.35s ease-in-out;
  }
  @keyframes tour-shake {
    25% {
      transform: translateX(-5px);
    }
    75% {
      transform: translateX(5px);
    }
  }

  :global([data-motion="calm"]) .tour-glow {
    animation: none;
  }
</style>
