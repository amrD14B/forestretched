ELSA / Forestretched Cloudflare Worker deployment fix

ROOT CAUSE
Your current Cloudflare deploy command overwrites wrangler.jsonc with a static-assets-only config immediately before deployment. That omits the Worker entry point, so /api/jarvis is not handled by worker/index.ts.

1. Replace the repository-root wrangler.jsonc with the included file.
2. Confirm worker/index.ts exists at the repository root under worker/.
3. In Cloudflare Pages/Workers build settings, change the Deploy command to exactly:

npx wrangler deploy --config ./wrangler.jsonc

Do NOT keep the old `printf ... > wrangler.jsonc &&` prefix. That prefix recreates the broken config on every deployment.

Keep the Build command as:
npm run build

The config routes /api/* through worker/index.ts first and binds the static build at ./dist as ASSETS. The worker's default handler then serves the SPA through env.ASSETS.fetch(request).

After deployment, open the newest deployment log. It should show a Worker entry point / worker deployment, not just a static assets upload. Then test ELSA and inspect the /api/jarvis response in DevTools.
