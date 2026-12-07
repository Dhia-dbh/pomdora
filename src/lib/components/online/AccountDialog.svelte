<script lang="ts">
  import { history } from "$lib/history.svelte";
  import { account } from "$lib/online/account.svelte";
  import { settings } from "$lib/settings.svelte";
  import Button from "../Button.svelte";
  import Choice from "../Choice.svelte";
  import Dialog from "../Dialog.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let mode = $state<"in" | "up">("up");
  let email = $state("");
  let password = $state("");
  let message = $state("");
  let busy = $state(false);

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    busy = true;
    message =
      mode === "up"
        ? await account.signUp(email, password)
        : await account.signIn(email, password);
    busy = false;
  }

  async function google(): Promise<void> {
    message = await account.google();
  }

  const field =
    "rounded-[10px] border-[1.5px] border-line bg-bg px-3 py-2.5 font-semibold focus-ring";
  const syncText = $derived(
    {
      idle: "",
      syncing: "Backing up your sessions…",
      synced:
        account.skipped > 0
          ? `${history.sessions.length - account.skipped} of ${history.sessions.length} sessions backed up ✓`
          : `All ${history.sessions.length} sessions backed up ✓`,
      error:
        "Couldn't reach the server. Your sessions are safe on this device; we'll try again.",
    }[account.sync],
  );
</script>

<Dialog
  bind:open
  title={account.signedIn ? "Your account" : "Join Pomdora online"}
>
  {#if account.signedIn}
    <p class="text-muted">
      Signed in as <strong class="text-fg">{account.user?.email}</strong>.
    </p>
    <p class="mt-2 font-semibold" aria-live="polite">{syncText}</p>
    {#if account.skipped > 0}
      <p class="mt-1 text-[0.88rem] text-muted">
        {account.skipped} session{account.skipped > 1 ? "s" : ""} stayed on this device:
        the server only keeps sessions whose times add up (at most 90 minutes each,
        16 hours a day). They still count here.
      </p>
    {/if}
    <p class="mt-4 text-[0.92rem] text-muted">
      Others see you as <strong class="text-fg">
        {settings.current.nickname || "Focus friend"}
      </strong>. Change it in Settings → Profile.
    </p>
    <div class="mt-5 flex gap-2">
      <Button variant="quiet" onclick={() => account.syncAll()}>
        Sync now
      </Button>
      <Button variant="quiet" onclick={() => account.signOut()}>
        Sign out
      </Button>
    </div>
  {:else}
    <p class="text-[0.95rem] text-muted">
      Your progress is always saved on this device. An account backs it up,
      brings it to your other devices, and lets you join leaderboards and study
      rooms.
    </p>
    <div class="mt-3">
      <Choice
        label="I want to"
        bind:value={mode}
        options={[
          ["up", "Create an account"],
          ["in", "Sign in"],
        ]}
      />
    </div>
    <form class="mt-2 grid gap-3" onsubmit={submit}>
      <label class="grid gap-1 font-semibold">
        Email
        <input
          class={field}
          type="email"
          autocomplete="email"
          required
          bind:value={email}
        />
      </label>
      <label class="grid gap-1 font-semibold">
        Password
        <input
          class={field}
          type="password"
          minlength="8"
          autocomplete={mode === "up" ? "new-password" : "current-password"}
          required
          bind:value={password}
        />
      </label>
      <Button type="submit" disabled={busy}>
        {mode === "up" ? "Create my account" : "Sign in"}
      </Button>
    </form>
    <div class="my-4 flex items-center gap-3 text-[0.85rem] text-muted">
      <span class="h-px flex-1 bg-line"></span>or<span
        class="h-px flex-1 bg-line"
      ></span>
    </div>
    <Button variant="quiet" onclick={google}>
      <span class="flex items-center justify-center gap-2">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            fill="#4285f4"
            d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"
          />
          <path
            fill="#34a853"
            d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
          />
          <path
            fill="#fbbc05"
            d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"
          />
          <path
            fill="#ea4335"
            d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 5.9 12 5.9Z"
          />
        </svg>
        Continue with Google
      </span>
    </Button>
    {#if message}
      <p class="mt-3 text-[0.92rem] font-semibold" role="status">{message}</p>
    {/if}
  {/if}
</Dialog>
