// ==========================================================
// boards.ts: leaderboards and groups, from the server.
// Days are UTC days, so everyone shares the same board.
// ==========================================================
import { supabase } from "./client";

export interface BoardRow {
  rank: number;
  user_id: string;
  nickname: string;
  minutes: number;
  is_me: boolean;
}

export interface Group {
  id: string;
  name: string;
  is_public: boolean;
  invite_code: string;
}

/** Throws the server's message, so the UI can show it. */
async function call<T>(
  fn: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const sb = await supabase();
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const dailyBoard = () => call<BoardRow[]>("daily_leaderboard");
export const groupBoard = (gid: string) =>
  call<BoardRow[]>("group_leaderboard", { gid });
export const publicGroups = () =>
  call<{ id: string; name: string; members: number }[]>("public_groups");
export const createGroup = (name: string, isPublic: boolean) =>
  call<Group>("create_group", { name, is_public: isPublic });
export const joinGroup = (code: string) => call<Group>("join_group", { code });
export const joinPublicGroup = (gid: string) =>
  call<Group>("join_group", { gid });

/** The groups you're in. */
export async function myGroups(): Promise<Group[]> {
  const sb = await supabase();
  const { data: user } = await sb.auth.getUser();
  if (!user.user) return [];
  const { data, error } = await sb
    .from("group_members")
    .select("groups(id, name, is_public, invite_code)")
    .eq("user_id", user.user.id);
  if (error) throw new Error(error.message);
  return (data as unknown as { groups: Group }[]).map((m) => m.groups);
}

export async function leaveGroup(gid: string): Promise<void> {
  const sb = await supabase();
  const { data: user } = await sb.auth.getUser();
  if (!user.user) return;
  await sb
    .from("group_members")
    .delete()
    .eq("group_id", gid)
    .eq("user_id", user.user.id);
}

/** Milliseconds until the boards start a new day (00:00 UTC). */
export function untilReset(now = Date.now()): number {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  return next.getTime() - now;
}

/**
 * How your place changed since you last looked today: positive means you
 * moved up. Ranks are remembered per board and per UTC day.
 */
export function placesGained(
  board: string,
  rank: number,
  store: Storage | null = globalThis.localStorage ?? null,
): number {
  const key = `pomdora:rank:${board}`;
  const day = new Date().toISOString().slice(0, 10);
  let before: { day: string; rank: number } | null = null;
  try {
    before = JSON.parse(store?.getItem(key) ?? "null");
    store?.setItem(key, JSON.stringify({ day, rank }));
  } catch {
    // storage blocked: no comparison this time
  }
  return before && before.day === day ? before.rank - rank : 0;
}
