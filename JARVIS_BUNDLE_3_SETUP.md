# JARVIS Bundle 3 — Setup

1. Back up your current repository or download a copy first.
2. Replace the repository source with the contents of this ZIP.
3. Keep your existing Cloudflare Worker secrets and variables:
   - `GEMINI_API_KEY` (Secret)
   - `SUPABASE_URL` (Variable)
   - `SUPABASE_ANON_KEY` (Variable or Secret)
   - `GEMINI_MODEL` (optional; keep the model value that already works for your deployment)
4. Keep frontend build variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured.
5. Build command: `npm run build`
6. Deploy command: `npx wrangler deploy --config ./wrangler.jsonc`
7. Run `npm ci` and `npm run build` locally first if possible. This preparation environment had incomplete dependencies, so a successful build has not been verified here.

## What changed
The JARVIS page now sends a broader, still bounded archive snapshot to Gemini. It also stores up to 40 chat messages locally per signed-in account. No chat history is synced to Supabase. Use Clear Chat to remove the locally stored conversation.
