ELSA 405 routing fix

Replace the repository-root wrangler.jsonc with the included file.
Keep worker/index.ts in the repository root-relative path shown in the config.

Then run the normal production build and deploy using:
  npm run build
  npx wrangler deploy --config ./wrangler.jsonc

This sets run_worker_first to true so requests reach worker/index.ts before static assets handling. The Worker must keep the /api/jarvis route and ASSETS binding.

After deployment, retest POST /api/jarvis in DevTools Network. If it still returns 405, verify in Cloudflare Workers & Pages that the latest deployment belongs to the forestretched Worker and that the deployed entrypoint is worker/index.ts. Do not change frontend code.
