<script lang="ts">
  import { toasts } from "$lib/notify.svelte";
  import { room } from "$lib/online/room.svelte";
  import { HOLD_MS, stopHold } from "$lib/stop.svelte";

  const SECONDS = HOLD_MS / 1000;
  // The ring around the button fills while it's held
  const R = 22;
  const LENGTH = 2 * Math.PI * R;

  function release(): void {
    if (stopHold.end())
      toasts.show(`Hold the stop button for ${SECONDS} seconds to stop. ⏹️`);
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault(); // no click, no page scroll
    if (!event.repeat) stopHold.begin();
  }
  function onkeyup(event: KeyboardEvent): void {
    if (event.key === "Enter" || event.key === " ") stopHold.end();
  }
</script>

<button
  type="button"
  class={[
    "relative grid size-12 cursor-pointer touch-none place-items-center rounded-full focus-ring disabled:cursor-not-allowed disabled:opacity-40",
    stopHold.progress > 0 ? "text-focus" : "text-muted hover:text-fg",
  ]}
  aria-label="Stop the session (hold for {SECONDS} seconds)"
  title="Hold to stop"
  disabled={!room.canControl}
  onpointerdown={(e) => {
    if (e.button > 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    stopHold.begin();
  }}
  onpointerup={release}
  onpointercancel={() => stopHold.end()}
  oncontextmenu={(e) => e.preventDefault()}
  {onkeydown}
  {onkeyup}
  onblur={() => stopHold.end()}
>
  <svg
    class="absolute inset-0 -rotate-90"
    viewBox="0 0 48 48"
    aria-hidden="true"
  >
    <circle
      cx="24"
      cy="24"
      r={R}
      fill="none"
      stroke="var(--line)"
      stroke-width="1.5"
    />
    <circle
      cx="24"
      cy="24"
      r={R}
      fill="none"
      stroke="var(--focus)"
      stroke-width="3"
      stroke-linecap="round"
      stroke-dasharray={LENGTH}
      stroke-dashoffset={LENGTH * (1 - stopHold.progress)}
    />
  </svg>
  <span class="size-3.5 rounded-[3px] bg-current" aria-hidden="true"></span>
</button>
