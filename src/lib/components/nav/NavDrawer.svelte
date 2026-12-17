<script lang="ts">
  import { NAV_ITEMS, REPO_URL, nav } from "$lib/nav.svelte";
  import Icon from "../Icon.svelte";
  import Logo from "../Logo.svelte";
  import StarMark from "./StarMark.svelte";

  let dialog: HTMLDialogElement;

  function go(id: (typeof NAV_ITEMS)[number]["id"]): void {
    dialog.close();
    nav.go(id);
  }
</script>

<button
  type="button"
  class="grid size-10 cursor-pointer place-items-center rounded-full border border-line text-muted focus-ring hover:text-fg"
  aria-label="Menu"
  aria-haspopup="dialog"
  onclick={() => dialog.showModal()}
>
  <Icon name="menu" />
</button>

<!-- A sheet that slides in from the left -->
<dialog
  bind:this={dialog}
  class="drawer m-0 h-full max-h-none w-[min(20rem,85vw)] bg-surface p-5 text-fg shadow-2xl backdrop:bg-black/40"
  aria-label="Menu"
  onclick={(event) => event.target === dialog && dialog.close()}
>
  <p class="mb-5 px-3"><Logo /></p>
  <nav class="grid gap-1" aria-label="Main">
    {#each NAV_ITEMS as item (item.id)}
      <button
        type="button"
        class="flex h-12 cursor-pointer items-center gap-3 rounded-[12px] px-3 text-left font-bold text-muted focus-ring hover:bg-bg hover:text-fg"
        onclick={() => go(item.id)}
      >
        <Icon name={item.icon} size={20} />
        {item.label}
      </button>
    {/each}
  </nav>
  <hr class="my-3 border-line" />
  <a
    href={REPO_URL}
    target="_blank"
    rel="noopener noreferrer"
    class="flex h-12 items-center gap-3 rounded-[12px] px-3 font-bold text-muted focus-ring hover:bg-bg hover:text-fg"
  >
    <StarMark />
    Star on GitHub
  </a>
</dialog>

<style>
  .drawer[open] {
    animation: slide-in 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  }
  @keyframes slide-in {
    from {
      translate: -100% 0;
    }
  }
</style>
