---
description: Deploy this project to Vercel and return the live URL
---

Deploy the current project to Vercel as a production deployment, then report the live URL back to the user.

## Steps

1. **Pre-flight check.** Before deploying, warn the user once about the backend caveat for THIS repo:
   - The frontend (Vite, builds to `build/`) deploys cleanly to Vercel.
   - The Express server in `server/` uses `better-sqlite3`, which **will not work** on Vercel's serverless runtime (read-only/ephemeral filesystem, native module). Only the static frontend will be live; auth and score-history features will fail at runtime unless the backend is hosted elsewhere (e.g. Fly.io, Render, Railway) and `/api/*` is pointed at it.
   - Ask the user to confirm they want to proceed with a frontend-only deploy. If they say no, stop.

2. **Verify the Vercel CLI is available.** Run `vercel --version`. If it fails, install it with `npm i -g vercel` (ask first; it's a global install).

3. **Verify login.** Run `vercel whoami`. If not logged in, instruct the user to run `! vercel login` themselves in this session — login is interactive and you cannot complete it for them.

4. **Ensure Vercel knows the build output is `build/`, not `dist/`.** Check whether `vercel.json` exists at the repo root. If not, create one with:
   ```json
   {
     "buildCommand": "npm run build",
     "outputDirectory": "build",
     "framework": "vite"
   }
   ```
   If it already exists, read it and confirm `outputDirectory` is `build` — fix it if not.

5. **Build locally first** with `npm run build` to surface any errors before pushing to Vercel.

6. **Deploy to production.** Run `vercel deploy --prod --yes` from the repo root. The `--yes` flag skips the interactive project-linking prompts on first deploy (it accepts defaults: project name = directory name, scope = personal account). If the user wants different settings, they should run `vercel link` first.

7. **Capture the production URL** from the CLI output (the line starting with `https://...vercel.app`). Print it back to the user as a clickable link, clearly labelled, e.g.:

   > **Live URL:** https://your-project.vercel.app

8. **If anything fails**, surface the actual error message from the CLI — don't guess. Common failures: not logged in, project not linked, build error, wrong output directory.

## Don't

- Don't commit anything, push to git, or modify `package.json` scripts.
- Don't add a `now.json` (deprecated) or rewrite existing `vercel.json` settings the user has customized.
- Don't try to deploy the Express server as serverless functions in this run — that's a separate refactor (move `server/*.ts` to `api/*.ts` Vercel functions and replace SQLite with a hosted DB). Mention it as a follow-up if the user asks.
