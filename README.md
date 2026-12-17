<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/pom/png/horizontal-on-dark@12x.png" />
    <img src="brand/pom/png/horizontal@12x.png" alt="Pomdora" width="352" />
  </picture>
</p>

# 🍅 Pomdora

**A pomodoro timer with a pixel-art tomato companion.** Focus for as long as you like and take the break you earned, or follow a set plan. A long break comes after every few sessions, and a little tomato living in Pandora's box keeps you company.

## Features

- [x] A clock that keeps time from the end moment, so a hidden tab never drifts
- [x] Free timer (the default): focus counts up, and a break is a fifth of your focus (at least 5 min)
- [x] Focus plans: Classic (25 · 5 · 15) and Deep (50 · 10 · 30) with a long break every 4th session, plus your own
- [x] Pause as often and as long as you need: the clock waits, and shows how long you've been away
- [x] Progress ring with alarm-clock bells that pop up, freeze over when paused and ring at the end
- [x] Every session saved (IndexedDB), with a month and week calendar tinted relative to your own best day
- [x] Streaks, kept warm by freezes when you miss a day, and never a word of blame
- [x] Six alarm sounds and nine background sounds (rain, forest, café, lofi…), all generated in the browser
- [x] Toasts in the app, and desktop notifications only when a session or a break ends
- [x] Seven colour themes, contrast-checked, three free and four in the shop
- [x] Buttons that float like on water, rolling digits, and a "Calm" setting that turns motion off
- [x] A menu as a side rail, a drawer or a dock: try them in Settings
- [x] A custom cursor in six flavours… that the companion can bite
- [x] A pixel-art tomato living in Pandora's box, who cheers you on (and chases your cursor)
- [x] Coins for focusing, a shop, and a finish-early pass for the last 20 % of a session
- [x] Online, when a server is set up: accounts with sync, daily and group leaderboards, and study rooms with four ways to share the clock
- [x] Keyboard: Space starts or pauses, hold R to stop
- [x] Unit tests for the timer, the rules and the server

## How it works

- **End-time timer:** the app stores _when_ the phase ends and works out the time left on every tick, instead of counting seconds. Background tabs that the browser slows down stay accurate.
- **State machine:** the timer is always in exactly one phase (`idle`, `focus`, `paused`, `focus-done`, `break`, `break-done`), and Svelte components redraw whatever depends on it.
- **Small and fast:** Svelte compiles to plain JavaScript, and every sound is generated in the browser, so there are no media files to download. The online part loads only when it's used.
- **Local first:** everything works offline. An account only backs your sessions up and connects you to others (see [docs/ONLINE.md](docs/ONLINE.md)).

## Tech

Svelte 5 · TypeScript · Vite · Tailwind CSS v4 · runed · Web Audio API · IndexedDB · Supabase (optional) · Vitest

## Project structure

```
index.html                      page shell (applies the saved theme before the first paint)
src/App.svelte                  layout, keyboard shortcuts, and what ties the parts together
src/app.css                     Tailwind and the seven colour themes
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

## Copyright

© 2026 Dhia Ben Hamouda. All rights reserved. No license is granted: you may not copy, modify, distribute or use this code, in whole or in part, without written permission.
