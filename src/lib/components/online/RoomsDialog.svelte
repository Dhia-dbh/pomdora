<script lang="ts">
  import { nav } from "$lib/nav.svelte";
  import { account } from "$lib/online/account.svelte";
  import { room } from "$lib/online/room.svelte";
  import { MODES, STATUS_LABELS, type RoomMode } from "$lib/online/rooms";
  import Button from "../Button.svelte";
  import Dialog from "../Dialog.svelte";
  import ModePicture from "./ModePicture.svelte";
  import StatusDot from "./StatusDot.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let name = $state("");
  let mode = $state<RoomMode>("apart");
  let code = $state("");
  let message = $state("");

  const modes = Object.keys(MODES) as RoomMode[];
  const field =
    "rounded-[10px] border-[1.5px] border-line bg-bg px-3 py-2.5 font-semibold focus-ring";

  async function create(): Promise<void> {
    message = await room.create(name.trim(), mode);
  }
  async function join(): Promise<void> {
    message = await room.join(code);
  }
</script>

<Dialog bind:open title={room.current ? room.current.name : "Study rooms"} wide>
  {#if !account.signedIn}
    <p class="text-muted">
      Study rooms are for focusing with friends. Sign in to open or join one.
    </p>
    <div class="mt-4">
      <Button onclick={() => nav.go("account")}>
        Sign in or create an account
      </Button>
    </div>
  {:else if room.current}
    {@const r = room.current}
    <div class="flex items-center gap-4 rounded-[16px] bg-bg p-4">
      <span class="text-focus"><ModePicture mode={r.mode} /></span>
      <div>
        <p class="font-extrabold">{MODES[r.mode].name}</p>
        <p class="text-[0.9rem] text-muted">{MODES[r.mode].about}</p>
        <p class="mt-1 text-[0.9rem] text-muted">
          Invite code: <strong class="tracking-wider text-fg">{r.code}</strong>
          {#if r.mode !== "apart"}· plan {r.plan.focus} · {r.plan.shortBreak} · {r
              .plan.longBreak}{/if}
        </p>
      </div>
    </div>
    <h3 class="mt-5 mb-2 font-extrabold">Here now</h3>
    <ul class="grid gap-1.5">
      {#each room.members as m (m.id)}
        <li class="flex items-center gap-3 rounded-[12px] bg-bg px-3 py-2">
          <StatusDot status={m.status} size={12} />
          <span class="flex-1 font-semibold">
            {m.nickname}{m.id === account.user?.id ? " (you)" : ""}{m.id ===
            r.host
              ? " · host"
              : ""}
          </span>
          <span class="text-[0.88rem] text-muted">
            {STATUS_LABELS[m.status]}
          </span>
        </li>
      {/each}
    </ul>
    <div class="mt-5">
      <Button variant="quiet" onclick={() => room.leave()}>
        Leave the room
      </Button>
    </div>
  {:else}
    <section class="grid gap-3">
      <h3 class="font-extrabold">Open a room</h3>
      <input
        class={field}
        placeholder="A name, like Library"
        maxlength="40"
        bind:value={name}
      />
      <p class="font-semibold">Who controls the clock?</p>
      <div
        class="grid grid-cols-2 gap-2"
        role="radiogroup"
        aria-label="Room mode"
      >
        {#each modes as m (m)}
          <button
            type="button"
            role="radio"
            aria-checked={mode === m}
            class="flex cursor-pointer flex-col items-center gap-1.5 rounded-[14px] border-2 border-transparent bg-bg p-3 text-center focus-ring aria-checked:border-focus"
            onclick={() => (mode = m)}
          >
            <span class={mode === m ? "text-focus" : "text-muted"}>
              <ModePicture mode={m} />
            </span>
            <span class="font-extrabold">{MODES[m].name}</span>
            <span class="text-[0.82rem] text-muted">{MODES[m].about}</span>
          </button>
        {/each}
      </div>
      <Button disabled={!name.trim()} onclick={create}>Open the room</Button>
    </section>
    <section class="mt-6 grid gap-2">
      <h3 class="font-extrabold">Join with a code</h3>
      <div class="flex gap-2">
        <input
          class={[field, "flex-1 uppercase"]}
          placeholder="6 letters and numbers"
          maxlength="6"
          bind:value={code}
        />
        <Button disabled={code.trim().length < 6} onclick={join}>Join</Button>
      </div>
    </section>
  {/if}
  {#if message}<p class="mt-3 font-semibold" role="status">{message}</p>{/if}
</Dialog>
