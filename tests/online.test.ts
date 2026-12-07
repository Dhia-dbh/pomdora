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
    extra_min: 0,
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
