<script lang="ts">
  import type { Status } from "$lib/online/rooms";

  /** A member's status as a colour: studying, paused, extra, breaks, resting. */
  let { status, size = 10 }: { status: Status; size?: number } = $props();

  const COLORS: Record<Status, string> = {
    studying: "var(--focus)",
    paused: "var(--ice)",
    extra: "var(--extra)",
    "short-break": "var(--break)",
    "long-break": "color-mix(in oklab, var(--break) 55%, #00403a)", // deep teal
    resting: "var(--muted)",
  };
</script>

<span
  class="inline-block shrink-0 rounded-full"
  style:width="{size}px"
  style:height="{size}px"
  style:background={COLORS[status]}
></span>
