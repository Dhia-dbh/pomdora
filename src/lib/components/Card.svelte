<script lang="ts">
  import type { Snippet } from "svelte";

  let { title, children }: { title: string; children: Snippet } = $props();

  const id = $props.id();
</script>

<section class="rounded-[18px] bg-surface p-5" aria-labelledby={id}>
  <h2 {id} class="mb-4 font-extrabold">{title}</h2>
  {@render children()}
</section>
