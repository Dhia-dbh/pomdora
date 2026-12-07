<script lang="ts">
  import { formatMinutes } from "$lib/format";
  import type { BoardRow } from "$lib/online/boards";

  let { rows }: { rows: BoardRow[] } = $props();

  const MEDALS = ["🥇", "🥈", "🥉"];
</script>

<ol class="grid gap-1">
  {#each rows as row (row.user_id)}
    <li
      class={[
        "flex items-center gap-3 rounded-[12px] px-3 py-2",
        row.is_me ? "bg-focus/15 font-extrabold" : "bg-bg",
      ]}
    >
      <span class="w-8 text-center font-extrabold text-muted tabular-nums">
        {row.rank <= 3 && row.minutes > 0 ? MEDALS[row.rank - 1] : row.rank}
      </span>
      <span class="flex-1 truncate font-semibold">
        {row.nickname}{row.is_me ? " (you)" : ""}
      </span>
      <span class="font-extrabold tabular-nums">
        {formatMinutes(row.minutes)}
      </span>
    </li>
  {/each}
</ol>
