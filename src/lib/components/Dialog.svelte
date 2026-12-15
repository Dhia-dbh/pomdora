<script lang="ts">
  import type { Snippet } from "svelte";

  /** A modal window. Esc, the close button or a click outside closes it. */
  let {
    open = $bindable(false),
    title,
    wide = false,
    top,
    children,
  }: {
    open?: boolean;
    title: string;
    wide?: boolean;
    /** A fixed top edge, in px (instead of centring on the height). */
    top?: number;
    children: Snippet;
  } = $props();

  let dialog: HTMLDialogElement;
  const id = $props.id();

  $effect(() => {
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  });
</script>

<!-- A click on the dimmed backdrop lands on the <dialog> itself -->
<dialog
  bind:this={dialog}
  class={[
    top === undefined ? "m-auto" : "mx-auto mb-auto",
    "max-h-[min(44rem,92vh)] w-[calc(100%-2rem)] rounded-[22px] bg-surface p-0 text-fg shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px]",
    wide ? "max-w-[44rem]" : "max-w-[30rem]",
  ]}
  style:margin-top={top === undefined ? undefined : `${top}px`}
  aria-labelledby={id}
  onclose={() => (open = false)}
  onclick={(event) => event.target === dialog && dialog.close()}
>
  <header
    class="sticky top-0 z-10 flex items-center justify-between gap-4 bg-surface px-6 pt-5 pb-3"
  >
    <h2 {id} class="text-[1.15rem] font-extrabold">{title}</h2>
    <button
      type="button"
      class="grid size-9 cursor-pointer place-items-center rounded-full text-muted focus-ring hover:text-fg"
      aria-label="Close"
      onclick={() => dialog.close()}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          d="M6 6l12 12M18 6L6 18"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </header>
  <div class="px-6 pb-6">
    {@render children()}
  </div>
</dialog>
