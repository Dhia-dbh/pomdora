// ==========================================================
// client.ts: the connection to the online server (Supabase).
// Without the two environment variables, Pomdora stays fully offline
// and the online parts are hidden. The library loads only when needed.
// ==========================================================
import type { SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** True when this copy of Pomdora has a server to talk to. */
export const ONLINE = Boolean(url && key);

let client: Promise<SupabaseClient> | null = null;

/** The client, loaded on first use. Only call this when ONLINE. */
export function supabase(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url!, key!),
  );
  return client;
}
