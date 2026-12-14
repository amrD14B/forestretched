# Forestretched — The Real-Life System (v4.0)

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
