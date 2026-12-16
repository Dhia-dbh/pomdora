# Pomdora online: setting up the server

Pomdora works fully offline. Accounts, leaderboards and study rooms need a
[Supabase](https://supabase.com) project. Without one, those parts stay hidden.

## Run it locally

```bash
supabase start        # Docker; Pomdora uses ports 55320–55329
cp .env.example .env.local
# fill in the URL and publishable key that `supabase start` prints
npm run dev
npm run test:online   # the server's rules, against the local database
```

`supabase/config.toml` uses its own ports (553xx), so it can run next to other
local Supabase projects. Studio, storage, edge functions and analytics are
switched off: Pomdora doesn't need them.

## Production

1. Create a project on supabase.com.
2. Apply the database: `supabase link --project-ref <ref>` then `supabase db push`.
3. **Authentication → URL configuration:** set the site URL to where Pomdora is
   hosted (for example `https://dhia-dbh.github.io/pomdora/`), and add it to the
   redirect URLs.
4. **Google sign-in:** create an OAuth client in Google Cloud (type "Web
   application") with the redirect URI
   `https://<ref>.supabase.co/auth/v1/callback`, then paste its ID and secret in
   **Authentication → Providers → Google**.
5. Build with the two variables set (on Vercel: Settings → Environment
   Variables; for GitHub Pages, as repository secrets used by the build step):

   ```bash
   SUPABASE_URL=https://<ref>.supabase.co
   SUPABASE_ANON_KEY=<the project's publishable key>
   ```

The publishable key is meant to be public. Row-level security protects the data:
everyone can read only their own sessions, and only nicknames are visible to other
signed-in users.

## What the server checks

A timer in the browser can't be made cheat-proof. The server only keeps sessions
that are plausible (see `supabase/migrations/`):

- 1–90 minutes worked, and no more than the time between start and end allows
- nothing that ends in the future
- at most 16 hours of focus per user per UTC day

Sessions it turns down stay on the device and still count locally.

## Study rooms

The room's creator picks how the clock is controlled:

| Mode            | Who controls the timer                                            |
| --------------- | ----------------------------------------------------------------- |
| Together, apart | No shared timer: everyone runs their own, and statuses are shared |
| Host leads      | Only the host                                                     |
| Anyone can      | Any member                                                        |
| Vote            | A change needs more than half of the members to agree within 15 s |

- **Statuses** travel by Realtime presence and are never stored: studying, paused,
  short break, long break, or resting.
- **The shared timer** is a snapshot on the room row. `set_room_timer()` checks the
  mode before writing it. In vote rooms it needs a passed proposal, and each passed
  proposal can be used once.
- **Everyone keeps their own history:** when the room's session ends, each member's
  app saves it as their own session.
- `rooms`, `room_proposals` and `room_votes` are in the `supabase_realtime`
  publication, so changes reach members live. Row-level security still applies.
