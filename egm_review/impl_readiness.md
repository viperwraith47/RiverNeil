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
