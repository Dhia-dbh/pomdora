<script lang="ts">
  import { nav } from "$lib/nav.svelte";
  import CalendarDialog from "./calendar/CalendarDialog.svelte";
  import SettingsDialog from "./SettingsDialog.svelte";
  import SoundsDialog from "./SoundsDialog.svelte";
</script>

<!-- Every panel the sidebar can open, each bound to `nav.open` -->
<CalendarDialog
  bind:open={() => nav.isOpen("history"), (o) => nav.setOpen("history", o)}
/>
<SoundsDialog
  bind:open={() => nav.isOpen("sounds"), (o) => nav.setOpen("sounds", o)}
/>
<SettingsDialog
  bind:open={() => nav.isOpen("settings"), (o) => nav.setOpen("settings", o)}
/>
