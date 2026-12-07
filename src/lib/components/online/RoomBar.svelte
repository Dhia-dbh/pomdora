<script lang="ts">
  import { nav } from "$lib/nav.svelte";
  import { room } from "$lib/online/room.svelte";
  import { MODES, STATUS_LABELS, initials } from "$lib/online/rooms";
  import StatusDot from "./StatusDot.svelte";
</script>

{#if room.current}
  <!-- The room you're in, and how everyone is doing -->
  <button
    type="button"
    class="mx-auto mb-6 flex max-w-full cursor-pointer flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-full bg-surface px-4 py-2 focus-ring"
    onclick={() => nav.go("rooms")}
  >
    <span class="font-extrabold">{room.current.name}</span>
    <span class="text-[0.85rem] text-muted">
      {MODES[room.current.mode].name}
    </span>
    <span class="flex -space-x-1.5">
      {#each room.members as m (m.id)}
        <span
          class="relative grid size-8 place-items-center rounded-full border-2 border-surface bg-bg text-[0.7rem] font-extrabold"
          title="{m.nickname}: {STATUS_LABELS[m.status]}"
        >
          {initials(m.nickname)}
          <span class="absolute -right-0.5 -bottom-0.5">
            <StatusDot status={m.status} size={11} />
          </span>
        </span>
      {/each}
    </span>
  </button>
{/if}
