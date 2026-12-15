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
