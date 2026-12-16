# Bundle 4 — Apply and verify

1. Back up the current repository.
2. Replace the repository files with this bundle's source snapshot. Do not upload `node_modules`.
3. Preserve your existing Cloudflare variables/secrets and confirm the names in `JARVIS_BUNDLE_4_CHANGELOG.md`.
4. Set `GEMINI_MODEL` to a model shown as available to your Google AI Studio API key. Do not assume a Gemini subscription includes API quota.
5. Run `npm ci` then `npm run build` locally.
6. Deploy a preview with `npx wrangler deploy --config ./wrangler.jsonc`.
7. Complete every item in the release gate before promoting it.

If Cloudflare reports that `wrangler.jsonc` is missing, check that the file is committed at the repository root and that the build/deploy working directory is the repository root.

No voice, microphone, speech recognition or audio features are included.
