<script lang="ts">
  /** A gold coin. It spins once whenever `spin` changes (after the first). */
  let { size = 18, spin = 0 }: { size?: number; spin?: number } = $props();
</script>

{#key spin}
  <svg
    class={["inline-block shrink-0", spin > 0 && "spin"]}
    viewBox="0 0 24 24"
    width={size}
    height={size}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="10" fill="#e2a91c" />
    <circle
      cx="12"
      cy="12"
      r="10"
      fill="none"
      stroke="#9a6b00"
      stroke-width="1.6"
    />
    <circle
      cx="12"
      cy="12"
      r="6.6"
      fill="none"
      stroke="#fff1b8"
      stroke-width="1.4"
      opacity="0.8"
    />
    <path
      d="M12 8.2v7.6"
      stroke="#9a6b00"
      stroke-width="2"
      stroke-linecap="round"
    />
    <path
      d="M7.4 6.6a7 7 0 0 1 4-1.9"
      stroke="#fff8df"
      stroke-width="1.6"
      stroke-linecap="round"
      fill="none"
    />
  </svg>
{/key}

<style>
  .spin {
    animation: spin 0.7s cubic-bezier(0.22, 1, 0.36, 1);
  }
  @keyframes spin {
    from {
      transform: rotateY(0deg);
    }
    to {
      transform: rotateY(720deg);
    }
  }
</style>
