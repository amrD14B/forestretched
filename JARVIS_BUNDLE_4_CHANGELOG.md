# Forestretched JARVIS — Bundle 4 Release Candidate

This bundle consolidates the JARVIS core and intelligence work into one complete source snapshot and adds final release-hardening notes.

## Included
- Existing Forestretched application source and assets.
- JARVIS text-only command interface.
- Gemini Worker proxy with Supabase session validation.
- Archive-backed journal search, study summaries and weekly reporting prompts.
- Confirm-before-save quest, journal and My Plan task actions.
- Per-account browser-local chat history.
- Cloudflare static-assets + Worker configuration.
- Worker request-size and archive-context JSON validation.

## Security boundaries
- Gemini API key remains a Cloudflare Worker secret; it must never use a `VITE_` prefix or be committed.
- Worker validates the Supabase access token with Supabase Auth before calling Gemini.
- No service-role key is required or used by JARVIS.
- Gemini receives a bounded archive snapshot and recent conversation messages.
- Gemini proposes supported actions; the client validates the action and requires explicit confirmation before updating the archive.
- Chat history is browser-local, not synced to Supabase.
- The archive snapshot is personal data sent to the configured Gemini API. Review Google's API data terms and do not send sensitive journal content unless comfortable doing so.

## Required deployment configuration
Cloudflare Worker variables:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `GEMINI_MODEL` (set to a model currently enabled for the Google AI Studio API key)

Cloudflare Worker secret:
- `GEMINI_API_KEY`

Frontend build variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Build: `npm ci && npm run build`
Deploy: `npx wrangler deploy --config ./wrangler.jsonc`

## Release gate — do these before production
1. Run a clean dependency install and production build. This preparation environment could not complete `npm ci` because the install timed out; therefore no successful build is claimed.
2. Deploy to a preview Worker first.
3. Confirm unauthenticated `/api/jarvis` requests return 401.
4. Confirm signed-in users can ask a read-only question and receive an answer grounded in their archive.
5. Create a future-dated quest, refresh, and verify it remains present on its scheduled date.
6. Create a journal entry and move a uniquely named My Plan task; test Cancel and Confirm separately.
7. Verify duplicate task titles are rejected rather than moved ambiguously.
8. Test expired sessions, missing Gemini key, invalid model, Gemini quota errors and offline behavior.
9. Sign out and sign in as another account; verify local chat history is separated by user ID.
10. Only promote the preview deployment after all checks pass.

## Scope limits
This is a release candidate, not a certified production release. No automated end-to-end browser test suite or successful production build was available in this environment. Do not treat packaging or ZIP integrity as proof that deployment works.
