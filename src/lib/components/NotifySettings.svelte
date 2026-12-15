<script lang="ts">
  import {
    BLOCKED_HELP,
    DESKTOP_NOTICES,
    desktop,
    type DesktopNotice,
  } from "$lib/notify.svelte";
  import { settings } from "$lib/settings.svelte";
  import Button from "./Button.svelte";
  import Switch from "./Switch.svelte";

  const s = $derived(settings.current);
  // Not reactive in browsers: read again after asking
  let permission = $state(desktop.permission);

  async function allow(): Promise<void> {
    await desktop.allow();
    permission = desktop.permission;
  }

  const notices = Object.entries(DESKTOP_NOTICES) as [DesktopNotice, string][];
</script>

{#if permission === "unsupported"}
  <p class="py-2 text-muted">This browser can't show desktop notifications.</p>
{:else}
  <p class="pt-2 text-[0.92rem] text-muted">
    Shown only when Pomdora's tab is hidden. In the app, you'll always see a
    small message.
  </p>
  <Switch
    bind:checked={s.quietMode}
    hint="For libraries and muted devices: notifications also show when Pomdora's window is behind another one, without a sound, and the tab's title blinks."
  >
    I'm somewhere quiet
  </Switch>
  {#each notices as [kind, text] (kind)}
    <Switch bind:checked={s.notify[kind]}>{text}</Switch>
  {/each}
  {#if permission === "default"}
    <div class="py-2">
      <Button variant="quiet" onclick={allow}>
        Turn on desktop notifications
      </Button>
    </div>
  {:else if permission === "denied"}
    <p class="py-2 text-[0.92rem] text-muted">{BLOCKED_HELP}</p>
  {/if}
{/if}
