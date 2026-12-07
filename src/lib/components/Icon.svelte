<script lang="ts" module>
  /** Line icons on a 24-px grid, all drawn with the same 1.8-px stroke. */
  const ICONS = {
    flame:
      "M12 3.5c.9 3.2 5 5.2 5 9.8a5 5 0 0 1-10 0c0-2.1.9-3.7 2.2-4.9.2 1.5.9 2.5 2.1 2.9-.6-2.5-.2-5.3.7-7.8Z",
    snowflake:
      "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.6 12 7l2.4-2.4M9.6 19.4 12 17l2.4 2.4M4.4 10.4 7.6 9.5 6.7 6.3M19.6 13.6l-3.2.9.9 3.2M4.4 13.6l3.2.9-.9 3.2M19.6 10.4l-3.2-.9.9-3.2",
    lock: "M7.5 11V8a4.5 4.5 0 0 1 9 0v3M5.5 11h13v9.5h-13Z",
    check: "M5 12.5l4.5 4.5L19 7.5",
  } as const;

  export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
  let {
    name,
    size = 18,
    class: className = "",
  }: { name: IconName; size?: number; class?: string } = $props();
</script>

<svg
  viewBox="0 0 24 24"
  width={size}
  height={size}
  class={className}
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={ICONS[name]} />
</svg>
