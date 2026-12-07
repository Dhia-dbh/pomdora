// ==========================================================
// account.svelte.ts: signing in, and keeping the history in sync.
// Local data always comes first: the account is a backup and a bridge
// to other devices, leaderboards and rooms.
// ==========================================================
import type { User } from "@supabase/supabase-js";
import { history, type SessionRecord } from "../history.svelte";
import { settings } from "../settings.svelte";
import { ONLINE, supabase } from "./client";
import { fromRow, toRow, type SessionRow } from "./rows";

type SyncState = "idle" | "syncing" | "synced" | "error";

/** Sessions are uploaded in batches this big. */
const BATCH = 500;

class Account {
  user = $state<User | null>(null);
  sync = $state<SyncState>("idle");
  /** Sessions the server turned down as implausible (kept on this device). */
  skipped = $state(0);

  get signedIn(): boolean {
    return this.user !== null;
  }

  /** Restores a saved sign-in and starts listening. Safe to call offline. */
  async init(): Promise<void> {
    if (!ONLINE) return;
    const sb = await supabase();
    sb.auth.onAuthStateChange((event, session) => {
      this.user = session?.user ?? null;
      if (event === "SIGNED_IN") void this.syncAll();
    });
    const { data } = await sb.auth.getSession();
    this.user = data.session?.user ?? null;
    if (this.user) {
      // A saved sign-in for an account that no longer exists: let it go
      const { error } = await sb.auth.getUser();
      if (error) {
        await sb.auth.signOut({ scope: "local" });
        this.user = null;
      }
    }
    if (this.user) void this.syncAll();
    // New sessions go up as soon as they're saved
    history.listen((record) => {
      if (this.user) void this.#upload([record]);
    });
  }

  /** Creates an account. Returns a message for the user, or "" when done. */
  async signUp(email: string, password: string): Promise<string> {
    const sb = await supabase();
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { nickname: settings.current.nickname || undefined } },
    });
    if (error) return error.message;
    return data.session
      ? ""
      : "Almost there: check your email to confirm it's you. 📬";
  }

  async signIn(email: string, password: string): Promise<string> {
    const sb = await supabase();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    return error ? error.message : "";
  }

  /** Off to Google, and back here afterwards. */
  async google(): Promise<string> {
    const sb = await supabase();
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: location.origin + location.pathname },
    });
    return error ? error.message : "";
  }

  async signOut(): Promise<void> {
    const sb = await supabase();
    await sb.auth.signOut();
    this.sync = "idle";
  }

  /** Renames the user on the server (their nickname, for others to see). */
  async rename(nickname: string): Promise<void> {
    if (!this.user || !nickname) return;
    const sb = await supabase();
    await sb.from("profiles").update({ nickname }).eq("id", this.user.id);
  }

  /** Uploads every local session, then brings in those from other devices. */
  async syncAll(): Promise<void> {
    if (!this.user) return;
    this.sync = "syncing";
    try {
      this.skipped = 0;
      for (let i = 0; i < history.sessions.length; i += BATCH) {
        await this.#upload(history.sessions.slice(i, i + BATCH));
      }
      const sb = await supabase();
      const { data, error } = await sb
        .from("sessions")
        .select(
          "id, started_at, ended_at, planned_min, worked_min, extra_min, pauses, outcome",
        )
        .order("started_at");
      if (error) throw error;
      history.merge((data as SessionRow[]).map(fromRow));
      if (settings.current.nickname)
        await this.rename(settings.current.nickname);
      this.sync = "synced";
    } catch {
      this.sync = "error";
    }
  }

  /** Uploads sessions; already-uploaded ones are ignored by their id. */
  async #upload(records: SessionRecord[]): Promise<void> {
    const sb = await supabase();
    const rows = records.map(toRow);
    const { error } = await sb
      .from("sessions")
      .upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (!error) return;
    // One implausible session spoils a batch: try them one by one
    for (const row of rows) {
      const one = await sb
        .from("sessions")
        .upsert(row, { onConflict: "id", ignoreDuplicates: true });
      if (one.error) this.skipped++;
    }
  }
}

export const account = new Account();
