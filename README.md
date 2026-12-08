# 🎧 RiverNeil — a Spotify-style YouTube music player

<p align="center">
  <img src="public/icons/icon.svg" alt="RiverNeil icon" width="96" height="96" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/MUI-9-007fff?logo=mui&logoColor=white" alt="Material UI" />
  <img src="https://img.shields.io/badge/Cloudflare%20Pages-✓-f38020?logo=cloudflare&logoColor=white" alt="Cloudflare Pages" />
  <img src="https://img.shields.io/badge/Supabase-RLS-3ecf8e?logo=supabase&logoColor=white" alt="Supabase" />
</p>

RiverNeil is a browser-based music player that wraps YouTube's catalog in a
Spotify-like experience — dark MUI interface, discoverable home feed, real
search with suggestions, a queue you can drag to reorder, playlist
management, and OS-level media controls. It runs as a PWA and plays back
through the official YouTube IFrame Player API.

Live at **https://riverneil.pages.dev** — search a song and press play.

---

## ✨ Features

- **🎵 Search that feels native:** MUI autocomplete with debounced live
  suggestions (songs + artists), recent-search history, and
  Songs/Artists/Playlists result filters.
- **🏠 A home feed, not a bare search box:** mood/genre rows (chill, focus,
  workout, study, sleep, …) plus "New from artists you follow" and
  "Recently played" rows, each with skeleton loading and "See all" grids.
- **📻 Queue, autoplay, and up next:** drag-to-reorder queue with context
  actions (play next, move to top, remove), and related-video autoplay
  that keeps music going when the queue ends.
- **❤️ Library depth:** heart tracks into Liked Songs, see recently played,
  create/rename/share playlists with auto-generated 3×3 cover collages,
  and follow artists from their channel pages.
- **🎛️ Playback UI:** fixed player bar with seek/volume sliders, a full now
  playing view, keyboard shortcuts (space, arrows, n/p/s/r), and Media
  Session integration — lock-screen and headphone controls work.
- **📱 Installable PWA:** service worker + icons, works offline for the app
  shell and previously loaded content; mobile-first responsive layout.

## 🛠️ How It Works

```
You → React/MUI SPA (Cloudflare Pages)
        │
        ├─ /api/search, /api/suggest, /api/browse,
        │   /api/channel, /api/related, /api/discover
        │              │
        │              ▼
        │    Cloudflare Worker (proxy + cache, 5–10 min TTL)
        │              │
        │              ▼
        │    YouTube Data API v3 (key lives only in Worker secrets)
        │
        └─ Supabase (auth + user-owned data, RLS-enforced)
```

### Under the hood

- **Frontend:** React 19 + Vite + TypeScript (strict), Material UI 9 with a
  Spotify-dark theme (background `#121212`, green `#1db954`, 8px/4px/pill
  radii), `@dnd-kit` for drag-and-drop, `react-router-dom` for routes.
- **Worker:** a single Cloudflare Worker proxies every YouTube Data API call
  and caches responses (default 5 min; browse rows 10 min) to respect the
  daily quota. The API key is a Worker secret — it never reaches the
  frontend.
- **Data:** queue and settings persist to `localStorage`; playlists, liked
  songs, recently played, and followed artists are stored per-user in
  Supabase behind Row Level Security. Anonymous users start local and sync
  to their account on first sign-in (cloud wins on name collisions).
- **Auth:** email magic link (one-time code) or Google sign-in via Supabase.

## 🚀 Build and Run

Prerequisites: Node.js 20+ and npm.

```sh
npm install        # install dependencies
npm run dev        # Vite dev server → http://localhost:5173
npm run dev:worker # run the API Worker locally (wrangler)
```

Quality gates:

```sh
npm test           # Vitest — frontend + worker suites
npm run lint       # ESLint
npm run build      # tsc -b && vite build → dist/
```

### Deploying

The site auto-deploys to Cloudflare Pages from `main` (build `npm run
build`, output `dist`). The Worker is separate:

```sh
npm run deploy:worker
npx wrangler secret put YOUTUBE_API_KEY   # only Worker needs it
```

Wire the Worker to your Pages domain by routing `/api/*` to the Worker
(same-origin), or set `VITE_API_BASE_URL` to its `workers.dev` URL for
cross-origin use — CORS headers are already sent.

## 🔐 Privacy and Licensing

- **What leaves your browser:** search/discovery queries (to the Worker →
  YouTube), and your user-owned data (playlists, liked songs, history,
  follows) sent to Supabase when signed in. That data is private to your
  account via RLS.
- **Playback:** videos stream through YouTube's official IFrame Player API;
  RiverNeil does not download or re-host media. YouTube's terms apply to
  the underlying catalog and metadata.
- **Storage:** queue, settings, and anonymous library data stay in
  `localStorage` until you sign in and sync.
- **License:** this repository does not currently specify a license.

## 🤝 Credits

- **YouTube Data API v3** and the **YouTube IFrame Player API** provide the
  catalog, metadata, and playback.
- **Supabase** powers auth and row-level-secured user data.
- **Material UI**, **@dnd-kit**, and **react-router-dom** are the core
  frontend libraries.
- Built in the open with **Cloudflare Pages + Workers**, **Vite**,
  **Vitest**, and **ESLint/Prettier**.
