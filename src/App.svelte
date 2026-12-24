<script lang="ts">
  import AlarmBar from "$lib/components/AlarmBar.svelte";
  import Controls from "$lib/components/Controls.svelte";
  import CycleDots from "$lib/components/CycleDots.svelte";
  import Footer from "$lib/components/Footer.svelte";
  import HelpSection from "$lib/components/HelpSection.svelte";
  import InterruptedPrompt from "$lib/components/InterruptedPrompt.svelte";
  import InfoStrip from "$lib/components/InfoStrip.svelte";
  import NavDock from "$lib/components/nav/NavDock.svelte";
  import NavRail from "$lib/components/nav/NavRail.svelte";
  import NicknamePrompt from "$lib/components/NicknamePrompt.svelte";
  import NotifyOffer from "$lib/components/NotifyOffer.svelte";
  import OverboardPrompt from "$lib/components/OverboardPrompt.svelte";
  import QuietOffer from "$lib/components/QuietOffer.svelte";
  import Panels from "$lib/components/Panels.svelte";
  import RoomBar from "$lib/components/online/RoomBar.svelte";
  import VotePrompt from "$lib/components/online/VotePrompt.svelte";
  import PlanCard from "$lib/components/PlanCard.svelte";
  import ProgressRing from "$lib/components/ProgressRing.svelte";
  import Toaster from "$lib/components/Toaster.svelte";
  import TodayCard from "$lib/components/TodayCard.svelte";
  import Tour from "$lib/components/Tour.svelte";
  import WeekStrip from "$lib/components/WeekStrip.svelte";
  import TopBar from "$lib/components/TopBar.svelte";
  import { untrack } from "svelte";
  import { shouldAskName } from "$lib/companion";
  import { cursor } from "$lib/cursor.svelte";
  import { history } from "$lib/history.svelte";
  import { account } from "$lib/online/account.svelte";
  import { room } from "$lib/online/room.svelte";
  import { desktop, quiet } from "$lib/notify.svelte";
  import { calmMotion, settings } from "$lib/settings.svelte";
  import { stopHold } from "$lib/stop.svelte";
  import { showStreakNotices, streak } from "$lib/streak.svelte";
  import { ambient, unlockAudio } from "$lib/sound";
  import { timer } from "$lib/timer.svelte";
  import { tour } from "$lib/tour.svelte";

  $effect(() => timer.start());

  // The first visit: the companion shows the Adaptive timer around, once,
  // when the timer is free (not mid-session, not in a study room)
  $effect(() => {
    if (tour.seen || tour.active || timer.phase !== "idle") return;
    if (room.current || timer.planOverride || timer.interrupted) return;
    const id = setTimeout(() => {
      if (!room.current && timer.phase === "idle") tour.start();
    }, 900);
    return () => clearTimeout(id);
  });

  // "What should I call you?": once, after the first finished session
  const askName = $derived(
    !timer.interrupted &&
      shouldAskName({
        asked: settings.current.nicknameAsked,
        finishedSessions: history.sessions.filter(
          (r) => r.outcome !== "abandoned",
        ).length,
        ringing: timer.ringing,
        phase: timer.phase,
      }),
  );

  // On opening, in this order: a session that was cut off comes back (its
  // focus may keep the streak), the streak is checked, and then the saved
  // sign-in, which may bring back a study room's session
  $effect(() => {
    void untrack(async () => {
      await timer.recover();
      void streak.init();
      await account.init();
      if (!account.signedIn) timer.roomGone();
    });
  });
  // Back into your study room after a reload, and keep the room posted
  // on what you're doing
  $effect(() => {
    if (account.signedIn) void room.rejoin();
  });
  $effect(() => {
    void room.myStatus;
    void settings.current.nickname;
    if (room.current) void room.announce();
  });

  // A new nickname reaches the server too (others see it there), once
  // the typing stops
  $effect(() => {
    const name = settings.current.nickname;
    if (!account.signedIn) return;
    const id = setTimeout(() => void account.rename(name), 800);
    return () => clearTimeout(id);
  });

  // Check the streak every minute, in case midnight passes
  $effect(() => {
    const id = setInterval(() => streak.check(), 60_000);
    return () => clearInterval(id);
  });

  // The background sound plays while you focus (and in breaks, if chosen)
  $effect(() => {
    const { ambient: kind, ambientInBreaks } = settings.current;
    const on =
      timer.phase === "focus" || (ambientInBreaks && timer.phase === "break");
    ambient.want(on && kind !== "none" ? kind : null);
  });
  $effect(() => ambient.setVolume(settings.current.ambientVolume));

  // A kind word from the streak (a freeze was used, or a fresh start)
  showStreakNotices();

  // The cursor (themed, maybe bitten), and focus healing its bite
  $effect(() => {
    const root = document.documentElement;
    const css = cursor.css;
    if (css) root.style.setProperty("--cursor", css);
    root.toggleAttribute("data-cursor", !!css);
  });
  $effect(() => cursor.track(timer.phase, timer.progress));

  // The menu layout, for CSS: floating things make room for it
  $effect(() => {
    document.documentElement.dataset.layout = settings.current.layout;
  });

  // The motion setting, for CSS: [data-motion="calm"] turns animations down
  $effect(() => {
    document.documentElement.dataset.motion = calmMotion() ? "calm" : "lively";
  });

  const accent = $derived(
    timer.phase === "break" || timer.phase === "break-done"
      ? "var(--break)"
      : "var(--focus)",
  );

  // The accent lives on <html>, so dialogs and floating bars get it too
  $effect(() => {
    document.documentElement.style.setProperty("--accent", accent);
  });

  // Quiet places: "Somewhere quiet?" at a calm moment, a break, and never
  // while focusing
  $effect(() => {
    if (timer.phase === "break" && !desktop.shouldOffer && quiet.mayAsk) {
      quiet.ask();
    } else if (timer.phase === "focus" && quiet.asking) {
      quiet.asking = false;
    }
  });

  let windowFocused = $state(document.hasFocus());

  // In quiet mode, with the window behind another one, the tab's title
  // blinks when something needs you
  const nudge = $derived(
    settings.current.quietMode &&
      !windowFocused &&
      (timer.ringing ||
        timer.phase === "focus-done" ||
        timer.phase === "break-done"),
  );

  const title = $derived(
    nudge && Math.floor(timer.now / 1000) % 2 === 0
      ? `🔔 ${timer.ringReason === "overboard" ? "Time for a break?" : timer.phaseLabel} | Pomdora`
      : timer.isRunning
        ? `${timer.clockText} · ${timer.phaseLabel} | Pomdora`
        : timer.toAsk
          ? "Session interrupted | Pomdora"
          : "Pomdora",
  );

  // ===== Keyboard: Space = the big button, hold R = stop =====
  // Tab means the keyboard is driving: a focused button then gets Space
  // itself. After a click, focus sits on a button by accident, so Space
  // goes to the timer instead.
  let tabbing = false;

  function onpointerdown(): void {
    tabbing = false;
    unlockAudio(); // browsers only allow sound after a click or key press
  }

  // A double (or triple) click on something unselectable: the browser
  // would select the nearest text it can find instead. Not here.
  function onmousedown(event: MouseEvent): void {
    const target = event.target as Element;
    if (event.detail > 1 && getComputedStyle(target).userSelect === "none") {
      event.preventDefault();
    }
  }

  /** Keys that belong to something else: a held key, a combo, a dialog. */
  function notForUs(event: KeyboardEvent): boolean {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey)
      return true;
    if (document.querySelector("dialog[open]")) return true;
    if (tour.active) return true; // the tour waits for clicks on its buttons
    const target = event.target as Element;
    if (target.closest("input, textarea, [contenteditable]")) return true; // typing
    return tabbing && target.closest("button, a, summary") !== null;
  }

  function onkeydown(event: KeyboardEvent): void {
    unlockAudio();
    if (event.key === "Tab") tabbing = true;
    if (notForUs(event)) return;
    const key = event.key.toLowerCase();
    if (event.code === "Space") {
      event.preventDefault(); // no page scroll, no click on the focused button
      timer.primaryAction();
    } else if (key === "b") {
      timer.takeBreak(); // Free plan: end focus, start the earned break
    } else if (key === "r" && timer.isRunning) {
      stopHold.begin(); // held for 3 s, it stops the session
    }
  }

  function onkeyup(event: KeyboardEvent): void {
    if (event.key.toLowerCase() === "r") stopHold.end();
  }
</script>

<svelte:window
  {onkeydown}
  {onkeyup}
  {onpointerdown}
  {onmousedown}
  onfocus={() => (windowFocused = true)}
  onblur={() => (windowFocused = false)}
/>
<svelte:head><title>{title}</title></svelte:head>

<!-- The first screen holds the whole app; scrolling only reveals the
     extras (help, about) -->
<div
  class="screen mx-auto flex h-dvh max-w-[68rem] flex-col px-4 pt-3 in-data-[layout=dock]:pb-20 min-[720px]:in-data-[layout=rail]:pl-22 sm:px-6"
>
  <TopBar />
  <RoomBar />

  <main
    class="grid min-h-0 flex-1 content-center items-center gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_19rem]"
  >
    <section class="flex flex-col items-center text-center">
      <ProgressRing />
      <CycleDots />

      <p
        class="mt-2 mb-3 line-clamp-2 min-h-[2.8em] max-w-[26rem] text-[1.05rem] font-semibold"
        aria-live="polite"
      >
        {timer.message}
      </p>

      <Controls />

      <div class="mt-5 min-[900px]:hidden"><InfoStrip /></div>
    </section>

    <aside
      class="hidden content-center gap-3 min-[900px]:grid"
      data-perch-gentle
    >
      <WeekStrip />
      <PlanCard />
      <TodayCard />
    </aside>
  </main>

  <a
    href="#more"
    class="mx-auto mb-2 hidden rounded-md px-2 text-[0.8rem] text-muted focus-ring hover:text-fg min-[900px]:in-data-[layout=drawer]:block min-[900px]:in-data-[layout=rail]:block"
  >
    Help and about ↓
  </a>
</div>

<!-- Reading, not clicking: this part can be selected and copied -->
<div
  id="more"
  class="mx-auto grid max-w-[46rem] gap-8 px-6 pt-4 select-text in-data-[layout=dock]:pb-20 min-[720px]:in-data-[layout=rail]:pl-22"
>
  <HelpSection />
  <Footer />
</div>

{#if timer.ringing}
  <AlarmBar />
{/if}
<!-- Offered once, when the first session is running -->
{#if tour.active}
  <!-- The tour first: offers can wait -->
{:else if timer.phase === "focus" && desktop.shouldOffer}
  <NotifyOffer />
{:else if quiet.asking}
  <QuietOffer />
{/if}
<Toaster />
<VotePrompt />

<!-- The menu: a rail (a button in the top bar on small screens), a
     drawer, or a dock -->
{#if settings.current.layout === "rail"}
  <NavRail />
{:else if settings.current.layout === "dock"}
  <NavDock />
{/if}
<Panels />
{#if askName}
  <NicknamePrompt />
{/if}
{#if timer.asking}
  <OverboardPrompt />
{/if}
{#if timer.toAsk}
  <InterruptedPrompt cp={timer.toAsk} />
{/if}
<Tour />
