<script lang="ts">
  import { formatMinutes } from "$lib/format";
  import { nav } from "$lib/nav.svelte";
  import { account } from "$lib/online/account.svelte";
  import {
    createGroup,
    dailyBoard,
    groupBoard,
    joinGroup,
    joinPublicGroup,
    leaveGroup,
    myGroups,
    placesGained,
    publicGroups,
    untilReset,
    type BoardRow,
    type Group,
  } from "$lib/online/boards";
  import { toasts } from "$lib/notify.svelte";
  import Button from "../Button.svelte";
  import Dialog from "../Dialog.svelte";
  import Switch from "../Switch.svelte";
  import BoardList from "./BoardList.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  /** "everyone", a group id, or "groups" (create, join, discover). */
  let tab = $state("everyone");
  let rows = $state<BoardRow[]>([]);
  let groups = $state<Group[]>([]);
  let discover = $state<{ id: string; name: string; members: number }[]>([]);
  let message = $state("");
  let loading = $state(false);
  let gained = $state(0);

  let newName = $state("");
  let newPublic = $state(false);
  let code = $state("");

  const me = $derived(rows.find((r) => r.is_me));
  const group = $derived(groups.find((g) => g.id === tab));

  async function load(): Promise<void> {
    if (!account.signedIn) return;
    loading = true;
    message = "";
    try {
      groups = await myGroups();
      if (tab === "groups") {
        discover = await publicGroups();
      } else {
        rows = tab === "everyone" ? await dailyBoard() : await groupBoard(tab);
        const mine = rows.find((r) => r.is_me);
        gained = mine ? placesGained(tab, mine.rank) : 0;
      }
    } catch (error) {
      message = (error as Error).message;
    }
    loading = false;
  }

  // Load when opened, and whenever the tab changes
  $effect(() => {
    void tab;
    if (open) void load();
  });

  async function act(job: () => Promise<Group>, done: string): Promise<void> {
    try {
      const g = await job();
      toasts.show(done.replace("{name}", g.name));
      tab = g.id;
      newName = code = "";
    } catch (error) {
      message = (error as Error).message;
    }
  }

  async function leave(g: Group): Promise<void> {
    await leaveGroup(g.id);
    tab = "everyone";
  }

  const tabButton =
    "min-h-9 shrink-0 cursor-pointer rounded-full px-3.5 text-[0.88rem] font-bold text-muted focus-ring hover:text-fg aria-selected:bg-focus aria-selected:text-on-color";
  const field =
    "rounded-[10px] border-[1.5px] border-line bg-bg px-3 py-2.5 font-semibold focus-ring";
</script>

<Dialog bind:open title="Leaderboards" wide>
  {#if !account.signedIn}
    <p class="text-muted">
      Boards are where friends cheer each other on. Sign in to join them; your
      sessions stay private, only your nickname and today's minutes are shown.
    </p>
    <div class="mt-4">
      <Button onclick={() => nav.go("account")}>
        Sign in or create an account
      </Button>
    </div>
  {:else}
    <div
      class="flex gap-1.5 overflow-x-auto pb-2"
      role="tablist"
      aria-label="Boards"
    >
      <button
        type="button"
        role="tab"
        class={tabButton}
        aria-selected={tab === "everyone"}
        onclick={() => (tab = "everyone")}
      >
        Everyone
      </button>
      {#each groups as g (g.id)}
        <button
          type="button"
          role="tab"
          class={tabButton}
          aria-selected={tab === g.id}
          onclick={() => (tab = g.id)}
        >
          {g.name}
        </button>
      {/each}
      <button
        type="button"
        role="tab"
        class={tabButton}
        aria-selected={tab === "groups"}
        onclick={() => (tab = "groups")}
      >
        + Groups
      </button>
    </div>

    {#if tab === "groups"}
      <section class="mt-2 grid gap-3 rounded-[16px] bg-bg p-4">
        <h3 class="font-extrabold">Start a group</h3>
        <input
          class={field}
          placeholder="A name, like Study buddies"
          maxlength="40"
          bind:value={newName}
        />
        <Switch
          bind:checked={newPublic}
          hint="Anyone can find and join it. Otherwise, only people with its code can."
        >
          List it publicly
        </Switch>
        <Button
          disabled={!newName.trim()}
          onclick={() =>
            act(
              () => createGroup(newName, newPublic),
              "{name} is ready. Share its code! 🎉",
            )}
        >
          Create
        </Button>
      </section>
      <section class="mt-3 grid gap-3 rounded-[16px] bg-bg p-4">
        <h3 class="font-extrabold">Join with a code</h3>
        <div class="flex gap-2">
          <input
            class={[field, "flex-1 uppercase"]}
            placeholder="8 letters and numbers"
            maxlength="8"
            bind:value={code}
          />
          <Button
            disabled={code.trim().length < 8}
            onclick={() => act(() => joinGroup(code), "Welcome to {name}! 👋")}
          >
            Join
          </Button>
        </div>
      </section>
      {#if discover.length > 0}
        <h3 class="mt-5 mb-2 font-extrabold">Public groups</h3>
        <ul class="grid gap-1.5">
          {#each discover as g (g.id)}
            <li
              class="flex items-center justify-between gap-3 rounded-[12px] bg-bg px-3 py-2"
            >
              <span class="font-semibold">
                {g.name}
                <span class="text-muted">
                  · {g.members}
                  {g.members === 1 ? "member" : "members"}
                </span>
              </span>
              {#if groups.some((mine) => mine.id === g.id)}
                <span class="text-[0.88rem] text-muted">Joined ✓</span>
              {:else}
                <Button
                  variant="quiet"
                  onclick={() =>
                    act(() => joinPublicGroup(g.id), "Welcome to {name}! 👋")}
                >
                  Join
                </Button>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    {:else}
      <!-- Your own progress first, then the board -->
      <div class="mb-3 rounded-[16px] bg-bg p-4" aria-live="polite">
        {#if me && me.minutes > 0}
          <p class="text-[1.1rem] font-extrabold">
            #{me.rank} today · {formatMinutes(me.minutes)}
            {#if gained > 0}<span class="text-break">
                · up {gained}
                {gained === 1 ? "place" : "places"} since earlier! 🌱
              </span>{/if}
          </p>
        {:else}
          <p class="font-extrabold">
            Every minute counts: your first session today puts you on the board.
            🌱
          </p>
        {/if}
        <p class="mt-1 text-[0.88rem] text-muted">
          The day starts fresh for everyone at 00:00 UTC, in {formatMinutes(
            Math.ceil(untilReset() / 60_000),
          )}.
        </p>
        {#if group}
          <p class="mt-2 text-[0.88rem] text-muted">
            Invite code: <strong class="tracking-wider text-fg">
              {group.invite_code}
            </strong>
            {group.is_public
              ? "· listed publicly"
              : "· only people with the code can join"}
            ·
            <button
              type="button"
              class="cursor-pointer link"
              onclick={() => leave(group)}
            >
              leave
            </button>
          </p>
        {/if}
      </div>
      {#if rows.length > 0}
        <BoardList {rows} />
      {:else if !loading}
        <p class="text-muted">No one has focused yet today. Be the first! ✨</p>
      {/if}
    {/if}
    {#if message}<p class="mt-3 font-semibold" role="status">{message}</p>{/if}
  {/if}
</Dialog>
