<script lang="ts">
  import Dialog from "./Dialog.svelte";
  import SoundSettings from "./SoundSettings.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();
</script>

<Dialog bind:open title="Sounds">
  <SoundSettings />
</Dialog>
