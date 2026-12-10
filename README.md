# ⏱️ Pomdora

> Based on [good-enough](https://github.com/ShirazMK/good-enough) by Shiraz ([ShirazMK](https://github.com/ShirazMK)), used with her permission. See [Credits](#credits).

**A focus timer for perfectionists.** Fixed sessions keep you moving, a small budget of extra time lets you finish that one last step, and your break grows with the work you actually did.

![Pomdora timer](<assets/Screenshot 2026-11-30 014518_edited.png>)

## Why it exists

In the words of the original author: _"I'm a perfectionist. Normal Pomodoro timers interrupt me exactly when I'm one step away from finishing, and without a timer I never stop polishing. So I built a timer that is flexible, but only a little, and never forever."_

## Features

- [x] Countdown timer that stays accurate even in background tabs
- [x] Focus plans: Classic (25 · 5 · 15) and Deep (50 · 10 · 30) with a long break every 4th session, plus your own
- [x] Progress ring that fills up as you work, with alarm-clock bells that pop up, freeze when paused and ring at the end
- [x] Limited pauses (one per 25 minutes, 3 minutes each) that resume by themselves
- [x] "Just one more step": when focus ends, extra time starts by itself (the first 30 s are free), then the break starts
- [x] Breaks that grow with the time you actually worked
- [x] Adjustable break length with a friendly, research-based hint
- [x] Every session saved (IndexedDB), with a month and week calendar tinted relative to your own best day
- [x] Streaks, kept warm by freezes when you miss a day, and never a word of blame
- [x] Six alarm sounds and nine background sounds (rain, forest, café, lofi…), all generated in the browser
- [x] Toasts in the app, and desktop notifications only for the three moments promised up front
- [x] Seven colour themes, contrast-checked, three free and four in the shop
- [x] Buttons that float like on water, rolling digits, and a "Calm" setting that turns motion off
- [x] A menu as a side rail, a drawer or a dock: try them in Settings
- [x] A custom cursor in six flavours… that the companion can bite
- [x] A pixel-art tomato living in Pandora's box, who cheers you on (and chases your cursor)
- [x] Coins for focusing, a shop, and a "Good enough pass" to finish in the last 20 %
- [x] Online, when a server is set up: accounts with sync, daily and group leaderboards, and study rooms with four ways to share the clock
- [x] Keyboard shortcuts: Space to start or pause, R to reset
- [x] "Why these limits?" section with links to the research
- [x] Unit tests for the rules, the timer and the server's rules

## The rules

| Session | Extra time per round | Most per session | Pauses (3 min each) | Recommended break |
| ------- | -------------------- | ---------------- | ------------------- | ----------------- |
| 25 min  | 25 min               | 12 min           | 1                   | 5 min             |
| 35 min  | 35 min               | 17 min           | 1                   | 7 min             |
| 50 min  | 50 min               | 25 min           | 2                   | 10 min            |
| 60 min  | 60 min               | 30 min           | 2                   | 12 min            |
| 75 min  | 75 min               | 15 min           | 3                   | 15 min            |
| 90 min  | none                 | 0 min            | 3                   | 18 min            |

- **Extra time** is a pool, like a health bar, as long as one session. It's shared by a round of the long-break cycle and fills up again after the long break. One session may take at most half of it, so it lasts at least two sessions, and a session never goes past 90 minutes in total.
- **Pauses**: one per full 25 minutes, each at most 3 minutes.
- **Break**: one fifth of the minutes actually worked, at least 5. You can adjust it between 3 and 30 minutes.

## The research behind it

- Scheduled breaks led to similar results in less time, and a better mood, than self-chosen breaks ([Biwer et al., 2023](https://doi.org/10.1111/bjep.12593))
- Strict Pomodoro breaks made fatigue rise faster, so a little flexibility helps ([Pomodoro, Flowtime and self-regulated breaks](https://pmc.ncbi.nlm.nih.gov/articles/PMC12292963/))
- Interrupted work gets done faster, but with more stress ([Mark, Gudith and Klocke, 2008](https://doi.org/10.1145/1357054.1357072))
- Micro-breaks under 10 minutes reduce fatigue, and harder work needs longer breaks ([Albulescu et al., 2022](https://doi.org/10.1371/journal.pone.0272460))
- Attention may rise and fall in cycles of about 90 minutes. This is debated, so it's only used as a maximum ([Basic rest–activity cycle](https://en.wikipedia.org/wiki/Basic_rest%E2%80%93activity_cycle))

## How it works

- **End-time timer:** instead of counting down second by second, the app stores _when_ the session ends and calculates the time left on every tick. It stays accurate when the browser slows down background tabs, and adding time is just `endTime += minutes`.
- **State machine:** the app is always in exactly one phase (`idle`, `focus`, `paused`, `focus-done`, `break`, `break-done`), and Svelte components redraw whatever depends on it.
- **Rules as pure functions** in `src/lib/budget.ts`, separate from the user interface and covered by unit tests.
- **Small and fast:** Svelte compiles to plain JavaScript, and every sound is generated in the browser, so there are no media files to download. The app is about 75 KB gzipped; the online part loads only when it's used.
- **Local first:** everything works offline. An account only backs your sessions up and connects you to others (see [docs/ONLINE.md](docs/ONLINE.md)).

## Tech

Svelte 5 · TypeScript · Vite · Tailwind CSS v4 · runed · Web Audio API · IndexedDB · Supabase (optional) · Vitest

## Project structure

```
index.html                      page shell (applies the saved theme before the first paint)
src/App.svelte                  layout, keyboard shortcuts, and what ties the parts together
src/app.css                     Tailwind and the seven colour themes
src/lib/budget.ts               the rules: extra time, pauses, break length, long breaks
src/lib/timer.svelte.ts         the timer's state machine
src/lib/plans.svelte.ts         focus plans
src/lib/history.svelte.ts       every session, in IndexedDB
src/lib/streak.ts               streak and freeze rules (pure)
src/lib/coins.ts                how coins are earned (pure)
src/lib/cursor.ts               the cursors, drawn as SVG, and how a bite heals
src/lib/companion.ts            the companion's moods and sayings
src/lib/companion/              its sprite sheets (Aseprite format)
src/lib/audio/                  alarm and background sounds, made from scratch
src/lib/motion/                 buttons on water
src/lib/online/                 accounts, leaderboards and study rooms (Supabase)
src/lib/components/             the user interface
scripts/draw-companion.mjs      draws the first version of the companion's sprites
supabase/                       the server: config and database migrations
tests/                          unit tests (Vitest), and server tests (opt-in)
docs/                           the feature spec, project decisions and server setup
```

## Run it locally

```bash
npm install
npm run dev            # starts the dev server with live reload
npm test               # runs the unit tests
npm run check          # type-checks the code
npm run build          # builds the site into dist/
```

Online features are optional. To try them, start a local server with `supabase start`, copy `.env.example` to `.env.local` and fill it in, then run `npm run test:online`. See [docs/ONLINE.md](docs/ONLINE.md).

## Credits

Pomdora is based on [good-enough](https://github.com/ShirazMK/good-enough), created by Shiraz ([ShirazMK](https://github.com/ShirazMK)). The original idea, design and code are hers, and the project's commit history is kept to preserve her authorship. Thank you, Shiraz! 🍅

Pomdora is maintained independently by Dhia Ben Hamouda ([Dhia-dbh](https://github.com/Dhia-dbh)) and is not affiliated with or endorsed by the original project.

## Copyright & Permission

- Original code © Shiraz (ShirazMK). All rights reserved. Used by Dhia Ben Hamouda under personal permission from the author. This permission is not transferable and does not extend to anyone else.
- Modifications © 2026 Dhia Ben Hamouda. All rights reserved.

No license is granted. You may not copy, modify, distribute, or use this code, in whole or in part, without written permission from the respective copyright holder(s).
