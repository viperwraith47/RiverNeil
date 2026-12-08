# Comprehension Report — RiverNeil (EGM Goldfish, Comprehension mode)

## What this codebase does
RiverNeil is a browser-based YouTube music player SPA (React 19 + Vite + strict TypeScript + Material UI dark theme) that mirrors a Spotify-style experience: search with live suggestions, a mood/genre home feed, artist pages, a draggable queue with shuffle/repeat/autoplay, playlists, liked songs, recently played, and followed artists. All YouTube catalog access is funneled through a Cloudflare Worker proxy (`worker/`) exposing `/api/search`, `/api/discover`, `/api/suggest`, `/api/browse`, `/api/channel`, `/api/related`, and `/api/health`; the Worker holds the YouTube Data API key server-side and caches responses (default 5 min, 10 min for browse). Playback uses the official YouTube IFrame Player API loaded at runtime. When signed out (or when Supabase env vars are missing), queue/settings and library data persist to `localStorage`; when signed in via Supabase (email OTP or Google), playlists, liked songs, recently played, and followed channels are read/written per-user through Supabase behind Row Level Security, and anonymous local playlists are uploaded on first sign-in (cloud wins on name collisions).

## How the codebase is organized
The repo is split into three clearly separated parts: `src/` for the frontend (`components/` UI, `hooks/` state/effects, `api/` client wrappers for the Worker and Supabase, `lib/` types/constants/queue/sync/format helpers, plus a global `youtube.d.ts` typing the IFrame player API), `worker/` for the Cloudflare Worker (`src/index.ts` router, `src/youtube.ts` upstream URL builders and response mappers, `src/cache.ts` Memory/Cloudflare cache backends, `wrangler.toml` with non-secret vars), and `supabase/migrations/` with four numbered SQL files defining tables, RLS policies, and an auth trigger. `package.json` documents dev/build/test/deploy scripts; `.env.example` and `worker/.dev.vars.example` document the environment variables; `public/_redirects` provides the SPA fallback. The README, `youtube-player-implementation-plan.md`, `spotfeature.md`, and `Material_3_UI.md` describe product intent, deployment, and design history, but several of these claims have no in-code counterpart (see findings).

---

## Findings

### 1. [Blocker] Deployment and CI have no in-repo trail — the "auto-deploy" claim is unverifiable from code
- **Affected scope:** `README.md` (Deploying section), `package.json` scripts, absence of `.github/workflows`.
- **Discrepancy:** README states the site "auto-deploys to Cloudflare Pages from main (build `npm run build`, output `dist`)" and that `/api/*` is "wired" to the Worker, but there is no CI configuration anywhere in the repo (no `.github/workflows`), no `wrangler.toml` at the repo root for Pages, and no configuration that binds the Worker route to the Pages domain. `npm run deploy:pages` requires a Pages project named `riverneil` to already exist in the account. A fresh engineer with no external access can trace how the app becomes reachable, how the Worker is published, or how the two are routed together. Everything after `npm run dev` is assumed external knowledge.

### 2. [Major] Browse categories are duplicated across app and worker with no linkage, and no test guards the coupling
- **Affected scope:** `src/lib/browse.ts:2-14` (`BROWSE_CATEGORIES`) vs `worker/src/index.ts:31-40` (`BROWSE_QUERIES`) and `worker/src/index.ts:127` (400 `UNKNOWN_CATEGORY`).
- **Discrepancy:** The two lists must be kept identical (8 slugs), but nothing in either file references the other and they live in different packages with different shape (title vs query string). Adding a category to `src/lib/browse.ts` alone makes the app navigate to a category the Worker rejects with a 400; adding it to the Worker alone makes a home row appear that errors. No test covers the contract. This is the single most likely silent break for an engineer extending the home feed.

### 3. [Major] The Worker is outside the type-check/build pipeline
- **Affected scope:** `package.json` (`build: "tsc -b && vite build"`), `tsconfig.json` (references only `tsconfig.app.json` and `tsconfig.node.json`), orphaned `worker/tsconfig.json`.
- **Discrepancy:** `npm run build` never type-checks `worker/`. The worker has its own strict `tsconfig.json` but no script or CI invokes it. A fresh engineer can commit worker type errors and every documented gate (`npm test`, `npm run lint`, `npm run build`) still passes; the errors only surface at `wrangler deploy`.

### 4. [Major] The Share feature directly contradicts the RLS privacy model, and nothing in code reconciles them
- **Affected scope:** `src/components/PlaylistDetail.tsx` (ShareButton with `url: ${window.location.origin}/playlist/${playlist.id}`), `supabase/migrations/0001_cloud_playlists.sql` (select policy `auth.uid() = owner_id`), `README.md` (advertises "share playlists"), `src/AppDeepLink.test.tsx:75` (test even asserts the "This playlist is private" wall).
- **Discrepancy:** The UI and README promise shareable playlist links, but the database makes every playlist invisible to anyone but the owner. A shared link opened by another user (or by the owner signed out) renders "This playlist is private" with a login button — sharing is effectively dead. Nothing in code, comments, or the migration notes this; a fresh engineer would reasonably treat share as a working feature and discover the contradiction only at runtime.

### 5. [Major] Liked songs and recently played are silently lost on first sign-in (asymmetric with playlists)
- **Affected scope:** `src/hooks/useLikedSongs.ts`, `src/hooks/useRecentlyPlayed.ts` vs `src/lib/sync.ts` (`mergeLocalIntoCloud`) and `src/App.tsx:301`.
- **Discrepancy:** Playlists have an explicit anonymous→cloud merge on login, but liked songs and recently played have none: the hooks switch to cloud rows whenever a user exists and never upload the localStorage backlog. A user who hearted tracks anonymously loses them on sign-in with no message and no code comment. The asymmetry is only discoverable by reading `sync.ts` alongside both hooks; nothing guards or documents the data loss.

### 6. [Major] Demo-mode artifacts are stored as cloud data and later poison real-mode calls
- **Affected scope:** `src/api/youtube.ts:159-179` (`slugify`/`demoChannels` minting ids like `channel-lofi-girl`), `src/hooks/useFollowedChannels.ts` (persists channel id as-is), `src/hooks/useFollowedFeed.ts` (calls `fetchChannel(channel.id)`).
- **Discrepancy:** In demo mode (`VITE_DEMO_MODE=true`), following an artist stores a synthetic `channel-<slug>` id in Supabase. If `VITE_DEMO_MODE` is later set to false, the followed feed sends those fake ids to the real Worker, which forwards them to the YouTube API → upstream error surfaced in the UI. No code guards against mixing modes or validates channel ids before persisting, and no comment warns that demo-mode follows corrupt production data.

### 7. [Major] Supabase external setup (providers, migration application) is assumed with no in-code guard
- **Affected scope:** `src/api/supabase.ts:7-10` (`isSupabaseConfigured` only checks URL/key non-empty), `src/hooks/useAuth.ts`, `supabase/migrations/*`.
- **Discrepancy:** `configured` is true whenever the two env vars are non-empty, even if email OTP or Google OAuth are not actually enabled in the Supabase dashboard (a dashboard-only step with no code trace) — users then see raw `AuthApiError` text. The migrations are self-contained SQL but the repo has no script, npm command, or documented CLI invocation for applying them; a fresh engineer cannot determine the "how" of setting up the database from the repo.

### 8. [Nit] `browseCategoryTitle()` is dead code, and browse page headers render raw slugs
- **Affected scope:** `src/lib/browse.ts:15` vs `src/api/youtube.ts:116` (`return { category: data.category, title: category, ... }`).
- **Discrepancy:** The helper exists precisely to turn slugs into titles ("chill" → "Chill") but is never used; `BrowseView` renders `row.title`, which is the raw slug in real mode. Either the helper should be wired in or removed; today it's a misleading in-code trace.

### 9. [Nit] AGENTS.md's `npx wrangler dev` command is stale and will fail from the repo root
- **Affected scope:** `AGENTS.md` (Development Commands) vs `package.json` (`dev:worker: "wrangler dev -c worker/wrangler.toml"`).
- **Discrepancy:** The worker's config lives at `worker/wrangler.toml`; running bare `npx wrangler dev` from the root finds no config. The correct invocation exists as an npm script but the repo guideline points at the broken form.

### 10. [Nit] The in-repo plan promises a rate limit the Worker never implements
- **Affected scope:** `youtube-player-implementation-plan.md:197` ("Worker-side caching + rate limit") vs `worker/src/index.ts` (no rate limiting logic).
- **Discrepancy:** The shipped plan doc names rate limiting as the quota mitigation, but the Worker only caches. A fresh engineer reading the plan for architecture context will assume protection that does not exist; the daily YouTube quota is protected solely by TTL caching and maxResults caps.

### 11. [Nit] Demo/offline expectations vs unconditional network dependency of the player
- **Affected scope:** `src/api/youtube.ts:22-32` (`loadYouTubeIframeApi` always loads from youtube.com), `index.html` (Google Fonts), `vite.config.ts` (PWA workbox).
- **Discrepancy:** `VITE_DEMO_MODE=true` implies a self-contained experience, but playback still requires network access to `youtube.com` (IFrame API + media), and even the app shell depends on Google Fonts over the network. Nothing in code tells a fresh engineer that "demo mode" is data-only, not offline-capable.

### 12. [Nit] No shared types between app and worker; contract duplicated by copy-paste
- **Affected scope:** `src/lib/types.ts` (Video/Channel) vs `worker/src/youtube.ts` (identical interfaces re-declared).
- **Discrepancy:** The two ends of the network contract define the same shapes independently, with no comment or shared module tying them. Any drift (a new field, renamed property) breaks the JSON contract silently; nothing in the test suite asserts cross-package shape parity.
