# JARVIS Intelligence Bundle 3

This is a full Forestretched source snapshot based on the supplied integration project and the previous JARVIS Core Bundle 2 work.

## New in Bundle 3
- Expanded archive context: up to 90 recent study sessions, 60 journal entries, 100 quest records, 16 weekly reflections, 60 activity logs, 40 memories, and the latest 14 days of My Plan tasks.
- JARVIS system instructions now explicitly support journal search, study-history summaries, weekly reports, evidence-based progress calculations, and careful pattern observations.
- Chat history persists locally in the browser, separately per authenticated Supabase user. It is capped at 40 messages.
- Added quick prompts for weekly study history, 7-day reports, journal search, and neglected-subject analysis.
- Added a Clear Chat control. Clearing chat does not alter the archive.
- No voice, microphone, speech recognition, or audio features.

## Data and privacy
- Chat history is stored only in browser localStorage, keyed by the signed-in user's Supabase ID. It is not written to the Supabase archive.
- The archive context is still sent to the configured Gemini API through the Cloudflare Worker when a message is sent. It contains the selected recent records described above; avoid storing highly sensitive information if you do not want it processed by Gemini.
- No new Supabase tables or service-role credentials are introduced.
- JARVIS may analyze records but cannot delete data or mark quests complete. Existing write actions still require confirmation.

## Apply
Replace the repository contents with this bundle, preserving your Cloudflare environment variables/secrets. Install dependencies with `npm ci`, then run `npm run build`. Deploy with `npx wrangler deploy --config ./wrangler.jsonc`.

## Suggested checks
1. Ask: `What did I study this week?` Check that it names the date range and only reports records actually present.
2. Ask: `Search my journal for Java.` Check returned dates against your journal.
3. Ask: `Write a report of my last 7 days.` Check that it separates recorded activity from observations and calls out missing data.
4. Refresh the page and verify chat history remains. Sign in as a different account and verify that account does not see the first account's local chat.
5. Use Clear Chat and verify only the conversation history is cleared, not archive entries.
6. Re-run a write command and verify it still requires explicit confirmation.

## Build verification
A production build was attempted during preparation but could not run because the supplied `node_modules` folder is incomplete and lacks multiple TypeScript type packages (including React types). The code has not been build-verified in this environment. Run `npm ci` and `npm run build` in the repository or Cloudflare build environment before treating this as production-ready.
