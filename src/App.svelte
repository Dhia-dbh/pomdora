<script lang="ts">
  import AlarmBar from "$lib/components/AlarmBar.svelte";
  import BreakPicker from "$lib/components/BreakPicker.svelte";
  import Companion from "$lib/components/Companion.svelte";
  import BudgetCard from "$lib/components/BudgetCard.svelte";
  import Controls from "$lib/components/Controls.svelte";
  import CycleDots from "$lib/components/CycleDots.svelte";
  import ExtendBox from "$lib/components/ExtendBox.svelte";
  import Footer from "$lib/components/Footer.svelte";
  import NavDock from "$lib/components/nav/NavDock.svelte";
  import NavRail from "$lib/components/nav/NavRail.svelte";
  import NicknamePrompt from "$lib/components/NicknamePrompt.svelte";
  import NotifyOffer from "$lib/components/NotifyOffer.svelte";
  import Panels from "$lib/components/Panels.svelte";
  import RoomBar from "$lib/components/online/RoomBar.svelte";
  import VotePrompt from "$lib/components/online/VotePrompt.svelte";
  import PlanCard from "$lib/components/PlanCard.svelte";
  import ProgressRing from "$lib/components/ProgressRing.svelte";
  import Toaster from "$lib/components/Toaster.svelte";
  import TodayCard from "$lib/components/TodayCard.svelte";
  import TopBar from "$lib/components/TopBar.svelte";
  import WhyLimits from "$lib/components/WhyLimits.svelte";
  import { formatTime } from "$lib/format";
  import { shouldAskName } from "$lib/companion";
  import { cursor } from "$lib/cursor.svelte";
  import { history } from "$lib/history.svelte";
  import { nav } from "$lib/nav.svelte";
  import { account } from "$lib/online/account.svelte";
  import { room } from "$lib/online/room.svelte";
  import { desktop, toasts } from "$lib/notify.svelte";
  import { calmMotion, settings } from "$lib/settings.svelte";
  import { streak } from "$lib/streak.svelte";
  import { ambient, unlockAudio } from "$lib/sound";
  import { timer } from "$lib/timer.svelte";

  $effect(() => timer.start());

  // "What should I call you?": once, after the first finished session
  const askName = $derived(
    shouldAskName({
      asked: settings.current.nicknameAsked,
      finishedSessions: history.sessions.filter(
        (r) => r.outcome !== "abandoned",
      ).length,
      ringing: timer.ringing,
      phase: timer.phase,
    }),
  );

  // Online: restore a saved sign-in and keep sessions in sync
  $effect(() => {
    void account.init();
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

  // Check the streak now, and every minute in case midnight passes
  $effect(() => {
    void streak.init();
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
  $effect(() => {
    if (streak.notice) toasts.show(streak.notice, 8000);
  });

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
      : timer.inOvertime
        ? "var(--extra)"
        : "var(--focus)",
  );

  const title = $derived(
    timer.isRunning
      ? `${formatTime(timer.remaining)} · ${timer.phaseLabel} | Pomdora`
      : "Pomdora",
  );

  // ===== Keyboard shortcuts: Space = big button, R = reset =====
  // Is the user moving around with Tab (keyboard) or with the mouse?
  let usingKeyboard = false;

  function onpointerdown(): void {
    usingKeyboard = false;
    unlockAudio(); // browsers only allow sound after a click or key press
  }

  function onkeydown(event: KeyboardEvent): void {
    unlockAudio();
    if (event.key === "Tab") {
      usingKeyboard = true; // keyboard navigation: buttons handle Space themselves
      return;
    }
    // Ignore held-down keys and combinations like Ctrl+R (reload)
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector("dialog[open]")) return; // a window is open

    // A button reached with Tab: let it handle Space itself
    const target = event.target as HTMLElement;
    if (usingKeyboard && target.closest("button, a, input, textarea, summary"))
      return;

    if (event.code === "Space") {
      event.preventDefault(); // no scrolling, and no "click" on a mouse-focused button
      if (!timer.primaryDisabled) timer.primaryAction();
    } else if (event.key.toLowerCase() === "r" && timer.isRunning) {
      timer.reset();
    }
  }
</script>

<svelte:window {onkeydown} {onpointerdown} />
<svelte:head><title>{title}</title></svelte:head>

<div
  class="mx-auto max-w-[68rem] px-6 pt-5 pb-8 in-data-[layout=dock]:pb-28 min-[720px]:in-data-[layout=rail]:pl-22"
  style:--accent={accent}
>
  <TopBar />
  <RoomBar />

  <main
    class="grid items-start gap-8 min-[861px]:grid-cols-[minmax(0,1fr)_21rem]"
  >
    <section class="flex flex-col items-center text-center">
      <h1
        class={[
          "mb-6 text-lg font-semibold",
          timer.phase === "paused" ? "text-muted" : "text-accent",
        ]}
      >
        {timer.phaseLabel}
      </h1>

      <ProgressRing />
      <CycleDots />

      <p
        class="mt-6 mb-5 min-h-[3.1em] max-w-[26rem] text-lg font-semibold"
        aria-live="polite"
      >
        {timer.message}
      </p>

      <Controls />

      {#if timer.phase === "focus-done"}
        <BreakPicker onwhy={() => nav.go("about")} />
      {/if}
      {#if timer.showExtend}
        <ExtendBox />
      {/if}
    </section>

    <aside class="grid gap-4">
      <BudgetCard />
      <PlanCard />
      <TodayCard />
    </aside>
  </main>

  <WhyLimits bind:open={nav.whyOpen} />
  {#if timer.ringing}
    <AlarmBar />
  {/if}
  <!-- Offered once, when the first session is running -->
  {#if timer.phase === "focus" && desktop.shouldOffer}
    <NotifyOffer />
  {/if}
  <Toaster />
  <VotePrompt />

  <!-- The menu: a rail (a dock on small screens), a drawer, or a dock -->
  {#if settings.current.layout === "rail"}
    <NavRail />
    <div class="min-[720px]:hidden"><NavDock /></div>
  {:else if settings.current.layout === "dock"}
    <NavDock />
  {/if}
  <Panels />
  <Companion />
  {#if askName}
    <NicknamePrompt />
  {/if}
  <Footer />
</div>
