# ⏱️ Pomdora

> Based on [good-enough](https://github.com/ShirazMK/good-enough) by Shiraz ([ShirazMK](https://github.com/ShirazMK)), used with her permission. See [Credits](#credits).

**A focus timer for perfectionists.** Fixed sessions keep you moving, a small budget of extra time lets you finish that one last step, and your break grows with the work you actually did.

![Pomdora timer](<assets/Screenshot 2026-11-30 014518_edited.png>)

## Why it exists

In the words of the original author: *"I'm a perfectionist. Normal Pomodoro timers interrupt me exactly when I'm one step away from finishing, and without a timer I never stop polishing. So I built a timer that is flexible, but only a little, and never forever."*

## Features

- [x] Countdown timer that stays accurate even in background tabs
- [x] Session lengths from 25 to 90 minutes, remembered between visits
- [x] Progress ring that fills up as you work
- [x] Limited pauses (one per 25 minutes, 3 minutes each) that resume by themselves
- [x] "Just one more step": +5 / +10 minutes from a limited budget, with messages that get sassier
- [x] Breaks that grow with the time you actually worked
- [x] Adjustable break length with a friendly, research-based hint
- [x] Today's stats: sessions, focus time, extra time and pauses
- [x] A soft chime when a session or break ends
- [x] Dark and light mode, following your system setting by default
- [x] Keyboard shortcuts: Space to start or pause, R to reset
- [x] "Why these limits?" section with links to the research
- [x] Unit tests for the rules and the timer

## The rules

| Session | Extra time | Pauses (3 min each) | Recommended break |
|---|---|---|---|
| 25 min | 10 min | 1 | 5 min |
| 35 min | 15 min | 1 | 7 min |
| 50 min | 25 min | 2 | 10 min |
| 60 min | 30 min | 2 | 12 min |
| 75 min | 15 min | 3 | 15 min |
| 90 min | 0 min | 3 | 18 min |

- **Extra time** is half the session, rounded down to steps of 5, but a session never goes past 90 minutes in total.
- **Pauses**: one per full 25 minutes, each at most 3 minutes.
- **Break**: one fifth of the minutes actually worked, at least 5. You can adjust it between 3 and 30 minutes.

## The research behind it

- Scheduled breaks led to similar results in less time, and a better mood, than self-chosen breaks ([Biwer et al., 2023](https://doi.org/10.1111/bjep.12593))
- Strict Pomodoro breaks made fatigue rise faster, so a little flexibility helps ([Pomodoro, Flowtime and self-regulated breaks](https://pmc.ncbi.nlm.nih.gov/articles/PMC12292963/))
- Interrupted work gets done faster, but with more stress ([Mark, Gudith and Klocke, 2008](https://doi.org/10.1145/1357054.1357072))
- Micro-breaks under 10 minutes reduce fatigue, and harder work needs longer breaks ([Albulescu et al., 2022](https://doi.org/10.1371/journal.pone.0272460))
- Attention may rise and fall in cycles of about 90 minutes. This is debated, so it's only used as a maximum ([Basic rest–activity cycle](https://en.wikipedia.org/wiki/Basic_rest%E2%80%93activity_cycle))

## How it works

- **End-time timer:** instead of counting down second by second, the app stores *when* the session ends and calculates the time left on every tick. It stays accurate when the browser slows down background tabs, and adding time is just `endTime += minutes`.
- **State machine:** the app is always in exactly one phase (`idle`, `focus`, `paused`, `focus-done`, `break`, `break-done`), and Svelte components redraw whatever depends on it.
- **Rules as pure functions** in `src/lib/budget.ts`, separate from the user interface and covered by unit tests.
- **Small and fast:** Svelte compiles to plain JavaScript, so the whole app is about 30 KB gzipped.

## Tech

Svelte 5 · TypeScript · Vite · Tailwind CSS v4 · runed · Web Audio API · localStorage · Vitest

## Project structure

```
index.html                      page shell (applies the saved theme before the first paint)
src/main.ts                     starts the app
src/App.svelte                  layout and keyboard shortcuts
src/app.css                     Tailwind and the colours (coral = focus, mint = break, amber = extra time)
src/lib/budget.ts               the rules: extra time, pauses, break length
src/lib/timer.svelte.ts         the timer's state machine
src/lib/settings.svelte.ts      session length and dark/light mode
src/lib/stats.svelte.ts         today's stats in localStorage
src/lib/sound.ts                the chime (Web Audio API, no sound files)
src/lib/copy.ts                 labels and messages
src/lib/components/             the user interface
tests/                          unit tests (Vitest)
docs/STACK.md                   dev kit and project decisions
```

## Run it locally

```bash
npm install
npm run dev      # starts the dev server with live reload
npm test         # runs the unit tests
npm run check    # type-checks the code
npm run build    # builds the site into dist/
```

## Credits

Pomdora is based on [good-enough](https://github.com/ShirazMK/good-enough), created by Shiraz ([ShirazMK](https://github.com/ShirazMK)). The original idea, design and code are hers, and the project's commit history is kept to preserve her authorship. Thank you, Shiraz! 🍅

Pomdora is maintained independently by Dhia Ben Hamouda ([Dhia-dbh](https://github.com/Dhia-dbh)) and is not affiliated with or endorsed by the original project.

## Copyright & Permission

- Original code © Shiraz (ShirazMK). All rights reserved. Used by Dhia Ben Hamouda under personal permission from the author. This permission is not transferable and does not extend to anyone else.
- Modifications © 2026 Dhia Ben Hamouda. All rights reserved.

No license is granted. You may not copy, modify, distribute, or use this code, in whole or in part, without written permission from the respective copyright holder(s).
