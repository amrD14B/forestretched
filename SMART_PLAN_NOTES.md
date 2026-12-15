# Forestretched v5.4 — Smart Daily Plan (all updates)

## What's new (on top of v4)
- **Command Center** (Today tab, above the journal)
  - Time-blocked daily plan from your wake/sleep times (10:30 → midnight) and 7 study hours.
  - Study blocks use your syllabus: next unfinished chapter per subject, or a milestone if none is left.
  - Activity varies by date but is the same on reload for the same date.
  - Tap a block to clear it. Stat ring, stat tiles, live "NOW" marker.
  - Rollover: up to 3 unfinished tasks from yesterday show at the top (routine and wind-down never roll over).
- **Weather strip:** 12 hours of rain chance, temperature, and the best 2-hour walking window (Open-Meteo, no key).
- **Wallet forecast:** balance, daily burn, end-of-March projection, and when each reward becomes affordable, with a food ¥13 stretch column.
- **Photo penalty:** imported photos are copied into the app's IndexedDB vault. Each uncleared planned task moves one photo to a 7-day recovery at midnight. Originals on disk are never touched.
- **Illustrated banners:** `src/components/HeroBanner.tsx` draws a day or night scene in code (sun or moon, stars, hills). It appears on the front page and the Command Center.
- **Icon chips:** a row of seven icon tiles on the front page shows today at a glance.
- **Icon-first UI:** lucide icons replace most labels. Command Center blocks show title, icon and duration only. Wallet and photo vault cards show numbers and icons. Weather uses weather icons.
- **Front page (Overview):** weather strip on top, then visual panels: today's progress ring (with at-risk tag), 7-day completion bars, a balance line chart to 31 March with the reserve line, and recent vault photos. Tapping the ring opens the Command Center.

## Files
- `src/utils/smartPlan.ts`: plan generator, syllabus targets, rollover, day records, history pruning.
- `src/utils/weather.ts`: Open-Meteo URL, parsing, best walk window.
- `src/utils/budget.ts`: burn rate and reward affordability.
- `src/utils/penalty.ts`: failed tasks, midnight countdown, previous-day lookup.
- `src/utils/photoVault.ts`: IndexedDB vault (import, recovery, restore, purge).
- `src/components/SmartPlanModule.tsx` (+ `.css`): Command Center and penalty sync.
- `src/components/WeatherStrip.tsx`, `MoneyForecast.tsx`, `PhotoVault.tsx`, `PlanSummaryCard.tsx` (+ `.css`).
- `src/components/OverviewPlanPanel.tsx` (+ `.css`): front-page visual panels, icon chips and image tiles.
- `src/components/HeroBanner.tsx` (+ `.css`): decorative day/night banner.
- Changed: `types.ts` (optional `planHistory`), `App.tsx` (renders the planner, weather and Overview panels), `utils/storage.ts` (keeps `planHistory` on load).
- Removed: `PlanSummaryCard` (replaced by `OverviewPlanPanel`).

## Please confirm these defaults
- **Weather location:** Shanghai, in `src/utils/weather.ts` (`DEFAULT_WEATHER_LOCATION`).
- **Opening balance:** the app's wallet starts at ¥3,333. Your number was ¥3,000. Fix it in the Wallet tab.
- **Electricity:** modelled as ¥30 every 3.5 days (≈ ¥8.57/day). Your other figure was ¥220 total. Change `DEFAULT_SPEND` in `src/utils/budget.ts` if that's the right one.
- **Rewards:** keyboard ¥145, jacket ¥150, reserve ¥200, deadline 31 March 2027 (`src/utils/budget.ts`).
- **Penalty:** one photo per uncleared planned task. Routine and wind-down never count.

## Known limits
- Photos live only in this browser. Clearing site data or using another device loses the vault.
- The penalty only runs on a day the app was opened, because a plan has to exist to fail.
- Weather and fonts were not checked against live services in the build environment.
- The full app needs sign-in, so the planner was checked in a preview page with sample data, not in the signed-in app.
- The planner is not yet saved to the cloud (Supabase). It lives in the same local archive as the rest of the app.
