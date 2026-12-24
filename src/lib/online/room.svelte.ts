// ==========================================================
// room.svelte.ts: the study room you're in, live.
// Statuses travel by Realtime presence. In shared modes, the room's
// timer is a snapshot on the room row: actions go through the room
// (only the host, anyone, or after a vote) and everyone follows it.
// ==========================================================
import type { RealtimeChannel } from "@supabase/supabase-js";
import { toasts } from "../notify.svelte";
import { BUILT_IN_PLANS, plans } from "../plans.svelte";
import { settings } from "../settings.svelte";
import { timer } from "../timer.svelte";
import { account } from "./account.svelte";
import { supabase } from "./client";
import {
  MODES,
  ROOM_KEY,
  savedRoom,
  statusOf,
  type RoomMode,
  type RoomRow,
  type Status,
} from "./rooms";

/** A room shares one countdown: a room made from Free gets Classic. */
const CLASSIC = BUILT_IN_PLANS.find((p) => p.id === "classic")!;

export interface Member {
  id: string;
  nickname: string;
  status: Status;
}

interface Proposal {
  id: string;
  user_id: string;
  action: string;
  expires_at: string;
  passed: boolean;
}

class Room {
  current = $state<RoomRow | null>(null);
  members = $state<Member[]>([]);
  /** A vote someone else asked for, waiting for your answer. */
  ballot = $state<(Proposal & { by: string }) | null>(null);
  #channel: RealtimeChannel | null = null;
  /** Your own proposal, and what to do once it passes. */
  #pending: { id: string; run: () => void; timeout: number } | null = null;

  get shared(): boolean {
    return !!this.current && this.current.mode !== "apart";
  }
  get isHost(): boolean {
    return this.current?.host === account.user?.id;
  }
  /** False when this room's mode doesn't let you touch the timer. */
  get canControl(): boolean {
    return !this.current || this.current.mode !== "host" || this.isHost;
  }
  get myStatus(): Status {
    return statusOf(timer.phase, timer.breakKind);
  }

  async create(name: string, mode: RoomMode): Promise<string> {
    const base = plans.current.free ? CLASSIC : plans.current;
    const { focus, shortBreak, longBreak, longEvery } = base;
    const sb = await supabase();
    const { data, error } = await sb.rpc("create_room", {
      name,
      mode,
      plan: { focus, shortBreak, longBreak, longEvery },
    });
    if (error) return error.message;
    await this.#enter(data as RoomRow);
    return "";
  }

  async join(code: string): Promise<string> {
    const sb = await supabase();
    const { data, error } = await sb.rpc("join_room", { code });
    if (error) return error.message;
    await this.#enter(data as RoomRow);
    return "";
  }

  async leave(): Promise<void> {
    const id = this.current?.id;
    const user = account.user?.id;
    await this.#exit();
    if (!id || !user) return;
    const sb = await supabase();
    await sb
      .from("room_members")
      .delete()
      .eq("room_id", id)
      .eq("user_id", user);
  }

  /** Back into the room you were in, after a reload. */
  async rejoin(): Promise<void> {
    const id = savedRoom();
    if (!id || !account.signedIn || this.current) return;
    const sb = await supabase();
    const { data } = await sb
      .from("rooms")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (data) await this.#enter(data as RoomRow);
    else {
      localStorage.removeItem(ROOM_KEY);
      timer.roomGone();
    }
  }

  /** Tells the room what you're doing (called when it changes). */
  async announce(): Promise<void> {
    await this.#channel?.track({
      nickname: settings.current.nickname || "Focus friend",
      status: this.myStatus,
    });
  }

  async vote(yes: boolean): Promise<void> {
    const ballot = this.ballot;
    this.ballot = null;
    if (!ballot) return;
    const sb = await supabase();
    const { error } = await sb.rpc("vote", { proposal: ballot.id, yes });
    if (error) toasts.show(error.message);
  }

  async #enter(r: RoomRow): Promise<void> {
    await this.#exit();
    this.current = r;
    localStorage.setItem(ROOM_KEY, r.id);
    const sb = await supabase();
    const me = account.user!.id;
    const channel = sb.channel(`room:${r.id}`, {
      config: { presence: { key: me } },
    });
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{
          nickname: string;
          status: Status;
        }>();
        this.members = Object.entries(state).map(([id, [latest]]) => ({
          id,
          nickname: latest.nickname,
          status: latest.status,
        }));
      })
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "rooms",
          filter: `id=eq.${r.id}`,
        },
        ({ new: row }) => {
          this.current = row as RoomRow;
          if (this.shared && this.current.timer)
            timer.restore(this.current.timer);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "room_proposals",
          filter: `room_id=eq.${r.id}`,
        },
        ({ new: p }) => this.#onProposal(p as Proposal),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void this.announce();
      });
    this.#channel = channel;

    if (this.shared) {
      timer.planOverride = { id: "room", name: r.name, ...r.plan };
      timer.gate = (action, run) => void this.#gate(action, run);
      if (r.timer) timer.restore(r.timer);
      else timer.roomGone();
    }
    toasts.show(`You're in ${r.name}: ${MODES[r.mode].name.toLowerCase()}. 👋`);
  }

  async #exit(): Promise<void> {
    if (this.#channel) {
      const sb = await supabase();
      await sb.removeChannel(this.#channel);
    }
    this.#channel = null;
    this.current = null;
    this.members = [];
    this.ballot = null;
    timer.gate = null;
    timer.planOverride = null;
    localStorage.removeItem(ROOM_KEY);
  }

  /** Every timer action in a shared room comes through here. */
  async #gate(action: string, run: () => void): Promise<void> {
    const r = this.current!;
    if (r.mode === "host" && !this.isHost) {
      toasts.show("Only the host controls this room's timer. 🙂");
      return;
    }
    if (r.mode !== "vote") {
      run();
      return this.#publish();
    }
    const sb = await supabase();
    const { data, error } = await sb.rpc("propose", { rid: r.id, action });
    if (error) return toasts.show(error.message);
    const p = data as Proposal;
    if (p.passed) {
      run(); // a room of one: your vote is the majority
      return this.#publish(p.id);
    }
    toasts.show(`Asked the room to ${action}. Waiting for votes… 🗳️`);
    const timeout = window.setTimeout(() => {
      this.#pending = null;
      toasts.show(`Not enough votes to ${action}. The timer carries on.`);
    }, 15_500);
    this.#pending = { id: p.id, run, timeout };
    // The vote may have passed before we started listening for it
    const { data: now } = await sb
      .from("room_proposals")
      .select("id, user_id, action, expires_at, passed")
      .eq("id", p.id)
      .single();
    if (now?.passed) await this.#onProposal(now as Proposal);
  }

  async #onProposal(p: Proposal): Promise<void> {
    if (this.#pending && p.id === this.#pending.id && p.passed) {
      const { run, timeout } = this.#pending;
      this.#pending = null;
      clearTimeout(timeout);
      run();
      await this.#publish(p.id);
    } else if (
      p.user_id !== account.user?.id &&
      !p.passed &&
      Date.parse(p.expires_at) > Date.now()
    ) {
      const by =
        this.members.find((m) => m.id === p.user_id)?.nickname ?? "Someone";
      this.ballot = { ...p, by };
    } else if (this.ballot?.id === p.id && p.passed) {
      this.ballot = null; // decided without you
    }
  }

  async #publish(proposal?: string): Promise<void> {
    const sb = await supabase();
    const { error } = await sb.rpc("set_room_timer", {
      rid: this.current!.id,
      timer: timer.snapshot(),
      proposal: proposal ?? null,
    });
    if (error) toasts.show(error.message);
  }
}

export const room = new Room();
