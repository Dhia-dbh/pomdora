<script lang="ts">
  import { fly } from "svelte/transition";
  import { room } from "$lib/online/room.svelte";
  import Button from "../Button.svelte";

  let now = $state(Date.now());
  $effect(() => {
    const id = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(id);
  });
  const left = $derived(
    room.ballot
      ? Math.max(
          0,
          Math.ceil((Date.parse(room.ballot.expires_at) - now) / 1000),
        )
      : 0,
  );
  // An unanswered vote simply runs out
  $effect(() => {
    if (room.ballot && left === 0) room.ballot = null;
  });
</script>

{#if room.ballot}
  <section
    class="fixed bottom-5 left-1/2 z-50 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 rounded-[20px] bg-surface p-5 shadow-2xl"
    aria-live="assertive"
    transition:fly={{ y: 20, duration: 200 }}
  >
    <p class="font-extrabold">
      {room.ballot.by} wants to {room.ballot.action}. Agree?
    </p>
    <p class="mt-1 text-[0.88rem] text-muted">
      Most of the room decides · {left} s left
    </p>
    <div class="mt-3 flex gap-2">
      <Button onclick={() => room.vote(true)}>Yes</Button>
      <Button variant="quiet" onclick={() => room.vote(false)}>No</Button>
    </div>
  </section>
{/if}
