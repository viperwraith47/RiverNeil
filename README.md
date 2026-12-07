# RiverNeil

A browser-based YouTube music player. React + Vite + TypeScript (Cloudflare
Pages), with a Cloudflare Worker proxy for the YouTube Data API and Supabase
for auth + synced playlists. See `youtube-player-implementation-plan.md` for
the full roadmap.

## Status: Phase 4 (polish + deployment-ready)

- Search + results grid, now-playing bar, queue drawer, local playlists.
- Discover tab with trending music (YouTube's most-popular chart for the
  music category), cached and served through the Worker like search.
- Playback via the official YouTube IFrame Player API.
- Queue persists to `localStorage`; playlists work anonymously and sync to
  your account when signed in (email + one-time code, no password).
- Cloud playlists live in Supabase with Row Level Security — each user only
  sees their own. Anonymous local playlists are uploaded on first sign-in
  (cloud wins if names collide).
- Dark glass UI.
- All YouTube API calls go through the Worker (`/api/search`,
  `/api/discover`); the API key lives only in Worker secrets, never in the
  frontend.
- Results are cached in the Worker for 5 minutes to protect the daily quota.
- **PWA**: installable (manifest + icons + service worker), works offline for
  the app shell and locally saved playlists once visited.
- Mobile-first responsive layout with safe-area support (notch / home
  indicator), touch-friendly targets, and hover-free play affordances on
  touch devices.

## Deploying (Phase 4)

You need Cloudflare (account) and a GitHub repo wired to Cloudflare Pages.
Everything below is code-side and ready — the only missing pieces are your
accounts and one-click approvals.

1. **Push this repo to GitHub.**
2. **Cloudflare Pages** — create a new Pages project connected to the repo
   (Framework preset: Vite; build command `npm run build`; output directory
   `dist`). The public site deploys automatically on every push.
3. **Worker** — from this directory, log in once and deploy:

   ```sh
   npx wrangler login
   npm run deploy:worker
   npx wrangler secret put YOUTUBE_API_KEY
   ```

4. **Wire the search API** — pick one:
   - _Same origin (recommended):_ add a Worker route on your Pages domain for
     `/api/*` (`wrangler routes` → pattern `https://<your-domain>/api/*`,
     worker `riverneil-api`). The app already calls `/api/search` on its own
     origin, so no env vars are needed.
   - _Cross-origin:_ set `VITE_API_BASE_URL=https://riverneil-api.<you>.workers.dev`
     (build-time env) — the Worker already sends CORS headers.
5. **Custom domain** — add it in Cloudflare Pages → Custom domains.
6. **Verify** — open the public URL on an iPhone, add to Home Screen
   (installable), log in, and play a playlist.

Install the app on a phone via the browser menu (Add to Home Screen /
Install). Audio playback stays in the tab; use the PiP popout for a
mini-player while you browse.

## Running locally

You need a YouTube Data API v3 key (Google Cloud Console). It stays on your
machine — nothing is committed:

1. `cp worker/.dev.vars.example worker/.dev.vars` and paste your key into
   `YOUTUBE_API_KEY=`.
2. (Optional, for cloud sync) Create a free Supabase project, run the schema
   in `supabase/migrations/0001_cloud_playlists.sql` (SQL Editor), then copy
   the project URL and anon key into `.env.local`:

   ```
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your-anon-key>
   ```

   Sign-in uses email + one-time code — no password setup needed.

3. Terminal 1: `npm run dev:worker` — starts the Worker on
   `http://localhost:8787`.
4. Terminal 2: `npm run dev` — Vite dev server on `http://localhost:5173`,
   proxying `/api/*` to the Worker.

Open `http://localhost:5173`, search, and confirm the Network tab only shows
requests to `localhost:5173` — never to `googleapis.com`.

## Demo mode

Set `VITE_DEMO_MODE=true` in `.env.local` to search the built-in catalog
(`src/lib/sampleData.ts`) instead of the Worker — handy when you have no API
key handy. The `demo mode` badge in the header shows when this is active.

## Commands

- `npm install` — install dependencies.
- `npm run dev` — start the Vite dev server (http://localhost:5173).
- `npm run dev:worker` — start the Cloudflare Worker locally (port 8787).
- `npm run deploy:worker` — deploy the Worker to Cloudflare (Phase 4).
- `npm run build` — type-check and produce a production build.
- `npm run preview` — serve the production build locally.
- `npm test` — run the Vitest suite.
- `npm run lint` — ESLint.
- `npx prettier --write .` — format.
