<script lang="ts" module>
  /** Line icons on a 24-px grid, all drawn with the same 1.8-px stroke. */
  const ICONS = {
    flame:
      "M12 3.5c.9 3.2 5 5.2 5 9.8a5 5 0 0 1-10 0c0-2.1.9-3.7 2.2-4.9.2 1.5.9 2.5 2.1 2.9-.6-2.5-.2-5.3.7-7.8Z",
    snowflake:
      "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.6 12 7l2.4-2.4M9.6 19.4 12 17l2.4 2.4M4.4 10.4 7.6 9.5 6.7 6.3M19.6 13.6l-3.2.9.9 3.2M4.4 13.6l3.2.9-.9 3.2M19.6 10.4l-3.2-.9.9-3.2",
    lock: "M7.5 11V8a4.5 4.5 0 0 1 9 0v3M5.5 11h13v9.5h-13Z",
    check: "M5 12.5l4.5 4.5L19 7.5",
    calendar: "M4.5 6.5h15v13h-15ZM4.5 10.5h15M8.5 4v4M15.5 4v4",
    music:
      "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
    gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 13.4a7 7 0 0 0 0-2.8l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.4-1.4L14 3h-4l-.3 2.3a7 7 0 0 0-2.4 1.4L5 5.7 3 9.1l2 1.5a7 7 0 0 0 0 2.8l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.4 1.4L10 21h4l.3-2.3a7 7 0 0 0 2.4-1.4l2.3 1 2-3.4Z",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5.5M12 7.6v.1",
    menu: "M4 7h16M4 12h16M4 17h16",
    users:
      "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6",
    wrench:
      "M14.5 6.5a4 4 0 0 0 5 5L13 18a2.1 2.1 0 0 1-3-3l6.5-6.5a4 4 0 0 0-2-2ZM6 18l-1.5 1.5",
    door: "M6 20.5V4.5h9.5v16M3.5 20.5h17M15.5 6l3 1v13.5M12.5 12.5v.5",
    trophy:
      "M8 4.5h8v5a4 4 0 0 1-8 0ZM8 6.5H5a3 3 0 0 0 3 3.5M16 6.5h3a3 3 0 0 1-3 3.5M12 13.5V17M8.5 20h7M10 17h4v3h-4Z",
    bag: "M5 8.5h14l-1 11.5H6ZM9 8.5V7a3 3 0 0 1 6 0v1.5",
    star: "M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.85L12 16.9l-5.25 2.75 1-5.85L3.5 9.7l5.9-.9Z",
    bandage:
      "M4.6 14.8 14.8 4.6a3.25 3.25 0 0 1 4.6 4.6L9.2 19.4a3.25 3.25 0 0 1-4.6-4.6ZM11.3 8.1l4.6 4.6M8.1 11.3l4.6 4.6M12 12h.01",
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
