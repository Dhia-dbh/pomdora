<script lang="ts">
  /** The GitHub mark with a little gold star: "Star on GitHub" at a glance. */
  let { size = 20 }: { size?: number } = $props();

  // GitHub's own mark (Octicons, MIT), on a 16-px grid
  const MARK =
    "M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z";
  const STAR =
    "M12 2.8l2.85 5.8 6.4.93-4.63 4.5 1.1 6.37L12 17.4l-5.72 3 1.1-6.37-4.63-4.5 6.4-.93Z";
</script>

<span class="relative inline-grid shrink-0 place-items-center">
  <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
    <path d={MARK} fill="currentColor" />
  </svg>
  <svg
    class="star absolute -top-1.5 -right-2"
    viewBox="0 0 24 24"
    width={Math.round(size * 0.65)}
    height={Math.round(size * 0.65)}
    aria-hidden="true"
  >
    <path
      d={STAR}
      fill="#ffc940"
      stroke="#9a6400"
      stroke-width="1.6"
      stroke-linejoin="round"
    />
  </svg>
</span>

<style>
  /* The star twinkles when its link is hovered or focused */
  :global(:is(a:hover, a:focus-visible)) .star {
    animation: twinkle 0.6s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  @keyframes twinkle {
    40% {
      rotate: 72deg;
      scale: 1.35;
    }
  }
</style>
