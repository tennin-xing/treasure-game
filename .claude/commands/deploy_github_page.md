---
description: Deploy this project to GitHub Pages and return the live URL
---

Deploy the current project's frontend to GitHub Pages, then report the live URL.

## Steps

1. **Pre-flight: backend caveat (warn once).**
   - GitHub Pages serves only static files. The Express server in `server/` and `better-sqlite3` will **not** run there at all — auth + score history will fail at runtime.
   - The frontend (`src/`, builds to `build/`) deploys cleanly.
   - Ask the user to confirm they want a frontend-only deploy. If they say no, stop.

2. **Pre-flight: tools available.**
   - Run `git --version`. If missing, stop and ask the user to install Git.
   - Run `gh --version`. If missing, stop and tell the user to install the GitHub CLI (`brew install gh` on macOS).
   - Run `gh auth status`. If not logged in, instruct the user to run `! gh auth login` themselves in this session — login is interactive and you cannot complete it for them.
   - Run `node --version`. Require Node 20+ (the workflow uses Node 20).

3. **Pre-flight: git repo + remote.**
   - If `.git` does not exist, ask the user before running `git init -b main`.
   - Check for a GitHub remote: `git remote get-url origin`. If none:
     - Ask the user for a repo name (default: current directory name).
     - Ask whether the repo should be public or private. Warn that **GitHub Pages on a private repo requires a paid plan** (Pro/Team/Enterprise).
     - Run `gh repo create <name> --source=. --remote=origin --<public|private>`. Do not push yet.

4. **Pre-flight: determine repo identity.**
   - Capture `OWNER` and `REPO` from:
     ```bash
     gh repo view --json owner,name -q '.owner.login + "/" + .name'
     ```
   - The deployed URL will be `https://<OWNER>.github.io/<REPO>/`.

5. **Pre-flight: Vite `base` path.**
   - Read `vite.config.ts`. If it does not set `base`, edit it to add `base: '/<REPO>/',` inside the `defineConfig({...})` object (alongside `plugins`, `resolve`, `build`, `server`).
   - Show the diff before saving.
   - If `base` is already set to something different, ask before overwriting.
   - Without this, the site loads at `https://<owner>.github.io/<repo>/` but every asset request goes to `/assets/...` instead of `/<repo>/assets/...` and 404s.

6. **Pre-flight: `.gitignore`.**
   - Ensure `.gitignore` exists and contains at least: `node_modules/`, `build/`, `server/data.db*`, `.env*`, `.DS_Store`. Append any missing lines.
   - Critical: `server/data.db` must never be committed.

7. **Pre-flight: local build.**
   - Run `npm install` if `node_modules` is absent.
   - Run `npm run build`. Stop and surface the error if it fails — the same build runs in CI and would fail there too.

8. **Write the deploy workflow** to `.github/workflows/deploy-pages.yml`:
   ```yaml
   name: Deploy to GitHub Pages
   on:
     push:
       branches: [main]
     workflow_dispatch:
   permissions:
     contents: read
     pages: write
     id-token: write
   concurrency:
     group: pages
     cancel-in-progress: true
   jobs:
     build:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: '20'
             cache: 'npm'
         - run: npm ci
         - run: npm run build
         - uses: actions/configure-pages@v5
         - uses: actions/upload-pages-artifact@v3
           with:
             path: build
     deploy:
       needs: build
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       steps:
         - id: deployment
           uses: actions/deploy-pages@v4
   ```

9. **Enable Pages with GitHub Actions as the source.**
   - Try: `gh api -X POST repos/$OWNER/$REPO/pages -f build_type=workflow`
   - If it returns HTTP 409 (already configured), run: `gh api -X PUT repos/$OWNER/$REPO/pages -f build_type=workflow`

10. **Commit and push.**
    - Stage only the files we created/changed: `git add vite.config.ts .gitignore .github/workflows/deploy-pages.yml`. If this is the first commit on a brand-new repo, `git add .` is acceptable **only after** confirming `.gitignore` is in place so `server/data.db` and `node_modules/` are excluded.
    - Commit: `Configure GitHub Pages deploy`.
    - `git push -u origin main`.

11. **Wait for the deploy run to complete.**
    - `sleep 3` so the run is registered, then `gh run watch --exit-status` on the latest run for `deploy-pages.yml`.
    - If it fails, surface the failing step's logs via `gh run view --log-failed` — don't guess at the cause.

12. **Print the live URL** — bold and clearly labelled:

    > **Live URL:** https://<OWNER>.github.io/<REPO>/

    Note the first deploy can take an extra 1–2 minutes for DNS/CDN propagation. If the user sees a 404 immediately, tell them to refresh after a minute.

## Don't

- Don't deploy the Express server or attempt to wire `/api/*` to anything — Pages cannot host backend code at all.
- Don't commit `server/data.db`, `.env*`, or `node_modules/`.
- Don't run `git push --force` or rewrite history.
- Don't modify `package.json` scripts unless the user asks — the existing `npm run build` is what the workflow calls.
- Don't add the `gh-pages` npm package — the Actions-based flow makes it unnecessary.
- Don't skip the `base` config in `vite.config.ts` — the site will appear to load but every asset 404s, which is painful to debug after the fact.
