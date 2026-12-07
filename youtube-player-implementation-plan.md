# Web YouTube Music Player — Full Implementation Plan

**Project:** A browser-based YouTube music player ("YTM-lite").
**Stack:** Cloudflare Pages (frontend) + Cloudflare Worker (API proxy) + Supabase (database, auth, realtime).
**Status:** Draft — ready to execute.

---

## 1. What we are building

**MVP (Phase 4) delivers:**

- A music-player-style web app (dark glass UI — your existing aesthetic).
- YouTube search (title/artist) via the official YouTube Data API v3.
- Playback in the browser via YouTube IFrame Player API.
- A queue (now playing, next/prev, shuffle, repeat).
- Saved playlists that sync across devices (Supabase + login).
- No code required from you — I write everything.

**Honest limits (fixed, cannot be coded around):**

- True background / audio-only playback is NOT possible in a browser tab. Workaround at MVP: Picture-in-Picture popout. Full background audio needs a native app (that's what your Android ArchiveTune is for).
- YouTube API quota: 10,000 units/day free. A search costs 100 units; video detail costs 1 unit. ~100 searches/day is comfortable; we cache aggressively.

---

## 2. Architecture (who does what)

```
┌─────────────────────────────┐
│  Browser (phone/laptop)      │
│  React app (static SPA)      │
└──────────────┬──────────────┘
               │
        ┌──────▼──────┐
        │ Cloudflare   │   ← your static site lives here
        │ Pages        │
        └──────┬──────┘
               │
        ┌──────▼──────┐        ┌───────────────┐
        │ Cloudflare   │──────►│ YouTube Data    │
        │ Worker       │  API  │ API v3 (key    │
        │ (holds key)  │  key  │ lives here)     │
        └──────┬──────┘        └───────────────┘
               │
        ┌──────▼──────┐
        │ Supabase     │   ← users, playlists, settings
        │ (Postgres)   │
        └─────────────┘
```

**Rule of thumb:** the frontend never talks to YouTube directly. It always asks the Worker, which adds the API key server-side. Supabase talks to the browser directly for login + playlists (it has its own public keys — safe by design).

---

## 3. Free accounts you create (one-time, ~20 min total)

| #   | Service      | What you get                                   | Where                    |
| --- | ------------ | ---------------------------------------------- | ------------------------ |
| 1   | Cloudflare   | Pages hosting + Worker (free tier)             | cloudflare.com           |
| 2   | Google Cloud | YouTube Data API v3 key (free)                 | console.cloud.google.com |
| 3   | Supabase     | Project with Postgres + Auth (free tier)       | supabase.com             |
| 4   | GitHub       | Repo for code; Cloudflare auto-deploys from it | github.com               |

> I cannot create these for you (they require your identity/consent). I will walk you through each one step-by-step when we get there. Everything is free — no card required on these tiers.

---

## 4. Phase-by-phase roadmap

### Phase 1 — Scaffold & local player (I do 100%)

**Goal:** a working player on your Mac that plays YouTube search results, no accounts needed yet.

- [ ] Create project folder `ytm-lite/` in your workspace.
- [ ] React + Vite + TypeScript app (single-page).
- [ ] Core UI: search bar, results grid, now-playing bar, queue drawer, playlists.
- [ ] YouTube IFrame Player integration (plays in-page).
- [ ] Local queue persistence via `localStorage` (works before login exists).
- [ ] Dark/glass styling (reuse your GlassTune look).

**Exit check:** you open a local URL, search "Lo-fi", click a result, it plays with queue controls.

### Phase 2 — Cloudflare Worker (API key hidden)

**Goal:** searches stop hitting YouTube directly; the key becomes invisible.

- [x] Write Worker: endpoint `/api/search?q=...` → calls YouTube, returns results.
- [x] Place your YouTube API key in Worker secrets (never in the repo) — see
      `worker/.dev.vars.example` for local dev, `wrangler secret put` for prod.
- [x] Cache results in the Worker (5 min default, configurable) to save quota.
- [x] Frontend switched to call `/api/search` (Vite dev proxy included).

**Exit check:** app works the same as Phase 1, but DevTools shows calls only to your own domain.

### Phase 3 — Supabase accounts & synced playlists

**Goal:** log in; playlists sync across devices.

- [x] Supabase database schema (below) — apply via `supabase/migrations`.
- [x] Auth: email+OTP (one-time code).
- [x] API: create/list/delete playlists via Supabase client (RLS-enforced).
- [x] Schema: users, playlists, playlist_items.
- [x] Allow anonymous browsing; login unlocks cloud sync (local playlists
      upload on first sign-in; cloud wins on name collisions).

**Exit check:** add a playlist on your laptop, open phone, it's there after login.

### Phase 4 — Polish & real domain

**Goal:** public, shareable, fast.

- [ ] Deploy frontend to Cloudflare Pages (auto-deploy from GitHub).
      — ready: `npm run deploy:pages`, `_redirects` SPA fallback included.
- [ ] Deploy Worker (wrangler deploy) — ready: `npm run deploy:worker`.
- [ ] Custom domain: free default `ytm.pages.dev` or `music.yourname.com`.
- [x] Mobile-first responsive pass (this app will mostly be used on a phone).
- [x] PWA: installable app icon, offline access to saved playlists.

**Exit check:** open the public URL on your iPhone, log in, play a playlist.

### Phase 5 — Optional extras (later, one at a time)

- Lyrics (LRCLIB, like GlassTune did)
- "Radio" mode (auto-play similar videos)
- Collaborative queue (multi-user room)
- Stats (most played, etc. — needs more DB tables)

---

## 5. Data model (Supabase schema)

```sql
create table users (
  id uuid primary key references auth.users,
  created_at timestamptz default now()
);

create table playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

create table playlist_items (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references playlists(id) on delete cascade,
  video_id text not null,
  title text not null,
  channel text,
  position int not null,
  added_at timestamptz default now()
);
```

Security: Row Level Security on — a playlist is only readable/writable by its owner. Anonymous users get local-only playlists.

---

## 6. Key decisions (your call on 3)

1. **Login style:** email+OTP (simplest) vs Google sign-in (smoother). Recommendation: email+OTP first; add Google later.
2. **App name:** working title "YTM-lite" now, final name at Phase 4.
3. **Look:** reuse the dark glass aesthetic from GlassTune — confirm you want that.

---

## 7. What you must do at each phase (only these)

| Phase | You do                                                   | I do            |
| ----- | -------------------------------------------------------- | --------------- |
| 1     | Nothing                                                  | Everything      |
| 2     | Create Cloudflare account + Google API key (I guide you) | Everything else |
| 3     | Create Supabase project, paste URL/key into config       | Everything else |
| 4     | Approve deploy via Cloudflare (one click, I trigger it)  | Everything else |

---

## 8. Costs (all free)

| Service           | Free tier                    | Limits                     |
| ----------------- | ---------------------------- | -------------------------- |
| Cloudflare Pages  | Unlimited requests/bandwidth | None practical             |
| Cloudflare Worker | 100k requests/day            | 10ms CPU/request           |
| Supabase          | 500MB DB, 5GB bandwidth      | 2 projects                 |
| YouTube Data API  | 10k units/day                | ~100 searches/day budgeted |

Total monthly cost: $0.00

---

## 9. Risks & mitigations

| Risk                                                | Mitigation                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| YouTube API quota hit                               | Worker-side caching + rate limit + stale-results note                                            |
| YouTube ToS on embedding                            | Use official IFrame Player API (allowed); no scraping                                            |
| API key leak                                        | Key lives only in Worker secrets; restrict key to your Cloudflare domain in Google Cloud console |
| Supabase free-tier project pauses after 1 week idle | Low risk; optional daily ping to keep it warm                                                    |
| Browser background playback quirk                   | PiP popout feature at Phase 4                                                                    |

---

## 10. Acceptance criteria (how we know it's done)

- [ ] Public URL loads in <2s on 4G.
- [ ] Search + play works on iPhone Safari and desktop Chrome.
- [ ] YouTube API key never visible in browser DevTools network tab.
- [ ] Playlists survive logout/login and appear on a second device.
- [ ] Whole project runs at $0/mo.

---

## Next action

Phase 1, Step 1: I scaffold the project and build the local player. Say **"start Phase 1"** whenever you're ready.
