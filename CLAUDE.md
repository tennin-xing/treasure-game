# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm install` — install deps
- `npm run dev` — Vite dev server on **port 3000**, auto-opens browser (configured in `vite.config.ts`)
- `npm run dev:server` — Express API on **port 3001** via `tsx watch server/index.ts`
- `npm run dev:all` — runs both via `concurrently` (labels: `vite` cyan, `server` magenta). Use this for end-to-end work; the Vite dev server proxies `/api` → `http://localhost:3001`.
- `npm run build` — production Vite build, outputs to **`build/`** (not the default `dist/`). Note: this does NOT bundle the server — the Express API is dev-only as currently wired.
- `npm run db:reset` — deletes `server/data.db` and its WAL/journal sidecars. Tables are re-created on next server start by `server/db.ts`.

There are no `lint`, `test`, or `typecheck` scripts. TypeScript is used but `tsc` is not wired into a script — `@vitejs/plugin-react-swc` and `tsx` transpile without typechecking.

## Architecture

This is a Vite + React 18 + TypeScript single-page game (a 3-box treasure hunt) originally exported from Figma Make, now extended with a small Express + SQLite backend for accounts and persistent score history.

### Frontend / backend split

- **Frontend** (`src/`): the game UI, auth context, and API client.
- **Backend** (`server/`): Express 5 API on port 3001, persisting to a local SQLite file (`server/data.db`) via `better-sqlite3`. JWT auth using `bcryptjs` for password hashing.
- **Glue**: Vite's `server.proxy` forwards `/api/*` to `localhost:3001` (see `vite.config.ts`), so the frontend just calls `/api/...` with no CORS dance.

### Game rules (current)

Three boxes are shuffled with values **`+$100`, `-$50`, `-$100`** (treasure, skeleton, big skeleton). Game ends when **any 2 boxes are opened** (the third stays sealed). Final score is the sum of opened boxes. WIN if `score > 0`, TIE if `0`, LOSS if `< 0`.

When changing gameplay, edit `src/App.tsx` directly — the values, end condition, and audio mapping are all there. Don't introduce a new architecture for a feature that fits in one file.

### Auth + score persistence flow

- `src/main.tsx` wraps `<App>` in `<AuthProvider>` (from `src/lib/auth.tsx`) and mounts the sonner `<Toaster>`.
- `AuthProvider` exposes a status of `loading | unauthenticated | guest | authenticated`. On mount, if a token exists in `localStorage` (key `treasure-game-token`), it calls `/api/scores/me` to validate; otherwise transitions to `unauthenticated`.
- `App.tsx` renders `<AuthGate>` when unauthenticated, the game otherwise. Guest mode is supported (UI says "scores won't be saved"); only `authenticated` users hit the score-save effect after `gameEnded` flips true.
- Score-save effect: when `gameEnded` becomes true and the user is authenticated, `App.tsx` POSTs `{ score }` to `/api/scores`, then refetches `/api/scores/me` for the "Recent games" list and "Best" badge. Errors surface as a sonner toast — they do **not** block gameplay.
- API calls go through `src/lib/api.ts`, which auto-attaches `Authorization: Bearer <token>` and JSON-encodes bodies.

### Backend layout (`server/`)

- `index.ts` — Express app, mounts `/api/auth` and `/api/scores`. Imports `./db` for its top-level table-creation side effect.
- `db.ts` — opens `server/data.db` (WAL mode, foreign keys on), creates `users` and `scores` tables on first run. The DB path is `process.cwd()`-relative, so the server must be started from the repo root (which is what `npm run dev:server` does). `scores.user_id` has `ON DELETE CASCADE`, so deleting a user wipes their score history.
- `auth.ts` — `POST /api/auth/signup` and `/signin`. Username regex: `^[a-zA-Z0-9_]{3,32}$`; password min 6 chars. Returns `{ token, user }`.
- `middleware.ts` — `signToken` (7-day expiry) and `requireAuth`. **`JWT_SECRET` defaults to `'dev-secret-change-me-in-production'`** if the env var isn't set — fine for local dev, must be overridden before any deployment.
- `scores.ts` — `POST /api/scores` saves a score for the authed user; `GET /api/scores/me` returns `{ user, scores: last 20 desc, best }`.

### Frontend layout (`src/`)

- `App.tsx` — game state (`boxes`, `score`, `gameEnded`, `best`, `recent`), animations (imported from `motion/react` — the rebranded `motion` package; `framer-motion` is not a dependency), audio playback, and the score-save / history-refetch effects.
- `lib/api.ts` — `fetch` wrapper + token storage helpers.
- `lib/auth.tsx` — `AuthProvider`, `useAuth`, exported types `User`, `ScoreRow`, `ScoresMeResponse`.
- `components/AuthGate.tsx`, `AuthScreen.tsx`, `ScoreHistory.tsx` — auth UI and history list.
- `components/ui/` — shadcn-style components (see versioned-import note below).
- `components/figma/ImageWithFallback.tsx` — Figma Make helper; treat as vendor code.

### UI components import from *versioned* npm specifiers, aliased in Vite

Files under `src/components/ui/` (and a couple of toast imports in `App.tsx`/`AuthScreen.tsx`) contain imports like:

```ts
import { Slot } from "@radix-ui/react-slot@1.1.2";
import { cva } from "class-variance-authority@0.7.1";
import { toast } from "sonner@2.0.3";
```

Those `@version`-suffixed module specifiers are **not real npm package names**. `vite.config.ts` maps each one back to the unversioned package via `resolve.alias`. When adding a new shadcn component or editing existing ones:
- Either keep the versioned import style and add a matching alias in `vite.config.ts`, **or** rewrite imports to the plain unversioned form (`@radix-ui/react-slot`).
- Do not "fix" these imports en masse without understanding the alias map — TypeScript may complain in editors but Vite resolves them at build time.

The path alias `@` → `./src` is also configured.

### Styling

- Tailwind v4. `src/index.css` is the precompiled Tailwind output (~110KB) imported by `main.tsx`.
- `src/styles/globals.css` holds CSS custom properties (theme tokens like `--primary`, `--destructive`) used by the shadcn components.
- Base font size is 14px (set on `:root` in `globals.css`).

### Assets

- `src/assets/` — chest PNGs and `key.png` (used as a custom hover cursor in `App.tsx`)
- `src/audios/` — `chest_open.mp3` (treasure) and `chest_open_with_evil_laugh.mp3` (skeleton). Imported as URLs in `App.tsx`.
- `src/results/` — reference screenshots, not used at runtime.

## Project guidelines

`src/guidelines/Guidelines.md` is a template with all rules commented out — there are no project-specific style/design rules in effect yet. If the user asks you to follow project guidelines, check whether they have populated this file first.

The `README.md` is a tutorial about *using Claude Code itself* on this repo (it walks through `/init`, `/clear`, `/compact`, plan mode, etc.) — it is not engineering documentation and should not be treated as a source of architectural truth.
