<script lang="ts">
  import SettingsButton from "./SettingsButton.svelte";
  import ThemeToggle from "./ThemeToggle.svelte";
</script>

<header class="mb-8 flex items-center justify-between">
  <p class="text-[1.1rem] font-extrabold">Pomdora</p>
  <div class="flex gap-2">
    <ThemeToggle />
    <SettingsButton />
  </div>
</header>
