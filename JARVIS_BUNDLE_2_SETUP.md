# Forestretched — JARVIS Core Bundle 2

This bundle combines the earlier JARVIS integration work and adds confirmed write actions. It is a full project source snapshot based on the supplied `forestretched-jarvis-integration` project.

## What is included

- Typed-only JARVIS interface. No microphone, speech recognition, spoken replies, or audio controls.
- Gemini-backed archive-aware chat through a Cloudflare Worker.
- Supabase access-token validation before the Worker calls Gemini.
- Structured action proposals with **Confirm & save** / **Cancel**.
- Create a daily, weekly, or long-term quest (including future-dated daily quests).
- Add a dated journal entry.
- Move a uniquely identified My Plan task to another date. Ambiguous or missing tasks are rejected rather than guessed.
- Actions update the existing `ArchiveData` state; the app's existing localStorage and Supabase sync effects persist them. No new Supabase tables are introduced.
- Future-dated daily quests are retained during midnight rollover instead of being archived as missed.
- Cloudflare Worker + static-assets Wrangler configuration.

## Deploy

1. Replace the project in your GitHub repository with the contents of this bundle (keep your existing Cloudflare Pages/Workers project connected to that repository).
2. Commit `wrangler.jsonc` and the `worker/` folder at the repository root. Do not generate the config with `printf` during deployment.
3. In the Cloudflare build settings use:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy --config ./wrangler.jsonc`
   - Build output directory is already declared as `./dist` in `wrangler.jsonc`.
4. In the Cloudflare Worker settings, add these runtime variables/secrets:
   - `GEMINI_API_KEY` — **Secret**, from Google AI Studio.
   - `SUPABASE_URL` — Variable, same project URL used by `VITE_SUPABASE_URL`.
   - `SUPABASE_ANON_KEY` — Variable or Secret, same public anon key used by `VITE_SUPABASE_ANON_KEY`.
   - `GEMINI_MODEL` — optional Variable; default is `gemini-3.5-flash-lite`.
5. Ensure your existing frontend build environment still has `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured.
6. Redeploy, sign in, open JARVIS, and try the tests below.

The Gemini API key is separate from a Gemini app subscription. API usage has its own quotas and billing rules. A free API tier, where available to your account and region, is limited and can return quota errors.

## Test commands

Try these one at a time:

- `Create a Java quest for tomorrow.`
- `Add a journal entry for today titled Test entry. I studied Java loops and felt focused.`
- `Move today's mathematics task to Friday.` (JARVIS should ask for clarification if the task/date is ambiguous; if it identifies one task, inspect the proposal before confirming.)
- `What did I study this week?`

For every write command, inspect the proposal first. Cancel should make no change. Confirm should apply the action and then the existing save/sync system should persist it.

## Important behavior and limits

- JARVIS currently writes only quests, journal entries, and My Plan task moves. It does not delete data, mark quests complete, edit arbitrary profile fields, or make changes without confirmation.
- Moving a plan task resets its `done` state because it is being rescheduled. The app's existing penalty rules still apply to required tasks; check the proposal carefully.
- The archive snapshot is sent to Gemini to answer questions and interpret commands. Do not store highly sensitive information in the archive if you do not want it sent to the configured AI provider.
- Worker session validation checks the Supabase Auth user endpoint. It does not use a service-role key and does not directly write to the database.
- Cloudflare Worker API routing works on the Cloudflare deployment configured by this Wrangler file. A separate Netlify deployment will not automatically provide `/api/jarvis`.

## Verification note

The project files and integration were updated in this bundle. A production build could not be completed in the preparation environment because its pre-existing `node_modules` installation was incomplete (missing TypeScript and React type packages); `npm ci` also timed out in this environment. Run `npm ci` followed by `npm run build` in the repository/Cloudflare build environment. Do not treat this bundle as build-verified until that passes.
