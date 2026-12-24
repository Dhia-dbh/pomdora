<script lang="ts">
  import { ONLINE } from "$lib/online/client";
</script>

<!-- Help and support, below the fold -->
<section class="border-t border-line pt-6" aria-labelledby="help">
  <h2 id="help" class="text-[1.05rem] font-extrabold">Help & support</h2>
  <div class="mt-4 grid gap-3 text-muted [&_a]:link [&_strong]:text-fg">
    <p>
      <strong>Keyboard:</strong> <kbd>Space</kbd> starts or pauses,
      <kbd>B</kbd> takes a break on the Adaptive plan, hold <kbd>R</kbd> for 3 seconds
      to stop.
    </p>
    <p>
      <strong>Your data stays yours.</strong> Your sessions, coins and settings
      are saved on this device only{ONLINE
        ? ", unless you sign in to back them up"
        : ""}.
    </p>
    <p>
      <strong>Closed the tab by accident?</strong> Your focus time is kept: open Pomdora
      again to resume the session, or save it as it is.
    </p>
    <p>
      <strong>Too much movement?</strong> Settings → Look → Animations → Calm turns
      it off. The companion can be hidden there too.
    </p>
    <p>
      <strong>Something not working, or an idea?</strong>
      <a href="https://github.com/Dhia-dbh/pomdora/issues">
        Tell us on GitHub
      </a>.
    </p>
  </div>
</section>
