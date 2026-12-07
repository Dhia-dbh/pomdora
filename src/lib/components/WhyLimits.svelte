<script lang="ts">
  let { open = $bindable(false) }: { open?: boolean } = $props();
</script>

<details class="mt-8 border-t border-line pt-5" id="why" bind:open>
  <summary
    class="w-fit cursor-pointer rounded-md text-[1.05rem] font-extrabold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-focus"
  >
    Why these limits?
  </summary>
  <div
    class="mt-4 grid max-w-[46rem] gap-[0.85rem] text-muted [&_a]:link [&_strong]:text-fg"
  >
    <p>
      <strong>Fixed breaks beat "I'll stop when I feel like it".</strong>
      Students who took scheduled breaks finished the same work in less time and in
      a better mood than students who decided on their own.
      <a href="https://doi.org/10.1111/bjep.12593">Biwer et al., 2023</a>
    </p>
    <p>
      <strong>But a strict timer can wear you down.</strong>
      Another study found fatigue rose faster with strict Pomodoro breaks than with
      self-chosen ones. That's why there's a small, limited budget of extra time.
      <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12292963/">
        Study on Pomodoro, Flowtime and self-regulated breaks
      </a>
    </p>
    <p>
      <strong>Being interrupted has a cost.</strong>
      People who get interrupted catch up by working faster, but with more stress.
      So you can finish that last step instead of being cut off.
      <a href="https://doi.org/10.1145/1357054.1357072">
        Mark, Gudith and Klocke, 2008
      </a>
    </p>
    <p>
      <strong>
        Short breaks restore energy, and harder work needs longer ones.
      </strong>
      Pauses stay under 10 minutes, and your break grows with the time you actually
      worked.
      <a href="https://doi.org/10.1371/journal.pone.0272460">
        Albulescu et al., 2022
      </a>
    </p>
    <p>
      <strong>90 minutes is the ceiling.</strong>
      Attention seems to rise and fall in cycles of roughly 90 minutes. The evidence
      for this during the day is debated, so here it's only used as a sensible maximum.
      <a href="https://en.wikipedia.org/wiki/Basic_rest%E2%80%93activity_cycle">
        Basic rest–activity cycle
      </a>
    </p>
  </div>
</details>
