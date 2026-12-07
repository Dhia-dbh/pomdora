<script lang="ts">
  import type { Snippet } from "svelte";

  /** A card in the side column. `plain`: no frame or title (inside a dialog). */
  let {
    title,
    plain = false,
    children,
  }: { title: string; plain?: boolean; children: Snippet } = $props();

  const id = $props.id();
</script>

{#if plain}
  {@render children()}
{:else}
  <section
    class="rounded-[16px] bg-surface p-4"
    aria-labelledby={id}
    data-perch
  >
    <h2 {id} class="mb-2.5 text-[0.95rem] font-extrabold">{title}</h2>
    {@render children()}
  </section>
{/if}
