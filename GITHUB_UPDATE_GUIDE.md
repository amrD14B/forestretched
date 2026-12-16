# Forestretched v4 — GitHub / Netlify update

This archive is arranged so its contents can be extracted directly into the ROOT of your existing GitHub working folder. It intentionally does not contain a `.git` folder, local `.env.local`, `node_modules`, `dist`, or local `.netlify` state.

## Safe update

1. Make a backup of your current project folder.
2. Extract this ZIP directly into the existing repository folder (the folder that contains `.git`).
3. Allow files to be replaced. Do not delete `.git`.
4. Keep your existing `.env.local` on your computer. Do not commit it.
5. In GitHub Desktop, inspect the changed files. The redesigned `src/App.tsx`, `src/main.tsx`, components, styles, and utilities should appear.
6. Run `npm install`, then `npm run build`. Do not push if the build fails.
7. If the build succeeds, commit and push. Netlify should deploy from `main`.

## Supabase

The package includes `src/supabase.ts` and `src/components/AuthScreen.tsx`, and the redesigned App retains Supabase authentication and the `user_archives` cloud archive integration. Keep the existing Supabase project, database table, RLS policies, and Netlify environment variables. Do not replace your live database.

For local development, `.env.example` is a template only. Keep your real `.env.local` locally and make sure it is not committed. Netlify must already have `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured.


## v4.3 visual upgrade — Mission Control

This update builds on the uploaded v4.2 project (not a separate starter app).

### What changed
- The Daily Plan hero is now a cinematic emerald command deck with a live countdown and status metrics.
- The existing interactive Three.js `SystemCore3D` is embedded directly in Daily Plan. Drag it to rotate; click to cycle telemetry.
- Added live academic completion, XP/rank and wallet diagnostic cards.
- Added a generated HUD artwork pack under `public/assets/mission-control/`.
- Added category-specific pictograms to plan tasks.
- Added a weather-radar background to the existing live weather timeline.
- Preserved the existing plan generation, syllabus, reward fund, penalty vault, local archive and Supabase sync logic.

### Apply the update
1. Extract this ZIP.
2. Keep your existing `.env.local` file from your current working copy; it is intentionally not included.
3. Run `npm install` (or `npm ci`) in the project root.
4. Run `npm run dev`.
5. Open Daily Plan from the navigation.

The ZIP intentionally excludes `node_modules`, `dist`, `.git`, and environment secrets. A production build could not be verified in this environment because dependency installation was interrupted and the local dependency tree is incomplete.


## v4.4 — Click-first visual upgrade

- Added a five-card visual quick-launch dock for Missions, Skill Tree, Loot Vault, Penalty Zone and System Setup. Each card is an actual button that switches to the selected section.
- Made the academic, XP and wallet diagnostic cards clickable shortcuts.
- Added task filters for All, Open, Done, Study, Body and Money, with live counts.
- Added hover/focus states, image-led cards and compact icon treatments.
- Kept the existing data model and task-completion logic unchanged.


## v4.5 — realistic savings and simpler interface

- Removed Monarch from primary navigation and removed its route from the app.
- Removed the animated 3D system core from the Overview, Status and Daily Plan screens; replaced it with static progress summaries.
- Disabled interface animations and transitions.
- Removed the piano/keyboard-practice daily quest. The musical keyboard remains clearly labelled as a future purchase goal, not something already owned.
- Renamed the Daily Plan quick links to plain-language labels.
- Added real purchase goals with target price, target date, saved amount, progress, and required daily saving.
- Adding savings transfers money from the Wallet balance into the selected goal and records a Savings expense. Transfers greater than the available wallet balance are blocked.
- Added support for creating and removing custom savings goals.
- Set fresh-install defaults to 10:30 wake, 00:00 sleep, 7 study hours, ¥17 food cap, ¥3,000 starting wallet and ¥850 monthly budget.
- Existing plans are migrated to include saved amounts and target dates without deleting their current data.

### Note about savings
Goal contributions are recorded as transfers from everyday available balance into goal envelopes. Marking a goal as purchased does not create a second purchase transaction automatically.


## v4.5.1 — blank-screen fix and static interface
- Removed animated ambient backgrounds, cursor crosshair, trail effects and the full-screen boot splash from the React entry point.
- Added a visible account-connection screen instead of the tiny boot status text.
- Added a rejected-session fallback so authentication lookup failures do not leave the app stuck in a blank loading state.
- Kept the real savings goals and Wallet transfers from v4.5.


## v5.0 — full visual redesign

- Rebuilt the Overview as a practical life dashboard with a photographic welcome panel, compact financial metrics, safe daily spend estimate, monthly budget progress, daily task completion, study progress, activity and memory cards.
- Added a purchase-goal overview with saved amount and progress for up to three goals.
- Reworked navigation labels and removed the old level/rank HUD, scrolling ticker, sidebar clock and screen-effects toggle from the primary navigation.
- Replaced the game-style sidebar status panel with a simple personal workspace identity card.
- Applied a consistent dark forest/sage editorial design system across existing modules, with larger whitespace, muted borders, readable typography and responsive card grids.
- Kept all existing modules and archive data structures in place; no personal records are intentionally deleted.
- Preserved a static interface with animations and transitions disabled.

### Build verification
TypeScript/TSX syntax transpilation passed for App.tsx, PlanView.tsx, StatusWindow.tsx and main.tsx. A full production build could not be completed in this environment because node_modules is incomplete and npm dependency installation did not finish. Run `npm install` and `npm run build` locally before deploying.


## v5.0.1 — opening-screen recovery

- Force-hide the custom cursor dot, crosshair ring, coordinate label and cursor particles. Reset cursor styling so the old orange reticle cannot remain visible.
- Set the initial HTML theme to Forest before React loads, rather than the old orange hologram theme.
- Replace the vague cloud-loading screen with a readable startup screen.
- If the cloud archive cannot load, show the actual Supabase error and offer Retry / Sign out instead of leaving the user on an apparently blank screen.
- Confirmed TypeScript/TSX syntax transpilation for App.tsx, AuthScreen.tsx and main.tsx. Full production build remains unverified because dependencies in this environment are incomplete.


## v5.0.2 — definitive blank-screen fix

- Root cause identified: the `.wipe` page-transition element is `position: fixed`, covers the viewport, and has a high z-index. It normally becomes invisible through its `wipeAcross` animation's clip-path.
- The v5 redesign globally disables animations. That prevented the wipe animation from running, leaving its opaque full-screen layer permanently covering the application. Its `pointer-events: none` explains why DevTools still found the dashboard button beneath it.
- Removed the `.wipe` overlay unconditionally, and removed the obsolete body scanline/grain pseudo-element overlays.
- Changed the default FX preference to off unless the user explicitly has `forestretched_fx_off=0` stored, keeping the static interface consistent.
