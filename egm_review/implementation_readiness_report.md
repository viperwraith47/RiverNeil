# Implementation Readiness Report (Stage 9)

## Implementation Readiness

# RiverNeil — Implementation Readiness Review (EGM Goldfish, Stage 9)

**Reviewer:** Implementation Readiness Goldfish (Technical Lead / Implementing Engineer)
**Mode:** READ-ONLY audit of the shipped codebase against `spotfeature.md`, `youtube-player-implementation-plan.md`, `README.md`, and the Stage 5–8 review reports.
**Scope:** `src/`, `worker/`, `supabase/migrations/`, `package.json`, `vite.config.ts`, `tsconfig*`, `public/_redirects`, docs.
**Verification run (read-only):**
- `npm run lint` — clean.
- `npm run build` (`tsc -b && vite build`) — passes; warns `dist/assets/index-*.js` is 1,037 kB (gzip 310 kB, >500 kB chunk threshold).
- `npm test` (default config) — **9 timeouts across 5 files** on a loaded machine (App, AppDeepLink, PlaylistDetail, RecentlyPlayedRow, +2). Serial re-run `npx vitest run --testTimeout=20000 --maxWorkers=1` — **209/209 pass in 37 files (59s)**. Failures were flaky timeouts, not deterministic logic failures (see T1).
- `git log` — feature commits F8–F16 + fixes; no `.github/`; no CI anywhere.
- Secret hygiene — `.env.local` / `worker/.dev.vars` contain only expected keys, gitignored, no secret in `git log`.

---

## Verdict

**No blockers.** The app builds, lints, passes all 209 tests (serially), and ships real feature coverage for every F1–F16 spec item. The secret boundary, Worker proxy + cache, queue core, and RLS schema are sound.

**However, the implementation is NOT ready to be called done.** Six Major risks from Stages 5–8 are still live in code (queue-audio desync, silent/one-shot sync, non-transactional playlist rewrites, split-brain store fallback, dead UI filters, share-vs-RLS contradiction), and this review adds a new finding the earlier stages underweighted: the test suite is flaky under default execution (T1). An engineer inheriting this repo today cannot safely ship it as a public product without first addressing M1–M6.

---

## 1. Requirement coverage — F1–F16 vs. what the code ships

| Spec item | Status | Evidence / gap |
| --- | --- | --- |
| F1 theme/tokens/providers | ✅ | `src/theme.ts`, `AppProviders.tsx`, theme tests pass. |
| F2 app shell + router | ✅ | `Sidebar`/`TopBar`, routes in `App.tsx:849-893`. |
| F3 card grids | ⚠️ partial | `VideoCard`/`VideoGrid` implement hover-play; **but the duration badge (spec'd everywhere) only appears on Discover** — search/browse/channel/related results carry no `duration` (`worker/src/youtube.ts:134-150`, `mapSearchItems` never requests `contentDetails`). Consequences: `totalDuration` renders `0:00` on playlist/liked headers (`PlaylistDetail.tsx:46`, `LikedSongsView.tsx:35`). |
| F4 player bar / F5 dialog / F6 queue / F7 shortcuts | ✅ with bugs | Implemented and tested. F7 has a real defect: Space `preventDefault` hijacks focused buttons (N1). Queue reorder works but shares the delete+insert rewrite risk for playlists (M2). |
| F8 search + history + filters | ⚠️ partial | Autocomplete, history (cap 8), debounce all present. **The "Artists" filter can never return results** (search only maps `id.videoId`; `ResultsGrid.tsx:124-129` hardcodes "No artists found"). **The "Playlists" filter is doubly dead** (`ResultsGrid.tsx:46` defaults to `[]`; `App.tsx` never passes `playlists`/`onOpenPlaylist`; rows are `disabled` at `ResultsGrid.tsx:109`). |
| F9 browse home feed | ⚠️ | Implemented, but costs 8 parallel searches on cold load (M1) and the category lists are duplicated app/worker with no parity test (N4). |
| F10 artist pages | ⚠️ | Renders header/play/shuffle/upload grid. **"Top tracks" is actually "latest uploads"** (`worker/src/youtube.ts:91-101` `order=date`; `ArtistPage.tsx:122` first 5). **"— followers" is a literal placeholder** (`ArtistPage.tsx:150`). |
| F11 related/autoplay | ⚠️ | Implemented; both autoplay race directions present (M4). |
| F12 liked / F13 recent / F16 follow | ⚠️ | Implemented per-row; **anonymous→cloud migration exists only for playlists** — liked/recents/follows switch stores at sign-in and the localStorage backlog is silently stranded (M6). |
| F14 playlist detail | ⚠️ | Full CRUD present. Non-transactional reorder rewrite + stale-closure positions (M2). "Play next" is implemented as "move up one row" (`PlaylistDetail.tsx:253-255`) — not "play immediately after current" semantics (N5). |
| F15 collage/share/deep links | ⚠️ | Collage + clipboard/share button work. **Share links are dead for anyone but the owner** — RLS select is owner-only (`0001_cloud_playlists.sql`), and a non-owner (or signed-out owner) hits the "This playlist is private" wall (`PlaylistDetail.tsx:141-146`). README advertises sharing (M9). |

**Spec-declared-but-missing:** "realtime" sync (plan §2) — no Supabase subscription anywhere; rate limiting (plan §9 risk table) — none; stale-results note on quota failure — none.

---

## 2. Correctness and data-integrity risks

### M1. [Major] The Worker is an unthrottled public proxy, and the quota math fails under ordinary use
- `worker/src/index.ts:61` and `:410` set `Access-Control-Allow-Origin: *` on every response incl. `OPTIONS`. No rate limiting exists anywhere in `worker/`.
- `validateQuery` (`worker/src/index.ts:218-235`) rejects only empty and >255 chars — **a 1-character query is legal and fires 2 upstream calls (200 units)**.
- Unit economics: browse cold load = 8 × 100 = 800 (`src/hooks/useBrowse.ts:23-40`); suggest = 2 × 100 per debounced keystroke (`worker/src/index.ts:303-330`; client debounce 300ms `SearchBar.tsx:82`); channel = 100 + 1 = 101; related = 100 per track change (`useRelatedVideos.ts`) — every track hop in a listening session costs ~100 units on cold cache. A heavy listening/searching day can exhaust the 10k-unit budget without any abuse.
- No stale-serve fallback: on upstream 403/429 the Worker returns 502 and the UI degrades to errors (N6).

### M2. [Major] Three distinct data-loss windows in playlist/library writes
- `replacePlaylistItems` (`src/hooks/useCloudPlaylists.ts:173-210`) is delete-all → insert-all, non-transactional. If the insert fails after the delete succeeds, the server playlist is empty while the optimistic UI still shows items until refresh.
- Stale-closure `position` math: `appendToPlaylist` and `saveToPlaylist` compute `position` from the render-closure snapshot (`useCloudPlaylists.ts:161`, `:240`). Two rapid saves produce duplicate `position` values and ambiguous ordering.
- `recordPlay` (cloud) updates the optimistic `recents` list **without rollback** on upsert error (`src/hooks/useRecentlyPlayed.ts:90-110`): the UI shows a track that never persisted.

### M3. [Major] Queue state and audio desync — no stop path
- Removing the current track re-indexes the queue without re-cueing audio (`App.tsx:492-498`): the old video keeps playing while the UI highlights a different item.
- Clearing the queue sets `EMPTY_QUEUE` (`App.tsx:896`) but never pauses — the iframe keeps playing with no visible pause control.
- `useYoutubePlayer.ts` exposes `loadVideoById`/`cueVideoById`/pause/play/seek/volume — **there is no `stopVideo()` anywhere**.

### M4. [Major] Autoplay race, both directions (`App.tsx:345-372`)
- Resurrection: if the user clears the queue while the related-fetch is in flight, `autoplayQueue(EMPTY, related)` succeeds and **auto-plays music the user just dismissed**.
- Stale-ref: if the fetch resolves before the post-render ref effect updates `queueRef`, `autoplayQueue` sees the pre-advance state and silently drops related videos (masked by the `updated === queueRef.current` early return).

### M5. [Major] Split-brain dual-store fallback while signed in
- `cloudActive = configured && user && loaded && !error` (`App.tsx:273-275`); `playlists = cloudActive ? cloud.playlists : localPlaylists` (`:275`). During any cloud fetch failure, a signed-in user's edits land in `localStorage` (handlers branch on `cloudActive` at `App.tsx:530-645`), vanish when the cloud recovers, and are then overwritten by the sign-out backfill (`App.tsx:283-291`). The store switch is invisible to the user.

### M6. [Major] Anonymous library data silently stranded on sign-in
- Playlists migrate via `mergeLocalIntoCloud` (`src/lib/sync.ts:21-30`); liked songs, recents, and follows switch wholesale (`useLikedSongs.ts:37`, `useRecentlyPlayed.ts:74-78`, `useFollowedChannels.ts:77`). The README's "anonymous users start local and sync to their account on first sign-in" is false for three of four stores. No message, no code comment.

### M7. [Major] The sync upload is one-shot, silent, and its comment is wrong
- `syncedRef` is set `true` before the upload loop (`App.tsx:299`); the catch is empty (`App.tsx:310-316`). The comment at `App.tsx:311` claims "errors surface via cloud.error in the playlists panel" — **the upload path never sets `cloud.error`**. A transient network blip during first login permanently skips the migration for that session.
- (Correction to earlier reports: *fetch* errors do surface — `PlaylistsPanel` receives `cloudError={cloudActive ? null : cloud.error}` at `App.tsx:812` — but only on the `/playlists` route, and only while the store has silently switched to local.)

### M8. [Major] Dead UI filters
- Artists filter always renders "No artists found" (`ResultsGrid.tsx:124-129`); Playlists filter is unreachable (`ResultsGrid.tsx:46`, `:109`; no props from `App.tsx`). The F8 spec promised working Songs/Artists/Playlists filters.

### M9. [Major] "Top tracks" and follower counts are fabricated
- `ArtistPage.tsx:122` slices the first 5 of `order=date` uploads and labels them "Top tracks"; `ArtistPage.tsx:150` renders the literal string "— followers". There is no view-count ordering and no follower count anywhere.

### M10. [Major] Share feature contradicts the privacy model
- ShareButton builds `${origin}/playlist/${id}` (`PlaylistDetail.tsx:256`); migration `0001` select policy is owner-only. A non-owner (or signed-out owner) sees "This playlist is private" (`PlaylistDetail.tsx:141-146`). The feature is dead for its stated audience; nothing reconciles this.

---

## 3. Test coverage adequacy

### T1. [Major] Test suite is flaky under default execution
- Default `npm test` spawns 37 workers (~6s startup each) with a **5s default per-test timeout**. On a loaded machine (my first run with a concurrent build) 9 tests timed out across 5 files; a re-run with the same default failed a *different* set (App, AppDeepLink). Serial run with `--maxWorkers=1 --testTimeout=20000` passes 209/209 in 59s. The failures are environmental, but a 5s timeout + 37 workers means the documented `npm test` gate is unreliable on busy hardware and would produce false reds in any CI that runs it.
- Runtime: ~60s serial, ~280s parallel under load — slow for 209 tests.

### T2. Coverage strengths
- Pure queue functions (`src/lib/queue.test.ts`), sync merge, collage, theme, and the Worker endpoints (routing, search, suggest, browse, channel, related, caching) are genuinely well tested. Worker tests mock upstream fetch and verify cache HIT/MISS correctly.

### T3. Coverage gaps (no tests for)
- `replacePlaylistItems` atomicity and stale-closure position collisions (M2).
- The autoplay resurrection/stale-ref races (M4).
- Keyboard-shortcut vs. focused-button interaction (N1).
- Cross-package app↔worker contract (Video/Channel shapes, browse slugs) — duplicated by hand in `src/lib/types.ts` and `worker/src/youtube.ts:1-13` with no parity test (N4).
- Minimum-query-length enforcement (none exists).
- localStorage-full behavior (`useLocalStorage.ts:20-26` swallows writes), PWA/service-worker behavior, and any end-to-end flow (no browser/e2e suite at all).

---

## 4. Error handling

- **Silent failures:** sync upload (M7), autoplay (by design, acceptable), localStorage writes, `replacePlaylistItems` catch in `handleReorderPlaylist`/`handleRemovePlaylistTrack` (`App.tsx:527` `void ...catch(() => {})`).
- **Raw upstream errors leaked to a public CORS-`*` client:** `upstreamError` echoes YouTube's error message + reason into the response (`worker/src/index.ts:374-394`) and the UI displays it — leaks quota/internal detail and shows confusing API text.
- **Discover has no retry and loads once per session:** `discoverLoadedRef` (`App.tsx:406-407`) + error state without a retry affordance (`DiscoverPanel.tsx:34-41`). First failure bricks the tab for the session.
- **Demo-mode data poisons real mode:** demo mode mints synthetic channel ids (`src/api/youtube.ts:159-179`, `channel-<slug>`) that `useFollowedChannels` persists to Supabase; if demo mode is later turned off, `useFollowedFeed` sends those fake ids to the real Worker → upstream error surfaced in UI. No guard or comment.

---

## 5. Operational readiness

- **Secrets:** correct. YouTube key only in Worker env; `.env.local`/`worker/.dev.vars` gitignored; cache keys are the upstream URL (key passed via header, never in the key).
- **Deployment trail:** `npm run deploy:pages` (`wrangler pages deploy dist --project-name riverneil`) and `npm run deploy:worker` exist; `public/_redirects` SPA fallback exists; `worker/wrangler.toml` names the Worker. **But there is no CI (no `.github/`), no Pages build config in the repo, and no binding of `/api/*` to the Worker** — a fresh engineer cannot reproduce the "auto-deploys from main / live at riverneil.pages.dev" claim from the repo.
- **Worker is outside every build/type-check gate:** `package.json` `build = "tsc -b && vite build"`; root `tsconfig.json` references only app + node; `worker/tsconfig.json` is orphaned. Worker type errors pass `npm test`, `npm run lint`, and `npm run build` and surface only at `wrangler deploy`.
- **Supabase setup is not reproducible from the repo:** migrations are self-contained and RLS-correct, but there is no apply script/command, and email-OTP/Google providers are dashboard-only assumptions (`src/api/supabase.ts:7-10` only checks env non-empty — a configured-flag that can be true while auth is actually broken).
- **Quota budget (see M1):** the only mitigations today are TTL caching. There is no throttle, no min-length, no stale-serve, no warm cache, and no graceful-degradation tier.

---

## 6. Nits

- **N1** Keyboard Space steals button activation: `useKeyboardShortcuts.ts:40-42` calls `preventDefault()` for any non-editable target, including focused buttons — pressing Space on a focused control toggles playback instead of activating the button.
- **N2** Media Session artwork declares `640x360` `image/jpeg` while actual thumbnails are `mqdefault` (320×180) (`useMediaSession.ts:23`).
- **N3** Autoplay appends related videos to the persisted queue unbounded; localStorage write failures are swallowed (`useLocalStorage.ts:20-26`); a long session can hit the ~5MB quota and silently lose persistence.
- **N4** Browse category slugs duplicated in `src/lib/browse.ts:2-14` and `worker/src/index.ts:31-40` with no parity test; adding one to one side silently 400s the other. `browseCategoryTitle` is dead code (`src/lib/browse.ts:15`) and real-mode browse headers render raw slugs (`src/api/youtube.ts:124-129` sets `title: category`).
- **N5** `handleNext`/`handlePrevious` never call `recordPlay`, so skipping tracks doesn't update Recently Played even though F13 says history is recorded on play.
- **N6** Doc drift: README badge renders literal `TypeScript-strict-3178c6` (`README.md:9`); implementation plan promises realtime and rate limiting that don't exist; `AGENTS.md`'s `npx wrangler dev` fails from repo root (correct form is `npm run dev:worker`).
- **N7** Build output is a single 1.04MB JS chunk (310kB gzip) with no code-splitting — matters on 4G, given the plan's "<2s on 4G" acceptance criterion is unmeasurable from the repo.

---

## 7. What is right (kept brief)

- Secret boundary honored; YouTube key never reaches the frontend.
- Schema + RLS coherent across all four migrations; owner-only policies; FK cascades; auth trigger sound.
- `src/lib/queue.ts` is pure, well-tested, and correctly reused; the reorder index bookkeeping is careful.
- Worker proxy + dual cache backends (Memory/Cloudflare) correct; cache keys exclude the key; TTLs sane (5 min default, 10 min browse).
- Unit/component tests are real and colocated; build/lint green.
- Collage, debounce, optimistic toggle patterns in liked/follow hooks are implemented as specified.

---

## 8. Priority remediation order (highest leverage first)

1. Close the data-loss windows: rollback in `recordPlay`, atomic `position` updates instead of delete+insert, generation-guard autoplay, and never swap stores while authenticated (M2/M4/M5).
2. Make the sync story truthful: surface upload failures with retry, migrate all four stores, reconcile with the README (M6/M7).
3. Treat quota as a first-class resource: min-length + throttle, restrict CORS to app origins, omit raw upstream errors, stale-serve on 403/429 (M1/N6).
4. Stop the audio desync: add `stopVideo()` and drive it whenever `currentVideo(queue) === null` (M3).
5. Decompose `App.tsx` and unify the three cloud hooks / two sortable lists / dead-filter cleanup (M8).
6. Harden the gate: thread the Worker through `npm run build`, add CI, and raise/lengthen test timeouts or serialize workers (T1).

---

**Bottom line:** functional, well-tested-in-isolation, and architecturally sound foundation — but with several Major correctness, trust, and quota risks that the earlier reviews already flagged and that remain unfixed. Treat this as "conditionally ready": shipable for a private/personal deployment, not yet for a public one without M1–M6.


---

## Codebase Details

# RiverNeil — Codebase-Details Deep Dive (EGM Goldfish, Stage 9)

**Reviewer:** Codebase Details Goldfish
**Mode:** REVIEW (document/code audit) — READ-ONLY; no files modified.
**Scope:** `worker/src/*`, `src/api/supabase.ts`, `src/hooks/useCloudPlaylists.ts`,
`useLikedSongs.ts`, `useRecentlyPlayed.ts`, `useFollowedChannels.ts`,
`useYoutubePlayer.ts`, `src/App.tsx`, `supabase/migrations/*`, `src/api/youtube.ts`,
`src/lib/{queue,sync,format}.ts`, `package.json`, tsconfigs.
**Independent verification performed:** full-file reads with line refs; `npx tsc -b`
(app: passes); `npx tsc -p worker/tsconfig.json` (worker: **fails, 9 errors**);
two full `npm test` runs (first: 195/209 with 14 timeouts in 6 files under load;
second: 209/209 in 49s); isolated rerun of a representative timed-out test; `git log` scan.

---

## A. Worker (`worker/src`) — proxy, cache, quota, error mapping, CORS, validation

### A1. [Blocker] The Worker does not type-check, and its errors ship to production
- **Scope:** `worker/src/index.ts:96,111,145,194,203,325-326,347,359`; `package.json` `build` script; `tsconfig.json` (root) vs `worker/tsconfig.json`.
- **Evidence (fresh run):** `npx tsc -p worker/tsconfig.json` fails with 9 errors:
  - `TS2345`: `unknown` not assignable to `YouTubeSearchResponse`/`YouTubeVideoResponse` at `index.ts:96` (`/api/search`), `:111` (`/api/discover`), `:145` (`/api/browse`), `:194` (`/api/related`), `:203` (related fallback). `fetchUpstreamJson` returns `UpstreamResult` whose `data` is `unknown`; `handleCachedEndpoint` receives it as `unknown` and passes it to `mapSearchItems(data)`/`mapPopularItems(data)` without a cast.
  - `TS2339`: `Property 'data' does not exist on type 'UpstreamResult'` at `:325-326` (`handleSuggest`) and `:347,359` (`handleChannel`). After a `for` loop over `[videoResult, channelResult]`, TypeScript cannot narrow the union `{status:"config"}|{status:"upstream"}|{status:"ok"}` (narrowing only applies inside the loop body), so `result.data` is illegal outside it.
- **Why it ships:** the root `tsconfig.json` references only `tsconfig.app.json`/`tsconfig.node.json`; `package.json` `build` = `tsc -b && vite build` never invokes the worker project. `wrangler deploy` bundles with esbuild, which strips types without checking. The worker currently **cannot** be proven type-correct, and the failure mode is silent.
- **Impact:** a future worker edit that type-brokenly changes `UpstreamResult` or the mapper signatures deploys to production unnoticed; the "build clean" claim in `README.md`/`spotfeature.md` is false for the worker half of the repo.

### A2. [Major] No rate limiting; no minimum query length; public wildcard-CORS quota-burn surface
- **Scope:** `worker/src/index.ts:57-67` (`OPTIONS` wildcard), `:61,410` (`Access-Control-Allow-Origin: *` on every response), `:218-242` (`validateQuery` accepts any 1–255 char string), `:303-328` (`handleSuggest`).
- `validateQuery` rejects only empty or >255 chars. A 1-character query fires 2 upstream searches (video + channel) = ~200 units; scripted clients bypass the 300ms client debounce entirely.
- `handleSuggest` runs both upstream fetches with `Promise.all` (`:316-319`): if either fails, the whole suggest request fails even though the other half succeeded.
- No IP/global throttle exists anywhere in `worker/`; the implementation plan's "Worker-side caching + rate limit" mitigation is half-realized (caching only).

### A3. [Major] Upstream errors are flattened to 502, raw YouTube error text is leaked, and no stale-serve fallback exists
- **Scope:** `worker/src/index.ts:374-391` (`upstreamError`), `worker/src/youtube.ts:189-202` (`extractUpstreamError`), `:249-277` (`fetchUpstreamJson`).
- Every non-2xx upstream response (including quota 403/429, 400 bad request, 404) becomes `502` with `code: "UPSTREAM_ERROR"`; the client cannot distinguish quota exhaustion from a typo'd videoId.
- `extractUpstreamError` echoes YouTube's raw error message (e.g., `rateLimitExceeded` detail) to **any** origin because CORS is `*` — internal API state is public.
- The plan promises a "stale-results note" on quota failure; no TTL metadata is stored with cached values and no stale-serve path exists (`fetchUpstreamJson` returns `{status:"upstream"}` on any miss+non-OK). When the 10k-unit daily budget is exhausted, every endpoint hard-fails for the rest of the day.

### A4. [Major] Related-video failure silently falls back to a second expensive title search
- **Scope:** `worker/src/index.ts:186-209`; `src/api/youtube.ts:129-140` (`fetchRelated` always sends `q = video.title`); `src/hooks/useRelatedVideos.ts:23` (`fetchRelated(video.id, video.title)`).
- When `/api/related` fails (quota, bad videoId, or just "no related results"), the worker automatically runs a brand-new 100-unit title search and returns it as if it were related content. A failed related fetch therefore costs **200 units** and silently substitutes broad, low-relevance results for "related", with no flag to the client. Combined with A2, one listening session can spend 200 units per track transition on the cold path.

### A5. [Major] `/api/browse` cold cost is paid on every app load, not just Home
- **Scope:** `src/App.tsx:252` (`const browse = useBrowse();` inside `AppRoutes`), `src/hooks/useBrowse.ts:23-40` (`Promise.all` over all 8 categories).
- `useBrowse` executes at the `AppRoutes` level, so **any** route load (`/search`, `/playlist/:id`, …) fires all 8 category searches in parallel ≈ 800 units on a cold cache. It is not gated on the Home route. That is 8% of the daily quota per cold app open.

### A6. [Nit] Cache mechanics
- `json()` always sets `Cache-Control: no-store` (`index.ts:411`), so the `cf-cache-status: HIT` header (`:299`) is decorative; manual-cache hits are served from `caches.default`/MemoryCache, which is fine but means zero CDN-level caching of the API surface.
- `CloudflareCache` stores the parsed JSON object; `MemoryCache` shares the same object reference across callers (`cache.ts:10-30`). Transforms (`mapSearchItems` etc.) do not mutate, so this is safe today, but a future in-place transform would corrupt shared cache state.
- No cache-stampede protection: 8 parallel `/api/browse` requests on a cold cache each miss and hit YouTube simultaneously.

### A7. [Nit] Validation details
- `/api/channel` and `/api/related` accept any `channelId`/`videoId` string with no format check (`index.ts:153-190`) — demo-mode synthetic ids like `channel-lofi-girl` (`src/api/youtube.ts:171`) flow to the real worker when demo mode is off and surface as generic 502s in the followed feed.
- `clampMaxResults` (`:393-399`) silently falls back on NaN/<1 but does not reject oversized raw values pre-cap; acceptable but undocumented.

---

## B. Supabase layer — RLS, optimistic updates, rollback, races, data-loss windows

### B1. [Blocker] Playlist drag-reorder is delete-all + insert-all, non-transactional, and the failure is swallowed
- **Scope:** `src/hooks/useCloudPlaylists.ts:173-214` (`replacePlaylistItems`), `src/App.tsx:592-605` (`persistPlaylistItems` swallows via `.catch(() => {})`).
- Sequence: optimistic UI update → `DELETE FROM playlist_items WHERE playlist_id = $1` → `INSERT` all rows. If the INSERT fails (network drop, unique violation, RLS hiccup), the server playlist is left **empty**, the optimistic UI still shows the full list, and the caller swallows the error (`App.tsx:595`) so the user gets no feedback. On next fetch/reload the playlist silently empties. There is no transaction, no `position`-safe single-statement rewrite (e.g., `DELETE ... RETURNING` + reinsert in one transaction, or upsert-by-position), and no retry.

### B2. [Major] Stale-closure position math and whole-snapshot rollbacks clobber concurrent optimistic updates
- **Scope:** `useCloudPlaylists.ts:132-171` (`appendToPlaylist` uses `target.items.length + index` from the render snapshot at `:161`), `:216-249` (`saveToPlaylist` uses `target.items.length` at `:240`), `:87-105`/`:107-130` (`deletePlaylist`/`renamePlaylist` capture `previous = playlists`), `src/hooks/useLikedSongs.ts:93-126` (`toggleLikedCloud`), `src/hooks/useFollowedChannels.ts:100-124` (`toggleFollow`).
- Two rapid "add song" actions before a re-render both read the same `target.items`; they compute identical `position` values and the second insert of the same video violates the `(playlist_id, video_id)` unique constraint (`0001_cloud_playlists.sql:46`), failing the entire batch. The rollback then restores the *pre-first-op* snapshot, so even the first add visually disappears.
- Same pattern in `toggleLikedCloud`/`toggleFollow`: rollback restores `previous`, which predates any other concurrent toggle; one failed operation can erase a sibling's successful optimistic update from the UI while the DB row exists.

### B3. [Major] `recordPlay` (cloud) never rolls back its optimistic update — phantom Recently Played entries
- **Scope:** `src/hooks/useRecentlyPlayed.ts:86-113`, specifically `:108-110`.
- On upsert error, only `setError(...)` runs; the optimistic prepend at `:92` stays in `recents`. The UI shows a song as recently played that never persisted; it vanishes on next refresh. The sibling hooks (`toggleLikedCloud`, `toggleFollow`) roll back **and** rethrow; `recordPlay` does neither. Divergent error semantics in the triplicated hooks, now with a concrete phantom-row consequence.

### B4. [Major] Split-brain dual-store fallback while signed in
- **Scope:** `src/App.tsx:273-275` (`cloudActive = configured && user && loaded && !error`).
- Any Supabase fetch error flips `cloudActive` false, and `playlists` silently becomes `localPlaylists`. All mutation handlers then branch to local storage (`App.tsx:530-646`). A signed-in user edits local playlists during an outage; when the cloud recovers, those edits vanish (cloud wins on the next fetch) and sit orphaned in localStorage. On sign-out, the backfill effect (`App.tsx:283-289`) overwrites local state with the stale cloud snapshot. Invisible data divergence with no error surfaced.

### B5. [Major] One-shot, silent, non-retryable local→cloud sync; code comment claims it surfaces errors — it does not
- **Scope:** `src/App.tsx:292-323`.
- `syncedRef.current = true` is set **before** the upload attempt (`:299`). If `uploadPlaylist` throws (e.g., first playlist uploads, second fails), the catch block (`:310-312`) is empty and the comment at `:311` claims "errors surface via cloud.error in the playlists panel" — they do not: `cloud.error` is only set by fetch/CRUD paths, never by the sync path. The failed playlist is never retried for the session. `mergeLocalIntoCloud` (`src/lib/sync.ts:14-25`) is name-based: same-name cloud playlists win, and the local copy is silently dropped from the visible list.

### B6. [Major] Anonymous data (likes, recents, follows) is stranded at sign-in
- **Scope:** `src/hooks/useLikedSongs.ts:36-37` (`isAnonymous ? localLiked : cloudLiked`), `useRecentlyPlayed.ts:52,74-84`, `useFollowedChannels.ts:43,64-77`.
- Only playlists are migrated. On sign-in, all three stores switch wholesale to cloud state; a user's anonymous hearts/history/follows become invisible. `README.md`'s "Anonymous users start local and sync to their account on first sign-in" is false for three of four stores.

### B7. [Major] No realtime subscription; cross-device sync is fetch-once
- **Scope:** `src/hooks/useCloudPlaylists.ts:49-60`, `useLikedSongs.ts:66-77`, `useRecentlyPlayed.ts:73-84`, `useFollowedChannels.ts:64-75`; `rg` for `.channel(`/`subscribe` finds nothing.
- The implementation plan lists Supabase realtime as part of the stack; nothing subscribes. Two open sessions do not see each other's changes until reload.

### B8. [Major] Sign-out → different-account sign-in can leak the previous account's playlists into the new account
- **Scope:** `src/App.tsx:283-289`.
- On sign-out, local playlists are backfilled from the cloud snapshot of the *previous* user. If a different account signs in on the same browser, the sync effect (`:292-323`) treats those as "anonymous local playlists" and uploads them into the new account. No account separation guard exists.

### B9. [Nit] Position model
- `playlist_items.position` has no unique constraint (`0001_cloud_playlists.sql:36-47`); duplicate positions are possible under B2 races. `mapRowsToPlaylists` sorts by `position` then `added_at` (`src/lib/sync.ts:33-37`), which stabilizes display but hides the underlying ambiguity.
- `uploadPlaylist` (`useCloudPlaylists.ts:251-289`) upserts items with `ignoreDuplicates: true`; if it is ever re-run after a local reorder, existing rows keep stale positions while new rows take their local index.

### B10. [Nit] RLS notes (otherwise sound)
- Every table has RLS enabled with owner-scoped policies; `playlist_items` policies correctly use an EXISTS subquery on the owner (`0001_cloud_playlists.sql:76-110`); `handle_new_user` is `security definer` so trigger inserts bypass RLS. Confirmed correct.
- `liked_songs`/`followed_channels` lack UPDATE policies (only select/insert/delete) — fine today because the hooks delete+insert, but any future upsert on those tables will fail RLS. `recently_played` has an UPDATE policy, so its upsert (`useRecentlyPlayed.ts:94-107`) works.

---

## C. YouTube iframe player hook — state/control gaps

### C1. [Blocker] No `stopVideo` path exists anywhere — clearing the queue or reaching the end orphans audio
- **Scope:** `src/hooks/useYoutubePlayer.ts` (exposes `loadVideoById`, `cueVideoById`, pause/play, `seekTo`, `setVolume` only; lines 95-132), `src/App.tsx:896` (`onClear` → `setQueue(EMPTY_QUEUE)`), `:440-445` (`handleNext` at last track with repeat off → `currentIndex: -1`), `:345-372` (`handleEnded`).
- When the queue is cleared or the last track is skipped past, the queue state becomes empty/`-1` but the iframe keeps playing audio. The UI reports "nothing playing"; the pause button is gone; the only recovery is reloading. `currentVideo(queue) === null` is never translated into a player stop.

### C2. [Major] Removing the current track desyncs the UI from the audio
- **Scope:** `src/App.tsx:492-497` (`handleRemoveAt` → `removeAt`), `src/lib/queue.ts:75-92`.
- `removeAt` re-indexes `currentIndex` to the next item, but `handleRemoveAt` never calls `playVideo`. The UI now shows the next track as current while the removed track keeps playing; the hearts/NowPlaying metadata point at the wrong video until the track ends.

### C3. [Major] Autoplay resurrection race (queue cleared mid-fetch) — confirmed
- **Scope:** `src/App.tsx:356-371` (`handleEnded` autoplay block).
- If the user clears the queue while `fetchRelated` is in flight, `queueRef.current` is a valid `EMPTY_QUEUE`; `autoplayQueue(EMPTY_QUEUE, related)` returns a populated queue with `currentIndex` 0, and music auto-starts **after the user explicitly dismissed the queue**. There is no cancellation/generation guard tied to a user intent change.

### C4. [Major] `loadYouTubeIframeApi` never rejects — a blocked script bricks the player silently
- **Scope:** `src/api/youtube.ts:22-33`.
- If the `https://www.youtube.com/iframe_api` script fails to load (offline, ad-blocker, firewall), the promise never resolves; `apiReady` stays false forever, no error is surfaced, and there is no retry or timeout. The app shows a permanently dead player with no diagnostic.

### C5. [Major] Player errors skip forward blindly
- **Scope:** `src/App.tsx:374-380` (`handlePlayerError`).
- Any iframe error (including fatal ones like "video unavailable" and transient network errors) advances to the next track with no user feedback. On a queue of unavailable videos (common for region-blocked content), this silently fast-forwards through the whole queue with no error state, no toast, no stop.

### C6. [Nit] Smaller control gaps
- `useYoutubePlayer` maps no `UNSTARTED` (-1) state; status can linger as `buffering` if `playVideo` is called and `onError` fires (no status reset in `onError`, `useYoutubePlayer.ts:68-70`).
- The currentTime poll only runs while `status === "playing"` (`:83-93`); paused/buffering time labels freeze.
- Media Session artwork declares `640x360` image/jpeg while the actual thumbnail is a 320x180 `mqdefault` (`src/hooks/useMediaSession.ts:22-23`).
- `useKeyboardShortcuts` calls `preventDefault()` on Space for any non-editable target, including focused buttons (`src/hooks/useKeyboardShortcuts.ts:40-43`) — pressing Space on a focused control toggles playback instead of activating the button.

---

## D. Verification results that contradict the docs / prior review claims

1. **[Major] Worker type-check failure** — see A1. The repo's "build clean" story covers only the app; the worker is currently type-broken and deployable anyway.
2. **[Nit] Test suite flakiness.** First full `npm test` run: 195/209 passed, 14 tests across 6 files timed out (`TestTimeoutError` at the 5s default) under parallel load; an isolated rerun of `src/components/TrackList.test.tsx` "context menu offers play next / move to top / remove" (line 129) reproduced the timeout once; a second full run passed 209/209 in 49s. The 5s `userEvent` timeouts are marginal on this hardware (37 parallel isolates); the suite is green but flake-prone.
3. **[Nit] Doc drift.** `README.md:9` badge renders literal `TypeScript-strict-3178c6`; the implementation plan's "realtime", "rate limit", and "stale-results note" promises are unimplemented (B7, A2, A3).

---

## E. Standard-compliance note

The implementation-readiness standard's Zero-Decision Rule concerns plans, not code; however, several documented decisions are left unresolved in the code (sync error surfacing, stale-serve, rate limit), so an implementer following `youtube-player-implementation-plan.md` would find the stated mitigations absent. The highest-leverage fixes, in order:

1. Add the worker project to the build/type-check gate (A1) and fix the 9 type errors.
2. Add a stop path (`stopVideo` on queue-empty/end/clear) and drive it from `currentVideo(queue) === null` (C1, C2).
3. Make playlist replacement atomic (single transaction / position-scoped upsert) and surface errors (B1).
4. Add server-side throttling + minimum query length, restrict CORS, and add stale-serve on 403/429 (A2, A3).
5. Roll back `recordPlay` on error and unify the three cloud-collection hooks (B3, A2-consistent divergence).


---

## Style Follow-up

# STYLE Follow-up Review — RiverNeil (EGM Goldfish)

Scope: `src/`, `worker/src/`, `AGENTS.md`, `package.json`, root config files.
Method: `npx prettier --check` on the two previously failing files, `npx eslint .`, `npx tsc -b`, CSS class consumer tracing, export usage tracing, test-coverage enumeration. Read-only; no files modified.

Verdict: the two formatter failures reported in `critic_style.md` are confirmed **still open, verbatim**, and the test-coverage gap is unchanged (10 components, now 7 hooks). Three new findings surfaced: one dead function export and two exported-but-internal-only type interfaces. Everything else from the prior critique (dead CSS, mixed MUI imports, `sampleData.ts`, AGENTS.md single-quote claim) persists unchanged.

---

## 1. [Major] Formatter failures persist — same two files, same lines

`npx prettier --check src/hooks/useCloudPlaylists.ts src/components/HomeView.test.tsx` still reports both files. The diffs are byte-identical to the prior critique:

- `src/hooks/useCloudPlaylists.ts:255-278` — chained `.from(...).upsert(...)` calls remain hand-misindented (Prettier wants the chain broken at `.from`/`.upsert` with re-indented arguments). Diff is unchanged from the earlier review.
- `src/components/HomeView.test.tsx:93-96` — `expect(screen.getByText("New from artists you follow")).toBeInTheDocument()` still wraps contrary to Prettier's line width.

`npm run format` (`prettier --write .`) is in `package.json`; AGENTS.md says to run it before committing. Two commits have landed since the critique and the gate is still failing. No pre-commit hook exists (no husky/lint-staged in `package.json`), so nothing blocks this.

## 2. [Major] Dead export: `browseCategoryTitle` has zero consumers

`src/lib/browse.ts:15` exports `browseCategoryTitle(slug)`; a full-tree reference scan (all `src/`, `worker/`, tests included) finds **no usage anywhere** — not in components, hooks, or tests. This appears to be a leftover from the pre-F12 browse surface; `BrowseView.tsx` no longer calls it. Dead code shipped in a committed module. Either delete it or restore a consumer. (The sibling `BROWSE_CATEGORIES` constant is still live, 6 files.)

## 3. [Nit] Two types exported but referenced only inside their own module

- `CollageItem` and `CollageOptions` (`src/lib/collage.ts:1,5`) are `export`ed but used only within `collage.ts` (signatures of `cacheKey`/`buildCollageUrl`). Nothing outside the file imports them.
- `SyncPlan` (`src/lib/sync.ts:3`) is `export`ed but consumed only inside `sync.ts` as `mergeLocalIntoCloud`'s return type.

These should be non-exported module-private types. Minor, but they advertise a public surface that doesn't exist.

## 4. [Moderate] New hook added without a test — untested-hook count grew 6 → 7

`src/hooks/useFollowedFeed.ts` (introduced by `feat: add follow artists with sidebar and home feed (F16)`, commit `9807426`) has no colocated test. The untested-hook set is now: `useAuth`, `useCloudPlaylists`, `useFollowedFeed`, `useLocalStorage`, `useRelatedVideos`, `useSearchHistory`, `useYoutubePlayer`. Untested components are unchanged from the critique: `AuthModal`, `BrowseView`, `CreatePlaylistDialog`, `PlayingIndicator`, `PlaylistsPanel`, `QueueList`, `SaveToPlaylistDialog`, `TransportControls`, `UpNextStrip`, `VideoGrid` (10 total). AGENTS.md prescribes colocated tests; the gap persists and grows with each new feature.

## 5. [Nit] `@mui/icons-material` imports split the same way as `@mui/material`

The barrel-vs-deep split from critique #6 extends to icons: 13 files import from the `@mui/icons-material` barrel (`ArtistPage`, `PlaylistDetail`, `NowPlayingDialog`, `TransportControls`, `QueueDrawer`, `Sidebar`, `TopBar`, `HomeView`, `NowPlayingBar`, `LikedSongsView`, `TrackList`, `SearchBar`, `QueueList`) while others use deep per-icon imports (`DiscoverPanel`, `HeartButton`, `ResultsGrid`, `ShareButton`, `VideoCard`, `UpNext`, `UpNextStrip`). Same inconsistency, second package. No import-order/import-style rule exists in `eslint.config.js` (confirmed: zero matches for `quotes`, `import/order`, `prettier` rules), so nothing enforces either convention.

## 6. Confirmed persisting from the prior critique (no change)

- Dead CSS in `src/index.css` re-verified by consumer scan: `.btn-round` (136-147), `.spin` (199-203), `.state__error` (195) — all zero consumers. Exactly the three flagged before; `.eq`, `.modal*`, `.auth-modal*`, `.playlists*`, `.playlist-card*` classes are all live.
- `src/lib/sampleData.ts` still camelCase (kebab-case violation).
- `Sidebar.tsx` and `TopBar.tsx` still mix barrel and deep MUI imports within a single file.
- No `.prettierrc`, no `prettier` key in `package.json`; AGENTS.md's "single quotes (Prettier defaults)" remains factually wrong — code consistently uses double quotes.
- `App.tsx` monolith unchanged (700+ lines).

---

## Positive checks (verified)

- `npx eslint .` passes with zero errors/warnings; `npx tsc -b` exits 0 (no unused locals caught by the compiler either).
- No `TODO`/`FIXME`/`HACK`/`console.`/`debugger`/`@ts-ignore`/`eslint-disable` anywhere in `src/` or `worker/src/`.
- Test files are fully colocated (every `.test.tsx`/`.test.ts` sits next to its unit) and descriptively named: `describe("ComponentName")` + behavioral `it("...")` strings, e.g. `NowPlayingBar.test.tsx:47-133`, `QueueDrawer.test.tsx:137-213`, `LikedSongsView.test.tsx:50-93`.
- Worker tests are colocated (`worker/src/channel.test.ts`, `index.test.ts`, `related.test.ts`, `suggest.test.ts`); worker code matches the app's strictness/naming.
- All `hooks` are `use`-prefixed; components PascalCase; no `any` in app code.

## Summary for orchestrator

Both previously reported `prettier --check` failures are still open at the exact same lines, and the gap is closing nothing fast — every new feature (F16) adds an untested hook. New this pass: `browseCategoryTitle` is a dead export with zero consumers; `CollageItem`/`CollageOptions`/`SyncPlan` are exported but module-private; the MUI-import inconsistency now spans `@mui/icons-material` too. The prior critique's remaining findings (dead CSS, `sampleData.ts`, AGENTS.md quote contract, App.tsx monolith) are all unaddressed. No new regressions in strictness: eslint, tsc, colocation, and naming all pass.
