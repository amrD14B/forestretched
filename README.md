# Forestretched — The Real-Life System (v4.2 · Daily Plan)

> *An original, Solo Leveling-inspired personal operating system backed 100% by your real academic, physical, financial, and personal records.*

## Installation & Running Locally

1. Extract `forestretched-real-life-system.zip` into a clean folder.
2. Open the extracted `forestretched` directory in your terminal and run:

```bash
npm install
npm run dev
```

To verify TypeScript compilation and build for production:

```bash
npm run build
npm run preview
```

## Key Features Implemented

- **Clean Level 1 · 0 XP Starting Point**: Zero fake XP, zero pre-earned achievements, zero stock placeholder photos. Existing v2/v3 localStorage data migrates safely to `forestretched_system_v4`.
- **Interactive 3D System Core (`Three.js`)**: Real-time holographic WebGL core with drag/touch rotation, hover acceleration, click pulse + telemetry inspection, orbiting XP progress ring, dynamic level/aura visuals, and an SVG fallback if WebGL is unavailable.
- **24-Hour Local-Date Quest Engine**:
  - Main Quest is a progress summary and awards no XP; academic daily quests are the single XP source for those study actions.
  - Strength training is a weekly commitment rather than a daily quest, so planned rest days are not marked as failures. Weekly quests renew at the start of a new local week.
  - Prominent configurable **Main Quest** (*The Scholar's Trial*) tracking Java, Discrete Mathematics, and Probability.
  - Daily Quests across Academic, Physical, Personal, and Financial pillars with evidence-based completion.
  - Automatic local-midnight rollover that preserves both **completed** and **missed** quests in `Quest History` with zero negative XP penalty.
  - Persistent Weekly & Long-Term Quests + Custom Quest creation/editing.
- **Academic System (`Learning`)**: Pre-loaded with **Java Programming**, **Discrete Mathematics**, and **Probability** — add chapters, split large chapters into smaller sub-tasks, mark explicit status (`Not Started` / `In Progress` / `Completed`), record notes & takeaways, set deadlines, and track study streaks.
- **Physical Profile & Daily Activity**:
  - Tailored defaults (Age 22, 172 cm, 82 kg → 70 kg before Eid al-Fitr 2027, optional waist left uninvented; no invented calendar deadline).
  - Dated weight history + SVG trend chart.
  - Daily walking selector (`0`, `0.5`, `1`, `2`, `3`, `5`, `8+ km`), Electric Bike (`Yes / No`), and workout sets/reps logger with one-click presets for Push-ups (`2×20`) and Biceps Curls (`2×20 · 6 kg`).
- **Wallet (`CNY ¥`)**: Opening balance `¥3,333.00` stored separately from income, combined balance updates immediately, Quick Add Expense/Income, edit & delete transactions, optional monthly budget (unset by default), month/category filters, and live spending breakdown charts.
- **Full Archive & Backup**: Daily Journal, Memories Masonry Wall + Lightbox (real user photos only), Weekly Reviews, Personal Profile, Evolution Timeline, `Cmd/Ctrl + K` Global Search, 4 Themes (`Holo`, `Void`, `Calm`, `Paper`), and JSON Export/Restore.


## v4.1 — Monarch Update

New **Monarch** tab (crown icon). Everything is derived from the quests you really complete; nothing in it awards XP or touches the leveling maths.

- **Shadow Army** — every verified quest extracts one shadow (rarity from quest difficulty, class from category). A live 3D throne room (Three.js) with real post-processing: bloom, chromatic aberration, film grain, vignette. Click a shadow to inspect and rename it.
- **Dungeon Gates** — a Weekly Gate and a Monthly Calamity. Boss HP scales from your own recent weeks; your completed-quest XP damages the boss with animated hits, phases and a claimable reward chest.
- **Skill Tree** — 1 point per level, 4 branches (Focus, Vigor, Will, Fortune). Perks affect only the monarch layer: gate damage, throne bloom, army power, chest luck.
- **Vault** — one chest per verified quest plus gate rewards. Cosmetic drops with rarity tiers: cursor trails, panel frames, throne halls. Equip them from the Vault.
- **Atmosphere shader** — a GLSL energy-field background that follows your theme colour, your real local time (dawn / day / dusk / night) and your streak health (a dead streak brews a storm with lightning).

New data is stored in an optional `game` object inside the archive, so existing saves and cloud rows load unchanged. Reduce-effects, reduced-motion and no-WebGL are all handled.


## v4.2 — Smart Daily Plan

New **Daily Plan** tab (calendar icon). A fresh schedule is built every day from your syllabus and real progress.

- **Daily schedule** — study blocks (hardest topic first), a spaced-recall review of older topics, a walk, a strength circuit on Mon/Wed/Fri, a rotating bonus task, and money tasks. Topics stay in syllabus order. Finishing a study block needs a one-line note, marks the topic done and awards XP through the normal quest system.
- **Weather timeline** — hourly chance of rain (Open-Meteo, free, no key). The walk is placed in the driest window; on rain days it swaps to an indoor workout and meal advice mentions the rain. Set your location in Plan > Settings.
- **Syllabus** — Discrete Mathematics is built from the five slide decks (chapters 1-3 covered, 4-5 remaining); Java and Probability use a standard outline ending at inheritance and at estimating the difference between two means. Edit or tick topics freely (Plan > Syllabus).
- **Reward Fund** — each logged day under the food cap adds the difference to a real savings pot that pays for your rewards in order (keyboard, jacket). Money tasks (food cap, expense logging, no-spend days) are checked automatically from your Wallet; recharge, bike and phone-bill tasks log the amount for you.
- **Penalty Vault** — import photos (stored only in this browser as the app's own copies; originals are never touched). Once armed, a missed must-do task at midnight dissolves and permanently deletes one copy. First judgement is the night after arming; daily cap and per-miss count are configurable; disarming takes effect after the next midnight.

Plan data lives in an optional `plan` object inside the archive, so existing saves and cloud rows load unchanged. The photo vault is device-local and does not sync.


### v4.4 visual interaction update
The Daily Plan now has a click-first quick-launch dock, clickable diagnostic cards, and task filters (All / Open / Done / Study / Body / Money). These are UI-only additions over the existing v4.2 plan logic and v4.3 Mission Control visuals.


### v4.5 — realistic savings goals
Daily Plan now focuses on real purchase goals instead of game-style progression. Each goal has a price, deadline, saved amount, progress bar and daily saving target. Adding money moves it from the everyday Wallet balance into that goal and records the transfer as a Savings expense. Monarch navigation and animated 3D cores have been removed from the active interface; the piano-practice quest has also been removed.


### v5.0 — full visual redesign
Forestretched now opens on a visual life dashboard combining available balance, safe daily spend, monthly budget progress, study progress, activity, today's tasks, memories and purchase-goal progress. Navigation and shared styling have been simplified into a calm dark forest/sage editorial interface. Animations, 3D cores, game HUD elements and scrolling ticker are disabled or removed from the main experience.


### v5.0.1 — opening-screen recovery
The startup screen now uses the Forest theme immediately, the old custom crosshair/coordinate cursor is forcibly hidden, and cloud archive failures show a visible error with retry and sign-out controls rather than an ambiguous blank loading state.


### v5.0.2 — blank-screen root cause fixed
Removed the full-screen page-transition wipe overlay. The redesign had disabled animations globally while leaving the fixed overlay mounted; without its clip-path animation it covered the entire app. Also removed obsolete scanline/grain overlays and defaulted visual effects to off.
