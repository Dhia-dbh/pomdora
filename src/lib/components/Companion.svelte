<script lang="ts">
  import { fade } from "svelte/transition";
  import {
    FLAVOUR_REACTIONS,
    PHYSICS,
    crumbBurst,
    flightPath,
    SAYINGS,
    approach,
    biteToast,
    homeMood,
    isThrow,
    jetToward,
    jumpArc,
    jumpAt,
    pickPerch,
    pickRoute,
    stepBody,
    surfaceBelow,
    surfaceOf,
    surfaceY,
    throwSpeed,
    withName,
    type Body,
    type Leg,
    type Surface,
  } from "$lib/companion";
  import chuteSheet from "$lib/companion/parachute.png";
  import { FLAVOURS, HOTSPOT, PIECE_MIDDLE, pieceSvg } from "$lib/cursor";
  import { cursor } from "$lib/cursor.svelte";
  import { pick } from "$lib/format";
  import { toasts } from "$lib/notify.svelte";
  import { crunch } from "$lib/sound";
  import { calmMotion, settings } from "$lib/settings.svelte";
  import { timer } from "$lib/timer.svelte";
  import Sprite from "./Sprite.svelte";

  // Lives on the clock (this component sits inside the ring): its box
  // rests on the rim at about two o'clock. Out of the box, the tomato
  // moves in screen coordinates: `pos` is where its feet are.
  //
  // It stands on surfaces: any element marked data-perch (its top edge),
  // data-perch="round" (the top of a circle: the clock), its box, and the
  // bottom of the screen. It walks along them and jumps between them.

  const SCALE = 2;
  const SIZE = 32 * SCALE;
  /** How close the cursor may come before the chase starts, in px. */
  const NEAR = 110;
  /** Close enough to bite. */
  const CATCH = 26;
  const CHASE_SPEED = 220; // px per second
  const WALK_SPEED = 130;
  const WIND_UP_MS = 400; // a surprised hop in place before it gives chase
  const GIVE_UP_MS = 5000;
  const CROUCH_MS = 140; // it crouches a moment before each jump
  /** Between two strolls around the page, in ms. */
  const STROLL_EVERY = [20_000, 45_000];
  const PERCH_FOR = [6_000, 12_000];
  const DIZZY_MS = 2400; // seeing stars, before the jetpack comes out
  const JET_SPEED = 420; // px per second, once at full thrust

  type Mode =
    | "home"
    | "walk" // along the surface it stands on
    | "jump" // from one surface to another
    | "perched"
    | "chase"
    | "chomp"
    | "held" // carried by a finger or the mouse
    | "fly" // thrown: falling, maybe under its parachute
    | "dizzy" // blown off balance, sitting on the floor seeing stars
    | "jet"; // flying home on its jetpack
  /** A surface, and the element it comes from (to follow it if it moves). */
  type Spot = Surface & { el?: Element; floor?: boolean };

  let mode = $state<Mode>("home");
  let pos = $state({ x: 0, y: 0 });
  let facingLeft = $state(true);
  let oneShot = $state<string | null>(null); // played once at home
  let speech = $state("");
  let body: Body = { x: 0, y: 0, vx: 0, vy: 0, chute: false };
  let chute = $state(false); // the parachute is open
  let sway = $state(0); // degrees, swinging under the parachute
  let usedChute = false;
  /** Blown off balance (the page moved mid-jump): a tumble, no parachute. */
  let tumbling = $state(false);
  let spin = $state(0); // degrees, while tumbling
  let stars = $state(0); // where the dizzy stars are on their circle
  let jetSince = 0;

  /** What it stands on, out of the box (null: in the air). */
  let on: Spot | null = null;
  /** The trip ahead: walks and jumps, then home or a rest. */
  let legs: Leg[] = [];
  let then: "home" | "rest" = "home";
  let walkTo = 0;
  let leap: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    onto: Surface;
    arc: { vx: number; vy: number; time: number };
    start: number;
  } | null = null;
  let air = $state<"crouch" | "up" | "down">("up"); // how a jump looks
  /** Everything it can land on, while carried or flying. */
  let ground: Spot[] = [];
  /** Where it would land if let go now. */
  let shadow = $state<{ x: number; y: number; far: number } | null>(null);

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
  /** The mouse cursor; `here`: on the page (not off on the tab bar). */
  let pointer = { x: -1e4, y: -1e4, safe: false, here: false };
  let chaseStart = 0;
  let restUntil = 0; // no new chase before this
  let nearSince = 0; // calm motion: how long the cursor has been near
  let frame = 0;
  let last = 0;
  let timers = { speech: 0, stroll: 0, perch: 0, caught: 0 };
  const later = new Set<number>(); // the steps of a bite

  // The bite, on screen
  const SHUT_MS = 150; // the jaws close on the cursor (35 % of their 0.42 s)
  const TEAR_MS = 420; // then the piece is torn off, and flies
  const CHEWS = 3;
  const CHEW_MS = 670; // one chomp animation
  const CRUMB_MS = 650;
  type Path = { x: number; y: number }[];
  let made = 0; // ids for the pieces on screen
  let chewing = $state(false);
  let morsel = $state<{
    id: number;
    at: { x: number; y: number };
    path: Path;
    ms: number;
    src: string;
  } | null>(null);
  let snap = $state<{ id: number; x: number; y: number } | null>(null);
  /** The jaws closing on the cursor, around the bitten corner. */
  let jaws = $state<{ id: number; x: number; y: number } | null>(null);

  /** One jaw in pixels (gum, teeth, outline); the other is it upside down. */
  const JAW = [
    "..DDDDDDDDDDDDDDDD..",
    ".DGGGGGGGGGGGGGGGGD.",
    ".DGGGGGGGGGGGGGGGGD.",
    ".DWWWDWWWDWWWDWWWDD.",
    "..DWD.DWD.DWD.DWD...",
    "...D...D...D...D....",
  ];
  const JAW_COLOURS: Record<string, string> = {
    D: "#2b1a14",
    G: "#e8463c",
    W: "#ffffff",
  };
  const jawPixels = JAW.flatMap((row, y) =>
    [...row].flatMap((c, x) =>
      JAW_COLOURS[c] ? [{ x, y, fill: JAW_COLOURS[c] }] : [],
    ),
  );
  let crumbs = $state<
    { id: number; at: { x: number; y: number }; path: Path; colour: string }[]
  >([]);

  /** A 7 × 7 pixel star, for when it's dizzy. */
  const STAR = [
    "...#...",
    "..###..",
    "#######",
    ".#####.",
    "..###..",
    ".##.##.",
    "##...##",
  ]
    .flatMap((row, y) =>
      [...row].map((c, x) => (c === "#" ? `M${x} ${y}h1v1h-1z` : "")),
    )
    .join("");

  /** Plays a flight along `path` (offsets from where the element starts). */
  function fly(
    node: HTMLElement,
    o: {
      path: Path;
      ms: number;
      hold?: number;
      spin?: number;
      grow?: number;
      fade?: boolean;
      done?: () => void;
    },
  ) {
    const hold = (o.hold ?? 0) / o.ms; // a share of the time spent in place
    const last = o.path.length - 1;
    const frames: Keyframe[] = [];
    if (hold > 0) {
      // Torn off: a little shake before it goes
      frames.push(
        { offset: 0, transform: "translate(0, 0) rotate(0deg) scale(1)" },
        {
          offset: hold * 0.5,
          transform: "translate(2px, -2px) rotate(-14deg) scale(1.5)",
        },
      );
    }
    o.path.forEach((p, i) => {
      const k = i / last;
      // Grows on the way (closer to you), and shrinks into the mouth
      const scale = o.grow
        ? 1 + o.grow * Math.sin(Math.PI * k) - 0.6 * k * k
        : 1;
      frames.push({
        offset: hold + (1 - hold) * k,
        transform: `translate(${p.x}px, ${p.y}px) rotate(${(o.spin ?? 0) * k}deg) scale(${scale})`,
        opacity: o.fade ? 1 - k * k : 1,
      });
    });
    const animation = node.animate(frames, {
      duration: o.ms,
      fill: "forwards",
    });
    animation.onfinish = () => o.done?.();
    return { destroy: () => animation.cancel() };
  }

  const mood = $derived(homeMood(timer.phase));
  // It stays on the clock while you focus: anything else would distract
  const playful = $derived(
    settings.current.companion && timer.phase !== "focus",
  );
  // It only goes for the cursor between sessions: pauses, breaks and the
  // moment a session ends are yours
  const hungry = $derived(
    playful && (timer.phase === "idle" || timer.phase === "break-done"),
  );
  const sprite = $derived({
    box: settings.current.companionBox,
    hat: settings.current.companionHat,
    still: calmMotion(),
  });

  /** The animation out of the box. */
  const look = $derived.by(() => {
    switch (mode) {
      case "chomp":
        return "chomp";
      case "perched":
        return "stand";
      case "held":
        return "held";
      case "fly":
        return chute ? "float" : "fall";
      case "dizzy":
        return "dizzy";
      case "jet":
        return "jet";
      case "jump":
        // A crouch (the hop's first frame), arms up on the way up, then down
        return air === "crouch" ? "hop" : air === "up" ? "held" : "fall";
      default:
        return "hop"; // walking, chasing
    }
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

  // ===== Surfaces =====
  const lid = (): Spot => {
    const feet = homeFeet();
    return { left: feet.x - 12, right: feet.x + 12, top: feet.y, home: true };
  };
  const floor = (): Spot => ({
    left: SIZE / 2,
    right: innerWidth - SIZE / 2,
    top: innerHeight - 4,
    floor: true,
  });

  /** Everything it can stand on now: cards, the clock, its box, the floor. */
  function surfaces(): Spot[] {
    const spots: Spot[] = [];
    for (const el of document.querySelectorAll("[data-perch]")) {
      const rect = el.getBoundingClientRect();
      // Hidden, too narrow, or off screen: not somewhere to stand
      if (rect.width < 80 || rect.top < 60 || rect.top > innerHeight - 20) {
        continue;
      }
      const round = el.getAttribute("data-perch") === "round";
      const gentle = !!el.closest("[data-perch-gentle]");
      spots.push({ ...surfaceOf(rect, round), el, gentle });
    }
    return [...spots, lid(), floor()];
  }

  /** Where a surface is now (the page scrolls, a card grows); null: gone. */
  function fresh(spot: Spot): Spot | null {
    if (spot.home) return lid();
    if (spot.floor) return floor();
    if (!spot.el) return spot;
    const rect = spot.el.getBoundingClientRect();
    if (rect.width === 0) return null;
    const round = spot.el.getAttribute("data-perch") === "round";
    return { ...surfaceOf(rect, round), el: spot.el, gentle: spot.gentle };
  }

  /** Its surface may move: it stays on it, or falls if it's gone. */
  function keepOn(): void {
    if (!on) return;
    const now = fresh(on);
    if (!now) return fall(); // gone: down it goes
    const x = Math.min(
      now.right,
      Math.max(now.left, pos.x + now.left - on.left),
    );
    on = now;
    pos = { x, y: surfaceY(on, x) };
  }

  // ===== Trips: walking and jumping =====
  /** Sets off: walks and jumps one after the other, then home or a rest. */
  function travel(path: Leg[], end: "home" | "rest"): void {
    clearTimeout(timers.stroll);
    clearTimeout(timers.perch);
    legs = path;
    then = end;
    next();
  }

  /** The next walk or jump; after the last one, it has arrived. */
  function next(): void {
    const leg = legs.shift();
    if (!leg) return arrive();
    if ("walk" in leg) {
      walkTo = leg.walk;
      mode = "walk";
    } else {
      // Aimed at where that surface is now, not where it was when planned
      const onto = fresh(leg.onto) ?? floor();
      const to = { x: leg.jump.x, y: surfaceY(onto, leg.jump.x) };
      const from = { ...pos };
      leap = {
        from,
        to,
        onto,
        arc: jumpArc(from, to),
        start: performance.now() + CROUCH_MS,
      };
      if (to.x !== from.x) facingLeft = to.x < from.x;
      air = "crouch";
      mode = "jump";
    }
    run();
  }

  function arrive(): void {
    if (then === "home") return backHome();
    if (!playful) return goHome(); // focus started on the way: back to the clock
    mode = "perched";
    const [min, max] = PERCH_FOR;
    timers.perch = window.setTimeout(
      () => mode === "perched" && goHome(),
      min + Math.random() * (max - min),
    );
    run(); // perched, it keeps to its surface
  }

  function backHome(): void {
    mode = "home";
    on = leap = null;
    legs = [];
    restUntil = performance.now() + 3000;
    planStroll();
  }

  /** Back to the box: along its surface, and jumping across. */
  function goHome(after?: string): void {
    if (after) say(after);
    if (calmMotion()) return backHome(); // calm: no trip, it's simply back
    if (!on) {
      // In the air (after a chase): one jump home
      return travel([{ jump: homeFeet(), onto: lid() }], "home");
    }
    const all = surfaces();
    const box = all.find((s) => s.home)!;
    // A different way home each time, for fun
    travel(
      pickRoute({ on, x: pos.x }, { on: box, x: homeFeet().x }, all),
      "home",
    );
  }

  /** Off the surface it stood on: it falls to the next one. */
  function fall(): void {
    ground = surfaces();
    body = { x: pos.x, y: pos.y, vx: 0, vy: 0, chute: false };
    on = null;
    tumbling = false;
    mode = "fly";
    run();
  }

  // ===== Blown off balance =====
  // A jump is aimed before take-off. If the page moves under it, a gust
  // of wind knocks it out of the air instead: it tumbles to the floor,
  // sees stars for a moment, then flies home on its jetpack.
  function onmoved(): void {
    if (mode === "jump") knocked();
    else if (mode === "fly" || mode === "held") ground = surfaces();
  }

  function knocked(): void {
    const push = (Math.random() < 0.5 ? -1 : 1) * (260 + Math.random() * 140);
    body = { x: pos.x, y: pos.y, vx: push, vy: -320, chute: false };
    ground = []; // blown past everything, down to the floor
    on = leap = null;
    legs = [];
    tumbling = true;
    spin = 0;
    chute = false;
    facingLeft = push < 0;
    mode = "fly";
    say(pick(SAYINGS.gust));
    run();
  }

  function dizzy(): void {
    tumbling = false;
    spin = 0;
    on = floor();
    pos = { x: pos.x, y: on.top };
    mode = "dizzy";
    say(pick(SAYINGS.dizzy));
    timers.perch = window.setTimeout(
      () => mode === "dizzy" && jetHome(),
      DIZZY_MS,
    );
    run(); // the stars go round
  }

  function jetHome(): void {
    clearTimeout(timers.perch);
    on = leap = null;
    legs = [];
    jetSince = performance.now();
    mode = "jet";
    say(SAYINGS.jet);
    run();
  }

  /** Out of the box, in the air (a chase, a bite). */
  function leave(next: Mode): void {
    if (mode === "home") pos = homeFeet();
    mode = next;
    on = leap = null;
    legs = [];
    clearTimeout(timers.stroll);
    run();
  }

  // ===== Eating: a bite is a little event =====
  /** Runs `fn` after `ms`, unless the companion goes away first. */
  function after(ms: number, fn: () => void): void {
    const id = window.setTimeout(() => {
      later.delete(id);
      fn();
    }, ms);
    later.add(id);
  }

  /**
   * CHOMP: the jaws close on the cursor and tear a piece off, which flies
   * into its mouth, where it gets chewed (crumbs, crunches), then a word
   * on the flavour. `peeked`: caught back on the tab mid-focus, so a toast
   * says why, long after the speech bubble is gone.
   */
  function bite(peeked = false): void {
    // During a session, a bite is kept until focus heals it
    const lasting = timer.phase === "focus" || timer.phase === "paused";
    const opening = peeked ? pick(SAYINGS.caught) : undefined;
    if (cursor.bitten) {
      cursor.bite(lasting); // nothing left to take (but a fun bite now sticks)
      if (opening) say(opening);
      return;
    }
    const flavour = cursor.flavour;
    if (mode === "home") pos = homeFeet();
    mode = "chomp";
    chewing = false;
    clearTimeout(timers.perch);
    if (calmMotion()) {
      // Calm: one chomp, no jaws, flying piece or crumbs
      cursor.bite(lasting);
      explain(peeked, 900);
      say(opening ?? FLAVOUR_REACTIONS[flavour]);
      return after(750, goHome);
    }
    if (opening) say(opening);
    const mouth = { x: pos.x, y: pos.y - 6 * SCALE };
    const { fill, rim } = FLAVOURS[flavour];
    let flight = 0;
    const seen =
      pointer.here &&
      pointer.x >= 0 &&
      pointer.y >= 0 &&
      pointer.x <= innerWidth &&
      pointer.y <= innerHeight;
    if (seen) {
      // The jaws close on the whole cursor; only once they're shut does it
      // lose the piece, which starts exactly where it was on the cursor
      const at = { x: pointer.x, y: pointer.y };
      const corner = { x: at.x - HOTSPOT.x, y: at.y - HOTSPOT.y };
      const start = {
        x: corner.x + PIECE_MIDDLE.x,
        y: corner.y + PIECE_MIDDLE.y,
      };
      const arc = jumpArc(start, mouth);
      const id = ++made;
      jaws = { id, ...start };
      after(SHUT_MS, () => {
        cursor.bite(lasting);
        morsel = {
          id,
          at: corner,
          path: flightPath(arc, arc.time),
          ms: TEAR_MS - SHUT_MS + arc.time * 1000,
          src: `data:image/svg+xml,${encodeURIComponent(pieceSvg(flavour))}`,
        };
        snap = { id, ...at };
        sprinkle(start, 4, [fill, rim]);
      });
      flight = TEAR_MS + arc.time * 1000;
      after(TEAR_MS, () => (jaws = null));
      after(SHUT_MS + 900, () => (snap = null));
    } else {
      cursor.bite(lasting);
    }
    // Once the piece is in its mouth: why, and how to get it back
    explain(peeked, flight + 400);
    // In the mouth: a few chews, crumbs flying, then a word on the taste
    after(flight, () => {
      morsel = null;
      chewing = true;
      if (!opening) say(pick(SAYINGS.chew));
      for (let i = 0; i < CHEWS; i++) {
        after(i * CHEW_MS, () => {
          crunch();
          sprinkle(mouth, 6, [fill, rim, fill]);
        });
      }
    });
    after(flight + CHEWS * CHEW_MS, () => {
      chewing = false;
      say(FLAVOUR_REACTIONS[flavour]);
      // A bite that's kept: a word on how to get it back
      if (lasting) after(1600, () => goHome(pick(SAYINGS.keep)));
      else after(900, goHome);
    });
  }

  /** A toast after a bite, in `ms`: there long enough to read. */
  function explain(peeked: boolean, ms: number): void {
    after(ms, () => {
      const text = biteToast(peeked, cursor.hintOnce());
      if (text) toasts.show(text, 9000);
    });
  }

  /** A few pixel crumbs from a point, falling away. */
  function sprinkle(
    from: { x: number; y: number },
    count: number,
    colours: string[],
  ): void {
    const fresh = crumbBurst(count).map((v, i) => ({
      id: ++made,
      at: from,
      path: flightPath(v, CRUMB_MS / 1000, 8, PHYSICS.gravity * 0.6),
      colour: colours[i % colours.length],
    }));
    crumbs = [...crumbs, ...fresh];
  }

  /** A stroll: off to the top of a card, the clock, or the floor. */
  function stroll(): void {
    if (mode !== "home" || !playful || calmMotion() || !home) return;
    const all = surfaces();
    const box = all.find((s) => s.home)!;
    const spot = pickPerch(all, homeFeet());
    if (!spot) return planStroll();
    pos = homeFeet();
    on = box;
    travel(pickRoute({ on: box, x: pos.x }, spot, all), "rest");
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
    if (!hungry) return;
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
      here: true,
    };
    if (due) catchLater(SETTLE_MS); // caught peeking: it waits for a rest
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
      frame = 0;
      if (!home) {
        // Switched off while out: back in the box, quietly
        mode = "home";
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (mode === "walk") keepOn(); // the page may have moved under it
      if (mode === "chase") {
        const me = middle();
        if (grab) {
          // Pressed on: caught by you first, no bite
        } else if (pointer.safe) {
          oneShot = "cheer";
          goHome(SAYINGS.safe);
        } else if (Math.hypot(pointer.x - me.x, pointer.y - me.y) < CATCH) {
          bite();
        } else if (now - chaseStart > GIVE_UP_MS || !hungry) {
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
          surfaces: ground,
        };
        const {
          body: next,
          landed,
          on: hit,
        } = stepBody(body, dt, world, !tumbling);
        body = next;
        pos = { x: next.x, y: next.y };
        chute = next.chute;
        usedChute ||= next.chute;
        sway = chute ? Math.sin(now / 380) * 9 : 0;
        if (tumbling) spin += dt * 600 * (next.vx < 0 ? -1 : 1);
        if (Math.abs(next.vx) > 30) facingLeft = next.vx < 0;
        if (landed) land(hit as Spot | null);
      } else if (mode === "walk") {
        const left = walkTo - pos.x;
        const x =
          pos.x + Math.sign(left) * Math.min(WALK_SPEED * dt, Math.abs(left));
        if (x !== pos.x) facingLeft = x < pos.x;
        pos = { x, y: on ? surfaceY(on, x) : pos.y };
        if (x === walkTo) next();
      } else if (mode === "jump" && leap) {
        const t = (now - leap.start) / 1000;
        if (t >= leap.arc.time) {
          pos = { ...leap.to };
          on = leap.onto;
          leap = null;
          next();
        } else if (t > 0) {
          pos = jumpAt(leap.from, leap.arc, t);
          air = leap.arc.vy + PHYSICS.gravity * t < 0 ? "up" : "down";
        }
      } else if (mode === "perched") {
        keepOn();
      } else if (mode === "dizzy") {
        keepOn();
        stars += dt * 5.5;
      } else if (mode === "jet") {
        // Aimed at the box where it is now, every frame
        const feet = homeFeet();
        const thrust = Math.min(1, 0.25 + (now - jetSince) / 900);
        const next = jetToward(pos, feet, JET_SPEED * thrust * dt);
        if (Math.abs(next.x - pos.x) > 0.5) facingLeft = next.x < pos.x;
        pos = next;
        if (next.x === feet.x && next.y === feet.y) {
          oneShot = "cheer";
          say(pick(SAYINGS.jetHome));
          backHome();
        }
      }
      const moving = [
        "walk",
        "jump",
        "chase",
        "fly",
        "perched",
        "dizzy",
        "jet",
      ].includes(mode);
      if (moving && !frame) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  /** Down after a throw: in its box, or on a surface for a little rest. */
  function land(hit: Spot | null): void {
    sway = 0;
    const chuted = usedChute;
    usedChute = false;
    if (tumbling) return dizzy();
    if (hit?.home) {
      oneShot = "cheer";
      say(pick(SAYINGS.home));
      return backHome();
    }
    if (chuted || Math.random() < 0.4) say(pick(SAYINGS.landed));
    on = hit ?? floor();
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
      ground = surfaces();
      if (mode === "home") pos = homeFeet();
      clearTimeout(timers.stroll);
      clearTimeout(timers.perch);
      mode = "held";
      on = leap = null;
      legs = [];
      chute = false;
      sway = 0;
      tumbling = false;
      spin = 0;
    }
    if (grab.dragging) {
      const next = { x: at.x + grab.offset.x, y: at.y + grab.offset.y };
      if (next.x !== pos.x) facingLeft = next.x < pos.x;
      pos = next;
      // Where it would land: a shadow on that surface
      const below = surfaceBelow(ground, pos.x, pos.y);
      shadow = below && {
        x: pos.x,
        y: Math.max(pos.y, surfaceY(below, pos.x)),
        far: Math.min(1, Math.max(0, surfaceY(below, pos.x) - pos.y) / 500),
      };
    }
  }

  function grabEnd(event: PointerEvent): void {
    if (!grab || event.pointerId !== grab.id) return;
    const done = grab;
    grab = null;
    grabbedFrom = null;
    shadow = null;
    if (!done.dragging) {
      tap();
      if (mode === "chase") goHome(); // a pat calms it down
      return;
    }
    restUntil = performance.now() + 5000; // no chase right after a ride
    if (calmMotion()) {
      // No flying in calm mode: it's simply put down where it would land
      const below = surfaceBelow(ground, pos.x, pos.y) as Spot | null;
      if (!below || below.home) return backHome();
      pos = { x: pos.x, y: surfaceY(below, pos.x) };
      return land(below);
    }
    // Let go: thrown with the speed of the last moves (or simply dropped)
    const { vx, vy } =
      event.type === "pointercancel"
        ? { vx: 0, vy: 0 }
        : throwSpeed(done.samples, performance.now());
    body = {
      x: pos.x,
      y: pos.y,
      vx,
      vy,
      chute: false,
      thrown: isThrow({ vx, vy }),
    };
    usedChute = false;
    mode = "fly";
    run();
  }

  // Strolls happen only when it may play, and never in calm mode
  $effect(() => {
    if (playful && !sprite.still && mode === "home") planStroll();
    else clearTimeout(timers.stroll);
    // Back to the clock for focus
    if (!playful && mode === "perched") goHome();
    if (!playful && mode === "dizzy") jetHome();
  });
  $effect(() => () => {
    Object.values(timers).forEach(clearTimeout);
    later.forEach(clearTimeout);
  });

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

  /** The mouse left the page: off to the tab bar, or another window. */
  function onpointerout(event: PointerEvent): void {
    if (event.pointerType === "mouse" && !event.relatedTarget) {
      pointer.here = false;
    }
  }

  // Back to the tab in the middle of focus: caught you! (Breaks are yours)
  // It waits for the cursor to come back onto the page and rest, so the
  // jaws close on it right where you're looking.
  const SETTLE_MS = 350;
  const WAIT_MS = 3000; // no cursor by then (a touch screen): a bite anyway
  let hiddenAt = 0;
  let due = 0; // caught peeking: the bite comes by then at the latest

  function onvisibilitychange(): void {
    if (document.hidden) {
      hiddenAt = Date.now();
      clearTimeout(timers.caught); // gone again before the bite: let it be
      due = 0;
    } else if (
      settings.current.companion &&
      timer.phase === "focus" &&
      hiddenAt &&
      Date.now() - hiddenAt > 10_000
    ) {
      due = Date.now() + WAIT_MS;
      catchLater(pointer.here ? SETTLE_MS : WAIT_MS);
    }
  }

  /** The bite for peeking, in `ms` (or sooner, once it's due). */
  function catchLater(ms: number): void {
    clearTimeout(timers.caught);
    timers.caught = window.setTimeout(
      () => {
        due = 0;
        if (settings.current.companion && timer.phase === "focus") bite(true);
      },
      Math.min(ms, due - Date.now()),
    );
  }

  /** On touch screens there's no cursor: a tap gets a hello. */
  function tap(): void {
    if (mode === "home") oneShot = "cheer";
    say(named(pick(SAYINGS.hello)));
  }
</script>

<svelte:window
  {onpointermove}
  {onpointerout}
  onscroll={onmoved}
  onresize={onmoved}
/>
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

  {#if morsel}
    {@const m = morsel}
    <!-- The bitten piece of the cursor, on its way into the mouth -->
    {#key m.id}
      <img
        class="pointer-events-none fixed z-50 size-8 max-w-none select-none"
        style:left="{m.at.x}px"
        style:top="{m.at.y}px"
        style:transform-origin="{PIECE_MIDDLE.x}px {PIECE_MIDDLE.y}px"
        src={m.src}
        alt=""
        use:fly={{
          path: m.path,
          ms: m.ms,
          hold: TEAR_MS - SHUT_MS,
          spin: -260,
          grow: 1.6,
        }}
      />
    {/key}
  {/if}
  {#if jaws}
    <!-- Jaws snap shut on the cursor's corner, then the piece is torn off -->
    {#key jaws.id}
      <div
        class="pointer-events-none fixed z-50"
        style:left="{jaws.x - 30}px"
        style:top="{jaws.y - 18}px"
        aria-hidden="true"
      >
        {#each ["upper", "lower"] as side (side)}
          <svg
            class="jaw {side} block"
            width="60"
            height="18"
            viewBox="0 0 20 6"
            shape-rendering="crispEdges"
          >
            {#each jawPixels as p, i (i)}
              <rect x={p.x} y={p.y} width="1" height="1" fill={p.fill} />
            {/each}
          </svg>
        {/each}
      </div>
    {/key}
  {/if}
  {#if snap}
    {#key snap.id}
      <p
        class="chomp pointer-events-none fixed z-50 -translate-x-1/2 text-[1.35rem] font-black tracking-[0.02em] text-focus"
        style:left="{snap.x + 14}px"
        style:top="{snap.y - 46}px"
        aria-hidden="true"
      >
        CHOMP!
      </p>
    {/key}
  {/if}
  {#each crumbs as c (c.id)}
    <span
      class="pointer-events-none fixed z-50 size-[5px] rounded-[1px]"
      style:left="{c.at.x}px"
      style:top="{c.at.y}px"
      style:background={c.colour}
      use:fly={{
        path: c.path,
        ms: CRUMB_MS,
        spin: 180,
        fade: true,
        done: () => (crumbs = crumbs.filter((x) => x.id !== c.id)),
      }}
      aria-hidden="true"
    ></span>
  {/each}

  {#if shadow}
    <!-- Where it will land if let go -->
    <div
      class="pointer-events-none fixed z-30 h-2.5 w-10 -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-fg"
      style:left="{shadow.x}px"
      style:top="{shadow.y}px"
      style:opacity={0.32 - shadow.far * 0.18}
      style:scale={1 - shadow.far * 0.4}
      aria-hidden="true"
      transition:fade={{ duration: 120 }}
    ></div>
  {/if}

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
      <!-- Tumbling, only the tomato spins (not its speech bubble) -->
      <div style:rotate="{spin}deg" style:transform-origin="50% 62%">
        <Sprite
          tag={look}
          scale={SCALE}
          flip={!facingLeft}
          once={mode === "chomp" && !chewing}
          {...sprite}
          still={sprite.still || (mode === "jump" && air === "crouch")}
        />
      </div>
      {#if mode === "dizzy"}
        <!-- Stars circling its head, cartoon style (behind it at the back) -->
        {#each [0, 1, 2] as i (i)}
          {@const a = stars + (i * 2 * Math.PI) / 3}
          {@const back = Math.sin(a) < 0}
          <svg
            class="star pointer-events-none absolute"
            style:left="{SIZE / 2 + Math.cos(a) * 21 - 7}px"
            style:top="{17 * SCALE + Math.sin(a) * 6 - 7}px"
            style:z-index={back ? -1 : 1}
            style:scale={back ? 0.7 : 1}
            width="14"
            height="14"
            viewBox="0 0 7 7"
            shape-rendering="crispEdges"
            aria-hidden="true"
          >
            <path d={STAR} fill="#ffd34d" />
          </svg>
        {/each}
      {/if}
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
  /* The jaws: in, shut tight for a moment, then open and gone */
  .jaw {
    animation: 0.42s ease-in both;
  }
  .jaw.upper {
    animation-name: jaw-upper;
  }
  .jaw.lower {
    margin-left: 6px; /* its teeth fit between the upper ones */
    scale: 1 -1;
    animation-name: jaw-lower;
  }
  @keyframes jaw-upper {
    0% {
      opacity: 0;
      translate: 0 -26px;
    }
    35%,
    62% {
      opacity: 1;
      translate: 0 3px;
    }
    100% {
      opacity: 0;
      translate: 0 -20px;
    }
  }
  @keyframes jaw-lower {
    0% {
      opacity: 0;
      translate: 0 26px;
    }
    35%,
    62% {
      opacity: 1;
      translate: 0 -3px;
    }
    100% {
      opacity: 0;
      translate: 0 20px;
    }
  }
  .star {
    filter: drop-shadow(0 0 1px #2b1a14);
  }
  .parachute {
    image-rendering: pixelated;
    animation: canopy 1s steps(1) infinite;
  }
  /* "CHOMP!" pops out at the cursor, then floats away */
  .chomp {
    -webkit-text-stroke: 5px var(--bg);
    paint-order: stroke fill;
    animation: chomp 0.9s cubic-bezier(0.2, 1.4, 0.4, 1) both;
  }
  @keyframes chomp {
    0% {
      opacity: 0;
      scale: 0.3;
      rotate: -18deg;
    }
    25% {
      opacity: 1;
      scale: 1.15;
      rotate: -8deg;
    }
    70% {
      opacity: 1;
      scale: 1;
      translate: -50% -6px;
    }
    100% {
      opacity: 0;
      scale: 1;
      rotate: -8deg;
      translate: -50% -18px;
    }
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
