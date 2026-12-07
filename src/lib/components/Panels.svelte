<script lang="ts">
  import { nav } from "$lib/nav.svelte";
  import CalendarDialog from "./calendar/CalendarDialog.svelte";
  import AccountDialog from "./online/AccountDialog.svelte";
  import BoardsDialog from "./online/BoardsDialog.svelte";
  import RoomsDialog from "./online/RoomsDialog.svelte";
  import SettingsDialog from "./SettingsDialog.svelte";
  import ShopDialog from "./shop/ShopDialog.svelte";
  import SoundsDialog from "./SoundsDialog.svelte";
</script>

<!-- Every panel the sidebar can open, each bound to `nav.open` -->
<CalendarDialog
  bind:open={() => nav.isOpen("history"), (o) => nav.setOpen("history", o)}
/>
<ShopDialog
  bind:open={() => nav.isOpen("shop"), (o) => nav.setOpen("shop", o)}
/>
<RoomsDialog
  bind:open={() => nav.isOpen("rooms"), (o) => nav.setOpen("rooms", o)}
/>
<BoardsDialog
  bind:open={() => nav.isOpen("boards"), (o) => nav.setOpen("boards", o)}
/>
<AccountDialog
  bind:open={() => nav.isOpen("account"), (o) => nav.setOpen("account", o)}
/>
{#if import.meta.env.DEV}
  <!-- Admin tools, on the local dev server only (never in the built site) -->
  {#await import("$lib/dev/AdminDialog.svelte") then { default: AdminDialog }}
    <AdminDialog
      bind:open={() => nav.isOpen("admin"), (o) => nav.setOpen("admin", o)}
    />
  {/await}
{/if}
<SoundsDialog
  bind:open={() => nav.isOpen("sounds"), (o) => nav.setOpen("sounds", o)}
/>
<SettingsDialog
  bind:open={() => nav.isOpen("settings"), (o) => nav.setOpen("settings", o)}
/>
