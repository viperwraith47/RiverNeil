# RiverNeil

A browser-based YouTube music player. React + Vite + TypeScript (Cloudflare
Pages), with a Cloudflare Worker proxy for the YouTube Data API and Supabase
for auth + synced playlists. See `youtube-player-implementation-plan.md` for
the full roadmap.

## Status: Phase 2 (Cloudflare Worker proxy)

- Search + results grid, now-playing bar, queue drawer, local playlists.
- Playback via the official YouTube IFrame Player API.
- Queue + playlists persist to `localStorage` (no account needed yet).
- Dark glass UI.
- All YouTube API calls go through the Worker (`/api/search`); the API key
  lives only in Worker secrets, never in the frontend.
- Results are cached in the Worker for 5 minutes to protect the daily quota.

## Running locally (Phase 2)

You need a YouTube Data API v3 key (Google Cloud Console). It stays on your
machine — nothing is committed:

1. `cp worker/.dev.vars.example worker/.dev.vars` and paste your key into
   `YOUTUBE_API_KEY=`.
2. Terminal 1: `npm run dev:worker` — starts the Worker on
   `http://localhost:8787`.
3. Terminal 2: `npm run dev` — Vite dev server on `http://localhost:5173`,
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
