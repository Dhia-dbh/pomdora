# Pomdora: dev kit and project decisions

Decided on 2026-12-07. Use this as the starting point for planning changes.

## Project context

- Pomdora is based on [good-enough](https://github.com/ShirazMK/good-enough) by Shiraz (ShirazMK), used with her personal, non-transferable permission.
- She asked for no contributions to her repo. The `upstream` remote is fetch-only (push is disabled).
- Copyright: all rights reserved, no license file. `package.json` uses `"license": "UNLICENSED"` and `"private": true`.
- Repo: https://github.com/Dhia-dbh/pomdora (public)

## Current state

- Svelte 5 + Vite + TypeScript + Tailwind CSS v4, with the same features as v1.0.0 (migrated on 2026-12-07).
- `src/lib/budget.ts` holds the timer rules as pure, tested functions. Keep it as is.
- `src/lib/timer.svelte.ts` is the phase state machine; components read the shared `timer` instance.
- Saved data uses the v1 localStorage keys (`pomdora:session`, `pomdora:theme`, `pomdora:stats`).
- Tests: Vitest (`npm test`). Node comes from nvm.
- Not installed yet: shadcn-svelte, Howler, vite-plugin-pwa. Add each with the feature that needs it.

## Priorities

1. Neat, concise code that is easy to update, fix and build on.
2. Fast loading and a minimalist look. A few KB is fine if it saves real complexity.

## Chosen dev kit

| Need                    | Choice                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Framework               | Svelte 5                                                                                                                                |
| Build and dev server    | Vite                                                                                                                                    |
| Language                | TypeScript                                                                                                                              |
| Styling                 | Tailwind CSS v4 (themes through CSS variables)                                                                                          |
| Sidebar, dialogs, menus | shadcn-svelte                                                                                                                           |
| State and settings      | Svelte runes + `PersistedState` from `runed` (localStorage)                                                                             |
| Session history         | IndexedDB through `idb-keyval`                                                                                                          |
| Motion                  | Built-in `svelte/transition`, `svelte/animate`, `svelte/motion` (`Spring`, `Tween`). Every animation respects `prefers-reduced-motion`. |
| Sounds                  | Web Audio API: every sound is generated in the browser, no audio files                                                                  |
| Notifications           | Browser Notification API                                                                                                                |
| Tests                   | Vitest (port the existing `tests/budget.test.js`)                                                                                       |
| Deploy                  | GitHub Pages                                                                                                                            |
| Backend (phase 2)       | Supabase (auth, database, realtime rooms), to confirm                                                                                   |

Not chosen: React (heavier and more boilerplate), Vue (fine, but not needed), Rive or Lottie for the companion, Howler (recorded sound files would need licensing and slow the first load).

## Companion

- Pixel art sprite: 32×32, PNG sprite sheet + Aseprite-format JSON with named animation tags.
- Rendered with `image-rendering: pixelated` by a small component that plays an animation by tag name.
- Claude draws the first version in code, then it is edited locally in Aseprite, LibreSprite, Pixelorama or Piskel.
- Character idea: a tomato living in Pandora's box. Peeks out at session start, sits on the lid while you focus, cheers at the end, naps during breaks, gets nervous when the extra-time budget runs low.
- Optional and subtle. Respect `prefers-reduced-motion`.

## Features

The full spec, build order and open questions are in [FEATURES.md](FEATURES.md).

## Migration plan

1. ~~Scaffold Svelte 5 + Vite + TS + Tailwind in this repo.~~ Done.
2. ~~Reach parity with v1.0.0: keep `budget.ts`, turn the timer state machine into a runes-based store, split the UI into components.~~ Done.
3. ~~Port tests to Vitest.~~ Done, plus tests for the timer.
4. Add new features one at a time.

## Known leftovers

- No GitHub Actions yet: tests on pull requests and the GitHub Pages deploy still need workflows (`vite.config.ts` already uses `base: "./"`).
