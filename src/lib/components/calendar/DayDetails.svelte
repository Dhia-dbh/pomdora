<script lang="ts">
  import { daySummary } from "$lib/copy";
  import { fromKey } from "$lib/dates";
  import { formatClock, formatMinutes } from "$lib/format";
  import { totals, type SessionRecord } from "$lib/history.svelte";
  import { streak } from "$lib/streak.svelte";
  import FactList from "../FactList.svelte";

  let { day, sessions }: { day: string; sessions: SessionRecord[] } = $props();

  const sum = $derived(totals(sessions));
  const OUTCOMES = {
    full: "",
    early: " · finished early",
    abandoned: " · stopped",
  };
</script>

<section class="mt-5 rounded-[16px] bg-bg p-4" aria-live="polite">
  <h3 class="font-extrabold">
    {fromKey(day).toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
    })}
  </h3>
  <p class="mb-3 text-muted">
    {daySummary(sum, Number(day.slice(8)))}
    {#if streak.isFrozen(day)}A freeze kept your streak warm. ❄{/if}
  </p>

  {#if sessions.length > 0}
    <FactList
      rows={[
        ["Focus time", formatMinutes(sum.focusMinutes)],
        ["Sessions", sum.sessions],
        ["Extra time", `${sum.extraMinutes} min`],
        ["Pauses", sum.pauses],
      ]}
    />
    <ol class="mt-4 grid gap-2">
      {#each sessions as r (r.id)}
        <li class="rounded-[12px] bg-surface px-3.5 py-2.5 text-[0.92rem]">
          <span class="font-extrabold tabular-nums">
            {formatClock(r.start)} – {formatClock(r.end)}
          </span>
          <span class="text-muted">
            · {r.workedMin} min of a {r.plannedMin}-min plan{r.extraMin
              ? ` · +${r.extraMin} extra`
              : ""}{r.pauses
              ? ` · ${r.pauses} pause${r.pauses > 1 ? "s" : ""}`
              : ""}{OUTCOMES[r.outcome]}
          </span>
        </li>
      {/each}
    </ol>
  {/if}
</section>
