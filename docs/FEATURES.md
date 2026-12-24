# Pomdora: feature spec

Written on 2026-12-07 from the "Features to discuss" list in [STACK.md](STACK.md). Use it as the source for planning and building new features.

## Guiding principles

- **Share positivity.** Everyone has their own pace. The app encourages and never judges: no shaming copy, no "you lost your streak", no comparing your day against a fixed standard. A broken streak is "a fresh start", a short day is still progress.
- **Local first, online later.** Phase 1 runs fully in the browser (nickname only). Phase 2 adds accounts, leaderboards and rooms on a hosted backend. Local data syncs up when the user signs in.
- **Fast and light.** Every sound is generated in the browser, so there are no audio files to download or license. Big pieces load only when they are used.
- **Calm by default.** Every animation has a calm fallback and follows the motion setting.

## Decisions log

| Topic               | Decision                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| Currency            | **Coins**, a spinning gold coin (Mario-style)                                                   |
| Long breaks         | Classic Pomodoro: a long break after every 4th session. Plans are adjustable (§1)               |
| Leaderboard day     | Resets at 00:00 UTC for everyone                                                                |
| Themes              | A few free basics, premium themes in the shop                                                   |
| Ambient sound       | One at a time with a volume slider. A mixer may come later                                      |
| Cursor over buttons | The themed arrow everywhere (no separate hand)                                                  |
| Companion bites     | On returning to the tab while the timer runs, or when the cursor comes too close (§7)           |
| Calendar colours    | Relative to your own best day                                                                   |
| Streak freezes      | Spent automatically, hold at most 2                                                             |
| Paused timer        | The alarm bells freeze over, and the ice shatters on resume                                     |
| Rooms               | All four modes exist, and the room creator picks one from illustrated cards                     |
| Themes and sounds   | Themes change visuals only, not sounds (for now)                                                |
| Sidebar             | All three layouts are built and switchable in settings, so they can be tried before picking one |

## 0. Foundations (needed by several features)

- **Session log.** Every focus session is saved as one record:
  `{ id, start, end, plannedMin, workedMin, pauses, outcome: "full" | "early" | "abandoned" }`.
  - Records live in IndexedDB (`idb-keyval`, about 1 KB). Years of sessions would outgrow localStorage.
  - Today's stats are computed from the log instead of being stored separately.
  - The timer writes a record when a session ends, is finished early or is reset.
- **Interrupted sessions.** The running session is written down every 5 s, on every change, and when the page is hidden, frozen or closed (`checkpoints.ts`), so a closed tab, a crash or a power cut costs a few seconds at most.
  - On return, a window asks: **Resume** (the time away isn't focus), **Finish here** (saved with the focus it had), or, if you kept focusing, count the time away too (offered for up to 4 h, never past the plan's end). Closing the window leaves the session paused.
  - The same question comes when the clock jumped by more than 2 min mid-focus: the computer slept, or the browser hung. On touch devices, and in tabs the browser froze to save power, a stopped page says little about you: time keeps counting, and it only asks after an hour.
  - Saved without asking, with a note: a session that had finished, and one from another day (unless it stopped less than 4 h ago). Under 10 s of focus is let go.
  - A session running in another tab is left alone (each one holds a Web Lock); if that tab closes, the other one asks.
  - In a shared study room, the room's timer decides: back in the same session if it's still on, your minutes saved if not.
- **Settings panel.** All options go in one place (see §12).
- **Motion setting:** Follow system (default) / Reduced / Full.

## 1. Focus plans and long breaks

- A **plan** is a focus length, a short break, a long break, and how many sessions come before the long break.
- Three built-in plans:
  - **Free (the default):** no set length. Focus counts up (the ring sweeps once an hour), and you press **Take a break** (or <kbd>B</kbd>) when you want one. Every end counts as a finished session; the finish bonus and the streak need at least the streak minimum. Study rooms keep fixed plans (a room made from Free uses Classic). Details in Linear ASF-71.
    - **Earned breaks:** a short break is 20% of the session, growing by 2.5 points per hour of focus done today, up to 30%; at least 5 min. Before it starts, it can be made up to 5 min shorter or longer.
    - **Advanced settings** (Settings → Free timer → Advanced, collapsed): efficiency targets (70% / 60%, and when "later" starts: after 2 h of focus), break growth (first break 20%, +2.5 points per hour, up to 30%) and the long break's limits (15–30 min), with a live example and "Reset to defaults". Values are kept consistent (the max share is never below the first, the later target never above the early one).
    - **Going overboard:** before the first free session, a one-time question: "Remind me if I go overboard", with a slider (30 min to 2 h, 90 by default) that shows once it's ticked. Later it's in Settings → Free timer. When focus reaches that time, the alarm plays 3 times, a desktop notification goes out if the tab is hidden, and the alarm bar offers **Take a break** or **Keep going**. The timer keeps counting either way; it fires once per session.
    - **Rounds and long breaks:** a round runs from its first session to the end of a long break. Its efficiency is focus ÷ (focus + short breaks + long break), with a target of 70% for rounds that start in the first 2 h of focus today, 60% after. The long break gets the break time the target still allows, kept between 15 and 30 min. It's offered after 4 sessions, or after 3 when they leave room for a full 30-min one; a short break can be taken instead, and the long one is offered again next time. A new day, or a stop longer than the longest long break, starts a new round.
  - **Classic:** 25 min focus, 5 min break, 15 min long break, every 4th session
  - **Deep:** 50 min focus, 10 min break, 30 min long break, every 4th session
- **Custom plans:** you can add your own combinations (focus 15–90 min in steps of 5, short break 3–30, long break 10–60, long break every 2–8 sessions), rename them and delete them.
- **Breaks follow the plan:** the short break after each session, the long break after every Nth one.
- **Pauses have no limit.** Pause as often and as long as you need; the clock waits and shows how long you've been away.
- **Cycle dots** under the timer show where you are ("session 2 of 4"). The cycle restarts after a long break and on a new day.

## 2. History, streaks and calendar

**Streak**

- A day counts when you finish at least one focus session of at least your _streak minimum_ (a setting, default 25 min).
- Days run from midnight to midnight in your own time zone.
- A 🔥 button with the streak count sits in the top bar.

**Freezes**

- You can hold 0–2. If you miss days, freezes are spent automatically the next time you open the app (one per missed day). The companion tells you: "I kept your streak warm. 🧊"
- If you missed more days than you have freezes, the streak starts fresh and your freezes are kept. The message is kind: "A fresh start. Let's go! 🌱"
- New users start with 1 free freeze.

**Calendar (opens from the 🔥 button)**

- **Month view (default).** Each day is tinted with the focus colour, relative to **your own best day**: your best day is the strongest colour, and other days are lighter in 4 steps. Frozen days show an ice mark, and today has an outline. Arrows move between months.
- **Week view.** 7 columns on a time-of-day axis. Each session is a block from its start to its end, so you can see _when_ you study.
- **Day details (click a day):** total focus time and number of sessions. For each session: start and end time, planned length and pauses. Plus total pauses for the day.
- Copy celebrates what was done ("3 sessions, 1 h 40 min. Nice!"), never what wasn't.

## 3. Visual themes

- `/impeccable` settles the overall palette and look.
- Every theme keeps the colour roles: coral = focus, mint = break, gold = coins, ice blue = paused or frozen.
- Light and dark plus one or two more are free. Premium themes are sold in the shop.
- Themes change visuals only, not sounds.

## 4. Interactivity and motion

**Buttons on water**

- Buttons float as if on a water surface. When the mouse moves near a button (within about 120 px), the button drifts in the direction the mouse is moving, like wind. The drift is bigger when the mouse is fast and close (at most about 6 px plus a slight tilt), and the button eases back.
- Built with `Spring` from `svelte/motion`. Turned off under reduced motion.

**The alarm clock**

- **Idle:** the ring is a plain circle.
- **Focus starts:** two old alarm-clock bells and a hammer pop up on top of the ring with a springy overshoot, then wobble faintly as it ticks.
- **Pause:** frost creeps over the bells and they go still. **Resume:** the ice shatters off in small shards.
- **Phase ends** (focus → done, break → done): the bells shake, the hammer strikes, and sound waves ripple out from the ring.
- **Break:** the bells turn mint.
- **Reset:** the bells sink back into the circle.

**Stopping the alarm**

- **When focus ends,** the alarm rings and the big button offers the plan's break. The break starts when you press it, or by itself if that's switched on.
- While it rings, a bar shows **Stop**.
- How it stops depends on the settings (§12).

**Smaller touches**

- The digits roll like an odometer.
- Stat numbers count up when they change.

## 5. Sounds

All sounds are generated in the browser with the Web Audio API: no files to download, nothing to license, and nothing slows the first page load. (Howler is no longer needed.)

- **Alarms:** soft chime (the current one), classic bell, old twin-bell alarm, siren, digital beep, kitchen-timer ding.
- **Ambient:** white, pink and brown noise, rain, forest, night street, café, heavenly (soft choir pads) and lofi.
- **Behaviour:** ambient sound fades in when focus starts and fades out on pause and when the session ends. "Keep playing during breaks" is a setting.
- One ambient sound at a time with a volume slider.

## 6. Notifications

- **In the app (always on, no permission needed):** small toasts for:
  - session over
  - break over
  - streak saved by a freeze
  - coins earned
- **On the desktop**, shown only when the tab is hidden.
- **Before asking for permission,** a small card explains: _"Pomdora will only notify you when: your focus session ends · your break ends. Nothing else."_ with **Allow** and **Not now**. The browser's permission prompt appears only after Allow.
- Each desktop notification type can be turned off in settings.
- **Quiet places** (libraries, muted devices): a browser can't tell when the device is muted, so Pomdora asks. Turning the alarm volume to 0 shows an offer under the slider; and during a break (never while focusing), a card asks "Somewhere quiet?" with **Yes, use notifications**, **No, I can hear it** and **Not now**. "Not now" waits 3 days, at most 3 times; the other two end the question. **Quiet mode** (also a switch in Settings → Desktop notifications) sends notifications when the window is just behind another one too, silently, and blinks the tab's title while something needs you. If the browser blocks notifications, one line explains how to allow them, and Pomdora doesn't ask again.
- No streak reminders. They would need a push server and would break the promise.

## 7. Pixel-art companion

- The tomato in Pandora's box, as described in `STACK.md`. It gets more depth after v1.
- **It bites the cursor** in two situations:
  - **You come back to the tab during planned focus.** It pops out and chomps: "Caught you! 😄"
  - **The cursor comes too close, between sessions** (before the first one, or after a break ends). Pauses, breaks and the end of a session are yours: no chase there. The companion gives a goofy chase, hopping after the cursor. The **Start button is the safe zone**: if the cursor reaches it, the companion stops, cheers and goes home. If it catches the cursor first, it bites.
- It bites only a whole cursor. When the cursor is already bitten, it licks its lips instead.
- **Healing:** the cursor goes through 4 stages, from bitten to whole. It moves one stage at each quarter of the next focus session, and is whole when the session finishes. Resetting the session keeps the current stage.
- **Flavours:** each cursor flavour (§8) gets its own reaction, such as loves chocolate or makes a face at mint.
- **Touch screens:** there's no cursor, so the companion just reacts to taps.
- **Reduced motion:** no chase or lunge, just a single chomp frame.
- Short, kind speech bubbles are its voice (nickname prompt, freeze used, and so on).

## 8. Cursor

- **Default look:** a smooth (not pixelated) rounded triangle pointer with a black fill, a thick white outline and soft corners, like the reference image.
- **Every cursor ships 5 images:** bitten, 3 healing stages, and whole. They are SVG, so they stay sharp on every screen. Shop cursors come in flavours (strawberry, chocolate, mint, blueberry, and a rare golden one).
- **How it works:** CSS `cursor: url(...) <tip x> <tip y>, auto`, switched with a CSS variable. The native cursor is never replaced by a DOM element, so it stays perfectly responsive.
- The same themed arrow is used everywhere, including over buttons. Text fields keep the normal text cursor. A setting brings back the system cursor.

## 9. Coins and shop

Coins are spinning gold coins. Earning one plays a little coin flip and sound.

**Earning**

| Action                                                      | Coins                         |
| ----------------------------------------------------------- | ----------------------------- |
| Every full 5 min of focus actually worked                   | 1                             |
| Finishing a session (in full, or with an early-finish pass) | +2                            |
| First counted session of the day                            | +5                            |
| Streak of 3 / 7 / 14 / 30 days, then every 30 days          | +10 / +25 / +50 / +100 / +100 |
| Entering your nickname (welcome gift)                       | +20                           |

- Coins from focus minutes stop after 60 per day (5 h). This keeps sessions that start themselves from farming coins.
- A typical day of 4 × 25 min earns about 33 coins, so about 230 a week.

**Spending**

| Item                | Price                                       | Rule                                                                                                                                                                   |
| ------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Streak freeze       | 40                                          | Hold at most 2                                                                                                                                                         |
| Finish-early pass   | 15                                          | Plans only (not Free). Only in the last 20% of the planned session. Counts as a finished session, including for the streak. Only the time actually worked is recorded. |
| Cursor flavour      | 50–150                                      | Golden: 300                                                                                                                                                            |
| Premium theme       | 150–250                                     |                                                                                                                                                                        |
| Companion cosmetics | 80–150 (hats, scarves), 200–400 (box skins) |                                                                                                                                                                        |

- A freeze costs about one good day of work. A cosmetic costs about 3 days to 2 weeks.

## 10. Nickname onboarding

- **When:** after the first finished session, once the alarm has been dismissed.
- **Look:** the whole app blurs (`backdrop-filter: blur`). The companion appears in the centre and asks _"What should I call you?"_ above a large input with no box or border.
- **Controls:** Enter saves (1–24 characters). Esc or a small "skip" closes it.
- **After:** the companion sometimes uses the name. You can change it in settings. All progress is always saved locally, with or without a name.

## 11. Phase 2: accounts, leaderboards and rooms

**Accounts**

- Without signing in, you have a local profile (nickname).
- You can sign in with email and password, or with Google. On first sign-in, the local history is uploaded and merged.

**Leaderboards**

- A global daily board ranked by focus minutes. The day resets at 00:00 UTC.
- Groups: public ones you join with an invite code, and private ones you join by invitation.
- **Honesty caveat:** a timer in the browser can't be made cheat-proof. The server checks that the numbers are plausible: sessions of at most 90 min, at most about 16 h a day. Leaderboards are for motivation, not prizes.
- Positive framing: the board highlights your own progress ("+2 places today!") as much as the top.

**Rooms.** The creator picks a mode from 4 illustrated cards, each with an icon and a small picture of who controls the clock:

| Mode            | Icon idea               | How it works                                                                     |
| --------------- | ----------------------- | -------------------------------------------------------------------------------- |
| Together, apart | separate little clocks  | Everyone runs their own timer, and sees each member's live status                |
| Host leads      | crown on the clock      | One shared timer. Only the host starts, pauses or skips                          |
| Anyone can      | many hands on one clock | One shared timer that anyone can start, pause or skip                            |
| Vote            | ballot box              | One shared timer. Anyone proposes a change, and a majority within 15 s passes it |

- **Status colours:** studying (coral), paused (ice blue), short break (mint), long break (deep teal), resting or away (gray).
- In shared modes, the room's plan is the same for everyone.

**Backend:** Supabase. It covers email and Google sign-in, Postgres, and Realtime presence for rooms, and it works from a static GitHub Pages site. Without the Supabase environment variables, the online features stay hidden and the app works fully offline.

## 12. Settings inventory

- **Focus:** plan (built-in or custom), streak minimum.
- **Alarm:**
  - Stop: after 5 / 10 / 30 s, or ring until dismissed
  - When focus ends: wait for me / start the break automatically
  - When the break ends: wait for me / start the next session automatically
  - Alarm sound and volume
- **Ambient:** sound, volume, keep playing during breaks.
- **Notifications:** one switch per desktop notification type.
- **Look:** theme, sidebar layout, cursor (or system cursor), companion on or off, motion.
- **Profile:** nickname.

## 13. Sidebar

- All three layouts are built with the real content and can be switched in settings, so they can be tried before one is picked:
  - **Rail:** an icon rail on the left that expands on hover
  - **Drawer:** a slide-over drawer opened from a menu button
  - **Dock:** a floating dock at the bottom
- **Content:** streak and history, shop, companion wardrobe, sounds, settings, rooms and leaderboards (phase 2).

## 14. Build order

- **Phase 0:** the Svelte migration (done on `svelte-migration`).
- **Phase 1 (local):**
  1. Session log
  2. Focus plans and long breaks
  3. Settings panel and alarm behaviour
  4. Streaks, freezes and calendar
  5. Sounds
  6. Notifications
  7. Themes (`/impeccable`)
  8. Motion (water buttons, alarm bells)
  9. Sidebar layouts
  10. Cursor
  11. Companion v1 and bite
  12. Coins and shop
  13. Nickname onboarding
- **Phase 2 (online):** accounts and sync, then leaderboards, then rooms.
