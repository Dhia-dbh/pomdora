<script lang="ts">
  import { WELCOME_GIFT } from "$lib/coins";
  import { NICKNAME_MAX } from "$lib/companion";
  import { toasts } from "$lib/notify.svelte";
  import { settings } from "$lib/settings.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Sprite from "./Sprite.svelte";

  let dialog: HTMLDialogElement;
  let name = $state("");

  $effect(() => dialog.showModal());

  function save(event: SubmitEvent): void {
    event.preventDefault();
    const nickname = name.trim().slice(0, NICKNAME_MAX);
    if (!nickname) return;
    settings.current.nickname = nickname;
    settings.current.nicknameAsked = true;
    toasts.show(`Nice to meet you, ${nickname}! 🍅`, 6000);
    wallet.earn(WELCOME_GIFT, "a welcome gift");
  }

  function skip(): void {
    settings.current.nicknameAsked = true;
  }
</script>

<!-- The whole app blurs; the companion asks, and the answer is typed right
     in the middle, with no box around it -->
<dialog
  bind:this={dialog}
  class="nickname m-auto h-full max-h-none w-full max-w-none bg-transparent text-fg"
  aria-labelledby="nickname-question"
  oncancel={skip}
>
  <form class="grid h-full place-items-center px-6" onsubmit={save}>
    <div class="flex flex-col items-center gap-5 text-center">
      <Sprite
        tag="cheer"
        scale={4}
        box={settings.current.companionBox}
        hat={settings.current.companionHat}
      />
      <label
        id="nickname-question"
        for="nickname"
        class="rounded-[16px] bg-surface px-5 py-3 text-[1.15rem] font-extrabold shadow-lg"
      >
        What should I call you?
      </label>
      <input
        id="nickname"
        class="w-[min(30rem,90vw)] bg-transparent text-center text-[clamp(2rem,7vw,3.25rem)] font-extrabold tracking-[-0.02em] outline-none placeholder:text-muted/60"
        maxlength={NICKNAME_MAX}
        autocomplete="nickname"
        spellcheck="false"
        placeholder="Your name"
        bind:value={name}
      />
      <p class="text-[0.9rem] text-muted">
        Press <kbd>Enter</kbd> to save, or
        <button type="button" class="cursor-pointer link" onclick={skip}>
          skip
        </button>.
      </p>
    </div>
  </form>
</dialog>

<style>
  .nickname::backdrop {
    background: color-mix(in oklab, var(--bg) 45%, transparent);
    backdrop-filter: blur(14px);
  }
</style>
