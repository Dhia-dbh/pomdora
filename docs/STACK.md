# Pomdora: dev kit and project decisions

Decided on 2026-12-07. Use this as the starting point for planning changes.

## Project context

- Copyright: all rights reserved, no license file. `package.json` uses `"license": "UNLICENSED"` and `"private": true`.
- Repo: https://github.com/Dhia-dbh/pomdora (public)

## Current state

- Svelte 5 + Vite + TypeScript + Tailwind CSS v4.
- A plain pomodoro: fixed focus sessions, the plan's breaks, and pauses without limits (simplified on 2026-12-12).
- `src/lib/timer.svelte.ts` is the phase state machine; components read the shared `timer` instance.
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
| Running session         | Checkpoints in IndexedDB (survives a hard crash) and localStorage (written while a tab closes), see `checkpoints.ts`                    |
| Motion                  | Built-in `svelte/transition`, `svelte/animate`, `svelte/motion` (`Spring`, `Tween`). Every animation respects `prefers-reduced-motion`. |
| Sounds                  | Web Audio API: every sound is generated in the browser, no audio files                                                                  |
| Notifications           | Browser Notification API                                                                                                                |
| Tests                   | Vitest                                                                                                                                  |
| Deploy                  | GitHub Pages                                                                                                                            |
| Backend (phase 2)       | Supabase: auth, Postgres with row-level security, realtime rooms. See [ONLINE.md](ONLINE.md)                                            |

Not chosen: React (heavier and more boilerplate), Vue (fine, but not needed), Rive or Lottie for the companion, Howler (recorded sound files would need licensing and slow the first load).

## Companion

- Pixel art sprite: 32×32, PNG sprite sheet + Aseprite-format JSON with named animation tags.
- Rendered with `image-rendering: pixelated` by a small component that plays an animation by tag name.
- Claude draws the first version in code, then it is edited locally in Aseprite, LibreSprite, Pixelorama or Piskel.
- Character idea: a tomato living in Pandora's box. Peeks out at session start, sits on the lid while you focus, cheers at the end, naps during breaks.
- Optional and subtle. Respect `prefers-reduced-motion`.

## Features

The full spec, build order and open questions are in [FEATURES.md](FEATURES.md).

## Known leftovers

- No GitHub Actions yet: tests on pull requests and the GitHub Pages deploy still need workflows (`vite.config.ts` already uses `base: "./"`).
