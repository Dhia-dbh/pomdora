<script lang="ts">
  import { FINISH_BONUS, FIRST_OF_DAY_BONUS, PRICES } from "$lib/coins";
  import { BOXES, HATS, type BoxId, type HatId } from "$lib/companion";
  import { FLAVOURS, WHOLE, cursorSvg, type Flavour } from "$lib/cursor";
  import { cursor } from "$lib/cursor.svelte";
  import { inventory } from "$lib/inventory.svelte";
  import { toasts } from "$lib/notify.svelte";
  import { settings } from "$lib/settings.svelte";
  import { MAX_FREEZES } from "$lib/streak";
  import { streak } from "$lib/streak.svelte";
  import { THEMES, theme, type ThemeId } from "$lib/themes.svelte";
  import { wallet } from "$lib/wallet.svelte";
  import Button from "../Button.svelte";
  import Coin from "../Coin.svelte";
  import Dialog from "../Dialog.svelte";
  import Icon from "../Icon.svelte";
  import Sprite from "../Sprite.svelte";
  import PatchButton from "./PatchButton.svelte";
  import Price from "./Price.svelte";
  import ShopItem from "./ShopItem.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  const s = $derived(settings.current);

  const themes = (Object.keys(THEMES) as ThemeId[]).filter(
    (id) => THEMES[id].price > 0,
  );
  const flavours = (Object.keys(FLAVOURS) as Flavour[]).filter(
    (id) => FLAVOURS[id].price > 0,
  );
  const hats = Object.keys(HATS) as HatId[];
  const boxes = Object.keys(BOXES) as BoxId[];

  /** Pays and unlocks; the toast is the receipt. */
  function buy(id: string, price: number, name: string): void {
    if (!wallet.spend(price)) return;
    inventory.add(id);
    toasts.show(`${name} unlocked! ✨`);
  }

  function buyFreeze(): void {
    if (streak.freezes >= MAX_FREEZES || !wallet.spend(PRICES.freeze)) return;
    streak.addFreeze();
    toasts.show("A freeze, ready to keep your streak warm. 🧊");
  }

  const section =
    "mt-6 mb-2 text-[0.8rem] font-extrabold tracking-wider text-muted uppercase";
  const grid = "grid grid-cols-2 gap-2 min-[520px]:grid-cols-3";
</script>

<Dialog bind:open title="Shop" wide>
  <div class="flex items-center gap-3 rounded-[16px] bg-bg p-4">
    <Coin size={34} spin={wallet.gains} />
    <div>
      <p class="text-[1.3rem] font-extrabold tabular-nums">
        {wallet.balance} coins
      </p>
      <p class="text-[0.88rem] text-muted">
        1 for every 5 minutes of focus, +{FINISH_BONUS} for each finished session,
        +{FIRST_OF_DAY_BONUS} for the first one of the day, and more for streaks.
      </p>
    </div>
  </div>

  <h3 class={section}>Streak freezes</h3>
  <div
    class="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-bg p-3"
  >
    <p class="flex items-center gap-2 font-semibold">
      <Icon name="snowflake" class="text-ice" />
      {streak.freezes} of {MAX_FREEZES}: each one covers a missed day.
    </p>
    <div class="flex items-center gap-3">
      {#if streak.freezes < MAX_FREEZES}
        <div class="flex flex-col items-end">
          <Price price={PRICES.freeze} />
        </div>
      {/if}
      <Button
        variant="quiet"
        aria-label="Buy a streak freeze for {PRICES.freeze} coins"
        disabled={streak.freezes >= MAX_FREEZES ||
          wallet.balance < PRICES.freeze}
        onclick={buyFreeze}
      >
        {streak.freezes >= MAX_FREEZES ? "Hands full" : "Buy"}
      </Button>
    </div>
  </div>
  <p class="mt-2 text-[0.88rem] text-muted">
    <strong class="text-fg">Good enough pass</strong> ({PRICES.pass} coins): in the
    last 20% of a session, a "Good enough" button lets you finish early. It counts
    as a finished session.
  </p>

  <h3 class={section}>Your companion</h3>
  <div class={grid}>
    {#each hats as id (id)}
      {@const hat = HATS[id]}
      <ShopItem
        name={hat.name}
        price={hat.price}
        owned={inventory.owns(`hat:${id}`)}
        inUse={s.companionHat === id}
        useLabel="Wear it"
        onbuy={() => buy(`hat:${id}`, hat.price, hat.name)}
        onuse={() => (s.companionHat = id)}
      >
        {#snippet preview()}
          <Sprite tag="sit" still scale={2} hat={id} box={s.companionBox} />
        {/snippet}
      </ShopItem>
    {/each}
    {#each boxes as id (id)}
      {@const box = BOXES[id]}
      <ShopItem
        name={box.name}
        price={box.price}
        owned={box.price === 0 || inventory.owns(`box:${id}`)}
        inUse={s.companionBox === id}
        onbuy={() => buy(`box:${id}`, box.price, box.name)}
        onuse={() => (s.companionBox = id)}
      >
        {#snippet preview()}
          <Sprite tag="box" still scale={2} box={id} />
        {/snippet}
      </ShopItem>
    {/each}
  </div>
  {#if s.companionHat}
    <button
      type="button"
      class="mt-2 cursor-pointer text-[0.88rem] link"
      onclick={() => (s.companionHat = "")}
    >
      Take the hat off
    </button>
  {/if}

  <h3 class={section}>Themes</h3>
  <div class={grid}>
    {#each themes as id (id)}
      {@const t = THEMES[id]}
      <ShopItem
        name={t.name}
        price={t.price}
        owned={theme.unlocked(id)}
        inUse={theme.current === id}
        onbuy={() => buy(`theme:${id}`, t.price, `The ${t.name} theme`)}
        onuse={() => theme.set(id)}
      >
        {#snippet preview()}
          <div
            data-theme={id}
            class="flex h-12 items-center gap-1.5 rounded-[9px] bg-bg px-3"
          >
            <span class="size-3 rounded-full bg-focus"></span>
            <span class="size-3 rounded-full bg-break"></span>
            <span class="size-3 rounded-full bg-extra"></span>
            <span class="size-3 rounded-full bg-ice"></span>
          </div>
        {/snippet}
      </ShopItem>
    {/each}
  </div>

  <h3 class={section}>Cursor flavours</h3>
  <div
    class="mb-2 flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-bg p-3"
  >
    <p class="flex items-center gap-2 font-semibold">
      <Icon name="bandage" class="text-focus" />
      {cursor.bitten
        ? "Bitten? A patch heals it right away."
        : "Your cursor is whole. A patch heals a bite right away."}
    </p>
    <PatchButton />
  </div>
  <div class={grid}>
    {#each flavours as id (id)}
      {@const f = FLAVOURS[id]}
      <ShopItem
        name={f.name}
        price={f.price}
        owned={inventory.owns(`cursor:${id}`)}
        inUse={s.cursor === id && !s.systemCursor}
        onbuy={() => buy(`cursor:${id}`, f.price, `${f.name} cursor`)}
        onuse={() => {
          s.cursor = id;
          s.systemCursor = false;
        }}
      >
        {#snippet preview()}
          <img
            src="data:image/svg+xml,{encodeURIComponent(cursorSvg(id, WHOLE))}"
            alt=""
            width="40"
            height="40"
          />
        {/snippet}
      </ShopItem>
    {/each}
  </div>
</Dialog>
