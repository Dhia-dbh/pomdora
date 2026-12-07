<script lang="ts">
  import { WELCOME_GIFT } from "$lib/coins";
  import { NICKNAME_MAX } from "$lib/companion";
  import { toasts } from "$lib/notify.svelte";
  import { settings } from "$lib/settings.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Sprite from "./Sprite.svelte";

  /** A pause after the alarm goes quiet, so the question doesn't jump out. */
  const WAIT_MS = 1200;
  /** How long the screen takes to fade back when it closes. */
  const LEAVE_MS = 500;

  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  let name = $state("");
  let leaving = $state(false);

  $effect(() => {
    const open = setTimeout(() => {
      dialog.showModal();
      // Focus once the question has risen in (the field may not be
      // visible before that)
      setTimeout(() => input.focus(), 1600);
    }, WAIT_MS);
    return () => clearTimeout(open);
  });

  /** Fades the screen back, then answers. */
  function close(answer: () => void): void {
    leaving = true;
    setTimeout(answer, LEAVE_MS);
  }

  function save(event: SubmitEvent): void {
    event.preventDefault();
    const nickname = name.trim().slice(0, NICKNAME_MAX);
    if (!nickname) return;
    close(() => {
      settings.current.nickname = nickname;
      settings.current.nicknameAsked = true;
      toasts.show(`Nice to meet you, ${nickname}! 🍅`, 6000);
      wallet.earn(WELCOME_GIFT, "a welcome gift");
    });
  }

  function skip(event?: Event): void {
    event?.preventDefault(); // Esc: fade out instead of vanishing
    close(() => (settings.current.nicknameAsked = true));
  }
</script>

<!-- The app slowly fades and blurs; then the companion asks, and the answer
     is typed right in the middle, with no box around it -->
<dialog
  bind:this={dialog}
  class={[
    "nickname m-auto h-full max-h-none w-full max-w-none bg-transparent text-fg",
    leaving && "leaving",
  ]}
  aria-labelledby="nickname-question"
  oncancel={skip}
>
  <form class="grid h-full place-items-center px-6" onsubmit={save}>
    <div class="flex flex-col items-center gap-5 text-center">
      <div class="rise" style:--delay="0.7s">
        <Sprite
          tag="cheer"
          scale={4}
          box={settings.current.companionBox}
          hat={settings.current.companionHat}
        />
      </div>
      <label
        id="nickname-question"
        for="nickname"
        class="rise rounded-[16px] bg-surface px-5 py-3 text-[1.15rem] font-extrabold shadow-lg"
        style:--delay="1.1s"
      >
        What should I call you?
      </label>
      <input
        bind:this={input}
        id="nickname"
        class="rise w-[min(30rem,90vw)] bg-transparent text-center text-[clamp(2rem,7vw,3.25rem)] font-extrabold tracking-[-0.02em] outline-none placeholder:text-muted/60"
        style:--delay="1.4s"
        maxlength={NICKNAME_MAX}
        autocomplete="nickname"
        spellcheck="false"
        placeholder="Your name"
        bind:value={name}
      />
      <p class="rise text-[0.9rem] text-muted" style:--delay="1.6s">
        Press <kbd>Enter</kbd> to save, or
        <button
          type="button"
          class="cursor-pointer link"
          onclick={() => skip()}
        >
          skip
        </button>.
      </p>
    </div>
  </form>
</dialog>

<style>
  /* The veil: the app behind fades and blurs a little at a time */
  .nickname::backdrop {
    background: color-mix(in oklab, var(--bg) 45%, transparent);
    backdrop-filter: blur(14px);
    animation: veil 1.8s cubic-bezier(0.4, 0, 0.2, 1) both;
  }
  .nickname.leaving::backdrop {
    animation: unveil 0.5s ease-in both;
  }
  @keyframes veil {
    from {
      background: transparent;
      backdrop-filter: blur(0);
    }
  }
  @keyframes unveil {
    to {
      background: transparent;
      backdrop-filter: blur(0);
    }
  }

  /* Then the companion, the question and the field rise in, one by one */
  .rise {
    animation: rise 0.9s cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: var(--delay);
  }
  .leaving .rise {
    opacity: 0;
    transition: opacity 0.35s ease-in;
  }
  @keyframes rise {
    from {
      opacity: 0;
      translate: 0 14px;
      filter: blur(4px);
    }
  }
</style>
