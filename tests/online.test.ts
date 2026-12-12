// @vitest-environment node
// ==========================================================
// The server's rules, against a local Supabase (`supabase start`).
// Opt-in: npm run test:online
// ==========================================================
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test } from "vitest";

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

/** A brand-new user, signed in. */
async function newUser(nickname?: string): Promise<SupabaseClient> {
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const email = `t-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const { error } = await sb.auth.signUp({
    email,
    password: "correct horse battery",
    options: { data: { nickname } },
  });
  expect(error).toBeNull();
  return sb;
}

const HOUR = 3600_000;
/** A plausible session from yesterday, `n` × 95 minutes after 00:30 UTC. */
function session(n = 0, over: Record<string, unknown> = {}) {
  const day = new Date();
  day.setUTCDate(day.getUTCDate() - 1);
  day.setUTCHours(0, 30, 0, 0);
  const start = day.getTime() + n * 95 * 60_000;
  return {
    id: crypto.randomUUID(),
    started_at: new Date(start).toISOString(),
    ended_at: new Date(start + 25 * 60_000).toISOString(),
    planned_min: 25,
    worked_min: 25,
    pauses: 0,
    outcome: "full",
    ...over,
  };
}

// Set by `npm run test:online`; the tests need a running local server
declare const process: { env: Record<string, string | undefined> };

describe.skipIf(!process.env.ONLINE_TESTS)("server", () => {
  test("a new user gets a profile with their nickname", async () => {
    const sb = await newUser("Sam");
    const me = (await sb.auth.getUser()).data.user;
    const { data } = await sb
      .from("profiles")
      .select("nickname")
      .eq("id", me!.id)
      .single();
    expect(data?.nickname).toBe("Sam");
  });

  test("sessions are private to their owner", async () => {
    const alice = await newUser("Alice");
    const bob = await newUser("Bob");
    expect((await alice.from("sessions").insert(session())).error).toBeNull();
    const { data } = await bob.from("sessions").select("id");
    expect(data).toEqual([]);
  });

  test("uploading the same session twice changes nothing", async () => {
    const sb = await newUser();
    const s = session();
    for (let i = 0; i < 2; i++) {
      const { error } = await sb
        .from("sessions")
        .upsert(s, { onConflict: "id", ignoreDuplicates: true });
      expect(error).toBeNull();
    }
    const { data } = await sb.from("sessions").select("id");
    expect(data).toHaveLength(1);
  });

  test("implausible sessions are turned down", async () => {
    const sb = await newUser();
    const tooLong = session(0, { worked_min: 120, planned_min: 90 });
    const future = session(0, {
      started_at: new Date(Date.now() + 2 * HOUR).toISOString(),
      ended_at: new Date(Date.now() + 3 * HOUR).toISOString(),
    });
    const tooQuick = session(0, { worked_min: 50, planned_min: 50 }); // 50 min in 25
    for (const bad of [tooLong, future, tooQuick]) {
      expect((await sb.from("sessions").insert(bad)).error).not.toBeNull();
    }
  });

  test("pauses have no limit, in number or in length", async () => {
    const sb = await newUser();
    const s = session(0, { pauses: 12 });
    const paused = {
      ...s,
      ended_at: new Date(Date.parse(s.started_at) + 5 * HOUR).toISOString(),
    };
    expect((await sb.from("sessions").insert(paused)).error).toBeNull();
  });

  test("at most 16 hours of focus in one day", async () => {
    const sb = await newUser();
    const long = (n: number) => {
      const s = session(n);
      return {
        ...s,
        planned_min: 90,
        worked_min: 90,
        ended_at: new Date(
          Date.parse(s.started_at) + 90 * 60_000,
        ).toISOString(),
      };
    };
    for (let n = 0; n < 10; n++) {
      expect((await sb.from("sessions").insert(long(n))).error).toBeNull(); // 15 h
    }
    expect((await sb.from("sessions").insert(long(10))).error).not.toBeNull(); // 16.5 h
  });

  test("you can rename yourself, but no one else", async () => {
    const alice = await newUser("Alice");
    const bob = await newUser("Bob");
    const me = (await alice.auth.getUser()).data.user;
    await bob.from("profiles").update({ nickname: "Hacked" }).eq("id", me!.id);
    const { data } = await alice
      .from("profiles")
      .select("nickname")
      .eq("id", me!.id)
      .single();
    expect(data?.nickname).toBe("Alice");
  });
});

describe.skipIf(!process.env.ONLINE_TESTS)("leaderboards", () => {
  /** A session today (UTC), early in the day, `minutes` long. */
  function today(n: number, minutes: number) {
    const start = new Date();
    start.setUTCHours(0, 5 + n * 100, 0, 0);
    if (start.getTime() + minutes * 60_000 > Date.now())
      start.setTime(Date.now() - minutes * 60_000 - 60_000);
    return {
      ...session(),
      started_at: start.toISOString(),
      ended_at: new Date(start.getTime() + minutes * 60_000).toISOString(),
      planned_min: minutes,
      worked_min: minutes,
    };
  }

  test("the daily board ranks everyone by today's minutes, and marks you", async () => {
    const a = await newUser("Ada");
    const b = await newUser("Ben");
    await a.from("sessions").insert(today(0, 50));
    await b.from("sessions").insert(today(0, 25));
    await b.from("sessions").insert(session()); // yesterday: doesn't count
    const { data, error } = await b.rpc("daily_leaderboard");
    expect(error).toBeNull();
    const mine = data.find((r: { is_me: boolean }) => r.is_me);
    expect(mine).toMatchObject({ nickname: "Ben", minutes: 25 });
    const ada = data.find(
      (r: { nickname: string; minutes: number }) =>
        r.nickname === "Ada" && r.minutes === 50,
    );
    expect(ada.rank).toBeLessThan(mine.rank);
  });

  test("groups: create, share the code, join, and see each other", async () => {
    const owner = await newUser("Owner");
    const friend = await newUser("Friend");
    const stranger = await newUser("Stranger");
    const { data: group, error } = await owner.rpc("create_group", {
      name: "Study buddies",
    });
    expect(error).toBeNull();
    expect(group.invite_code).toMatch(/^[0-9A-F]{8}$/);

    // A private group is invisible to people who aren't in it
    expect(
      (await stranger.from("groups").select("id").eq("id", group.id)).data,
    ).toEqual([]);
    expect(
      (await stranger.rpc("join_group", { gid: group.id })).error,
    ).not.toBeNull();

    // The code gets you in
    expect(
      (
        await friend.rpc("join_group", {
          code: group.invite_code.toLowerCase(),
        })
      ).error,
    ).toBeNull();
    await friend.from("sessions").insert(today(1, 30));
    const { data: board } = await owner.rpc("group_leaderboard", {
      gid: group.id,
    });
    expect(
      board.map((r: { nickname: string; minutes: number }) => [
        r.nickname,
        r.minutes,
      ]),
    ).toEqual([
      ["Friend", 30],
      ["Owner", 0],
    ]);

    // And outsiders can't read it
    expect(
      (await stranger.rpc("group_leaderboard", { gid: group.id })).data,
    ).toEqual([]);
  });

  test("public groups can be found and joined without a code", async () => {
    const owner = await newUser("Host");
    const visitor = await newUser("Visitor");
    const { data: group } = await owner.rpc("create_group", {
      name: "Night owls",
      is_public: true,
    });
    const { data: found } = await visitor.rpc("public_groups");
    expect(found.some((g: { id: string }) => g.id === group.id)).toBe(true);
    expect(
      (await visitor.rpc("join_group", { gid: group.id })).error,
    ).toBeNull();
  });
});

describe.skipIf(!process.env.ONLINE_TESTS)("study rooms", () => {
  const plan = { focus: 25, shortBreak: 5, longBreak: 15, longEvery: 4 };
  const state = { phase: "focus", endTime: Date.now() + 25 * 60_000 };

  async function room(mode: string) {
    const host = await newUser("Host");
    const guest = await newUser("Guest");
    const { data: r, error } = await host.rpc("create_room", {
      name: "Library",
      mode,
      plan,
    });
    expect(error).toBeNull();
    expect(
      (await guest.rpc("join_room", { code: r.code.toLowerCase() })).error,
    ).toBeNull();
    return { host, guest, r };
  }

  test("together, apart: no shared timer at all", async () => {
    const { host, r } = await room("apart");
    const { error } = await host.rpc("set_room_timer", {
      rid: r.id,
      timer: state,
    });
    expect(error?.message).toMatch(/own timer/);
  });

  test("host leads: only the host sets the timer", async () => {
    const { host, guest, r } = await room("host");
    expect(
      (await guest.rpc("set_room_timer", { rid: r.id, timer: state })).error
        ?.message,
    ).toMatch(/Only the host/);
    expect(
      (await host.rpc("set_room_timer", { rid: r.id, timer: state })).error,
    ).toBeNull();
    const { data } = await guest
      .from("rooms")
      .select("timer")
      .eq("id", r.id)
      .single();
    expect(data?.timer).toMatchObject({ phase: "focus" });
  });

  test("anyone can: every member sets the timer, outsiders can't", async () => {
    const { guest, r } = await room("anyone");
    expect(
      (await guest.rpc("set_room_timer", { rid: r.id, timer: state })).error,
    ).toBeNull();
    const outsider = await newUser();
    expect(
      (await outsider.rpc("set_room_timer", { rid: r.id, timer: state })).error,
    ).not.toBeNull();
    expect(
      (await outsider.from("rooms").select("id").eq("id", r.id)).data,
    ).toEqual([]);
  });

  test("vote: a change needs a majority, and each vote is used once", async () => {
    const { host, guest, r } = await room("vote");
    expect(
      (await host.rpc("set_room_timer", { rid: r.id, timer: state })).error
        ?.message,
    ).toMatch(/vote/);

    const { data: p } = await host.rpc("propose", {
      rid: r.id,
      action: "pause",
    });
    expect(p.passed).toBe(false); // 1 of 2 isn't more than half
    expect(
      (
        await host.rpc("set_room_timer", {
          rid: r.id,
          timer: state,
          proposal: p.id,
        })
      ).error,
    ).not.toBeNull();

    const { data: passed } = await guest.rpc("vote", {
      proposal: p.id,
      yes: true,
    });
    expect(passed).toBe(true);
    expect(
      (
        await host.rpc("set_room_timer", {
          rid: r.id,
          timer: state,
          proposal: p.id,
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await host.rpc("set_room_timer", {
          rid: r.id,
          timer: state,
          proposal: p.id,
        })
      ).error,
    ).not.toBeNull();
  });
});
