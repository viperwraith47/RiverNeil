# Intermediate Zoom-Out Review — RiverNeil (EGM Goldfish, Stage 8)

**Reviewer:** Skeptical Architect (Zoom-Out Goldfish)
**Mode:** READ-ONLY whole-codebase audit (`src/`, `worker/`, `supabase/migrations`, `package.json`, `vite.config.ts`, docs).
**Baseline:** Stage 5 initial zoom-out + inventive catalyst, Stage 6 comprehension, Stage 7 critics (design/structural/style), `spotfeature.md`, `youtube-player-implementation-plan.md`.
**Verification:** full source reads with line-level evidence, `rg` checks, `git log` scan, and a fresh `npm test` run — 37 files, 209/209 passing.

---

## Executive verdict

Every headline finding from Stages 5–7 survives re-audit against the code. I found **zero rejected claims and zero false positives**; the earlier reviews were accurate and grounded. The big-picture picture from Stage 5 still holds: the foundation (secret boundary, Worker proxy, pure queue core, RLS schema) is sound, and the problems remain problems of growth rather than of foundation.

What this stage adds is three architecture-level risks the earlier stages under-weighted:

1. **Split-brain dual-store fallback** — when Supabase fetch errors, the UI silently swaps the playlists store back to `localStorage` *while still signed in*, so signed-in edits land in local storage, vanish when the cloud recovers, and get overwritten again on sign-out.
2. **Per-track quota burn** — every track change costs ~100 YouTube units (cold cache) for the related-fetch, on top of the ~800-unit cold home load and 200-unit suggest keystrokes already flagged.
3. **A silent, one-shot, non-retryable upload whose own code comment claims the opposite** of what the code does.

---

## A. Confirmed headline findings (Stages 5–7 hold)

### A1. `App.tsx` monolith — confirmed
- `src/App.tsx` is 969 lines; all global state, ~25 handlers, routing, and six sync refs live in one component (`queueRef`, `cloudPlaylistsRef`, `prevUserIdRef`, `syncedRef`, `restoredRef`, `discoverLoadedRef`, lines 210–256).
- The structure is unchanged since Stage 5 — **no decomposition landed despite it being the #1 recommendation**. Every new feature still adds to this file.

### A2. Cloud-library hook triplication with divergent error semantics — confirmed
- `src/hooks/useLikedSongs.ts` (161), `src/hooks/useRecentlyPlayed.ts` (123), `src/hooks/useFollowedChannels.ts` (138) implement the same local-vs-cloud skeleton three times.
- Divergence verified: `toggleLikedCloud` rolls back and rethrows (`useLikedSongs.ts:118-165`); `toggleFollow` rolls back and rethrows (`useFollowedChannels.ts:90-140`); `recordPlay` **does not roll back** the optimistic `recents` update on upsert error — it only sets `error` (`useRecentlyPlayed.ts:92-110`). The UI shows a song in Recently Played that never persisted.

### A3. "Synced playlists" — one-shot, silent, collision-prone — confirmed
- Sync runs once per login, local→cloud only, name-matched (`mergeLocalIntoCloud`, `src/lib/sync.ts:21-30`); cloud wins on collisions and the local copy is silently dropped.
- `syncedRef` is set `true` before the upload attempt (`src/App.tsx:299`) and the catch block is empty (lines 310–316). **The comment on line 313 claims "errors surface via cloud.error in the playlists panel" — they do not**: `cloud.error` is never set by the upload path, so a failed migration is invisible and never retried.
- No Supabase realtime subscription exists anywhere (`rg` for `subscribe`/`.channel(` finds nothing); fetch-once is the entire "sync" story.

### A4. Worker has no rate limiting and open CORS — confirmed
- `worker/src/index.ts:61` and `:410` set `Access-Control-Allow-Origin: *` on every response, including `OPTIONS`.
- No rate-limit logic exists in `worker/`; the plan's "Worker-side caching + rate limit" risk mitigation is only half-implemented.

### A5. Track-row UI implemented multiple times — confirmed
- `QueueList.tsx` and `TrackList.tsx` both implement `DndContext` + `SortableContext` + `useSortable` + `MoreHoriz` menu + `HeartButton` + `PlayingIndicator` (lines 71–237 vs 85–296).
- `UpNext.tsx` and `UpNextStrip.tsx` duplicate the per-item markup with identical `aria-label` templates ("Play next ${title}" / "Add to queue ${title}").
- The skeleton card is byte-identical in `HomeView.tsx:67-77` and `RecentlyPlayedRow.tsx:13-23`.

### A6. Dead search filters — confirmed
- Artists filter can never return results: `mapSearchItems` only maps `id.videoId` (`worker/src/youtube.ts:134-150`); the branch unconditionally renders "No artists found" (`ResultsGrid.tsx:129`).
- Playlists filter is doubly dead: `ResultsGrid` defaults `playlists` to `[]` (line 51) and `App.tsx` renders it without passing `playlists`/`onOpenPlaylist` (routes block, ~line 800), and rows are `disabled={!onOpenPlaylist}` (line 109).

### A7. Queue ↔ audio desync; no stop path — confirmed
- Removing the current track re-indexes the queue without calling `playVideo` (`handleRemoveAt`, `App.tsx:492-498`; `removeAt`, `queue.ts:75-92`).
- Clearing the queue sets `EMPTY_QUEUE` (`App.tsx:896`); the iframe keeps playing.
- `useYoutubePlayer.ts` exposes `loadVideoById`, `cueVideoById`, pause/play, `seekTo`, `setVolume` — **no `stopVideo` path exists anywhere**.

### A8. Duration-less data model — confirmed
- `mapSearchItems` never requests `contentDetails`, so search/browse/channel/related results carry no `duration`; only `mapPopularItems` does (`worker/src/youtube.ts:134` vs `:152-164`).
- Consequence: `totalDuration` (`PlaylistDetail.tsx:46`) and `totalSeconds` (`LikedSongsView.tsx:35`) render `0:00` for any library built through search — the main acquisition path.

### A9. Artist page facts vs labels — confirmed
- "Top tracks" = first 5 items of `order=date` channel uploads (`worker/src/youtube.ts:100`; `ArtistPage.tsx:180-181`), i.e. latest uploads, not top tracks.
- "— followers" is a hardcoded placeholder (`ArtistPage.tsx:156`); no follower count exists anywhere.
- The `!onToggleFollow` fallback Follow branch (`ArtistPage.tsx:191-198`) is unreachable since `App.tsx` always passes `onToggleFollow` — dead duplicate state machine.

### A10. Anonymous library data silently stranded on sign-in — confirmed
- Liked songs, recents, and follows switch wholesale from `localStorage` to cloud when a user exists (`useLikedSongs.ts:37`, `useRecentlyPlayed.ts:74-78`, `useFollowedChannels.ts:77`). Only playlists get a migration. The README's "sync to their account on first sign-in" claim is false for three of the four stores.

### A11. Discover bricks on first failure — confirmed
- `discoverLoadedRef` guards loading to once (`App.tsx:406-407`) and `DiscoverPanel.tsx`'s error state has no retry affordance (lines 34–41). Quota or transient failure = permanently dead tab for the session.

### A12. Global Space handler breaks button keyboard activation — confirmed
- `useKeyboardShortcuts.ts:44-49` calls `preventDefault()` on Space for any non-editable target, which includes **focused buttons**; pressing Space on a focused control toggles playback instead of activating the button.

### A13. Quota economics — confirmed with refinement
- Home: 8 parallel browse searches per cold load (`useBrowse.ts:23-40` over `BROWSE_CATEGORIES`, `src/lib/browse.ts:1-15`) ≈ 800 units.
- Suggest: 2 upstream calls per debounced keystroke (`worker/src/index.ts:303-330`), i.e. ≈200 units; client debounce is 300ms (`SearchBar.tsx:82`).
- Followed feed: one `/api/channel` per followed channel on every home mount (`useFollowedFeed.ts:21-28`).
- **Correction:** the channel endpoint is 101 units (search.list=100 + channels.list=1), not just 100 — immaterial to the conclusion, but let's be precise.

### A14. Demo-mode channel ids poison real-mode data — confirmed
- Demo mode mints synthetic ids like `channel-lofi-girl` (`src/api/youtube.ts:159-179`), `useFollowedChannels` persists them as-is, and `useFollowedFeed` sends them to the real Worker when demo mode is turned off → upstream 404 surfacing in the UI. No guard or comment.

### A15. Share feature contradicts RLS — confirmed
- `PlaylistDetail.tsx` ShareButton builds `${origin}/playlist/${id}`; migration `0001` select policy is owner-only; a non-owner (or signed-out owner) sees "This playlist is private" (`AppDeepLink.test.tsx:75` asserts exactly this). The README advertises "share playlists".

### A16. Worker outside every build/type-check gate; no CI — confirmed
- `tsconfig.json` references only app + node; `worker/tsconfig.json` is orphaned. `package.json` `build` = `tsc -b && vite build`, which never touches `worker/`. No `.github/` exists. Worker type errors ship silently to `wrangler deploy`.

### A17. App↔worker type contract duplicated — confirmed
- `Video`/`Channel` are declared identically in `src/lib/types.ts:1-17` and `worker/src/youtube.ts:1-13`; the client casts raw JSON (`src/api/youtube.ts:52,112,128,146`), the worker transforms via `unknown` (`worker/src/index.ts:282`), and the browse envelope is reshaped client-side (`fetchBrowse`, `src/api/youtube.ts:124-129`).

### A18. Dual styling systems — confirmed
- MUI Spotify-dark theme (`src/theme.ts`, primary `#1db954`) coexists with 570 lines of legacy amber CSS (`src/index.css`, `--accent: #e09a3e`) consumed by `AuthModal`, `SaveToPlaylistDialog`, `PlaylistsPanel`, `PlayingIndicator`, and the `app`/`youtube-player-host` wrappers. `index.html` loads Instrument Sans from Google Fonts; the MUI app uses a system stack.

### A19. Stale-closure playlist writes — confirmed
- `deletePlaylist`, `renamePlaylist`, `appendToPlaylist`, `saveToPlaylist`, `replacePlaylistItems` in `useCloudPlaylists.ts` all read the `playlists` render-closure snapshot; rapid consecutive saves compute identical `position` values (e.g. `target.items.length + index`, line 199).

### A20. Whole-playlist rewrite on drag — confirmed
- `replacePlaylistItems` (`useCloudPlaylists.ts:173-210`) is delete-all + insert-all, non-transactional; a failed insert leaves the server playlist empty while the optimistic UI shows items.

### A21. Autoplay race, both directions — confirmed
- Stale-ref direction: `handleEnded` reads `queueRef.current` inside the async fetch (`App.tsx:357-369`); if the fetch resolves before the post-render ref effect (line 237–240) runs, `autoplayQueue` sees the pre-advance state and silently drops related videos, masked by the `updated === queueRef.current` early return.
- Resurrection direction: if the user clears the queue while the fetch is in flight, `queueRef.current` is a valid "cleared" state, `autoplayQueue(EMPTY, related)` succeeds, and **music auto-plays after the user explicitly dismissed the queue**.

### A22. Assorted nits — confirmed
- README badge renders literal `TypeScript-strict-3178c6` (`README.md:9`).
- `browseCategoryTitle` is dead code (`src/lib/browse.ts:15`) and browse headers render raw slugs because `fetchBrowse` sets `title: category`.
- Media Session artwork declares `640x360` jpeg while the actual thumbnail is a 320x180 `mqdefault` (`useMediaSession.ts:17-24`).
- `useLocalStorage` swallows write errors (`useLocalStorage.ts:20-26`); autoplay appends to the persisted queue unbounded.

---

## B. Corrections and severity adjustments

1. **[Nit] Channel-unit math.** The inventive-catalyst report's "2 calls per followed channel" is right; the unit cost is 101 (100 search + 1 channels), not 100. No change to conclusions.
2. **[Minor] Comment-vs-behavior contradiction in the sync effect.** `App.tsx:313` claims errors surface via `cloud.error`; they do not — the catch swallows and nothing sets `cloud.error`. This is the single best place to prove the sync story is silently lossy.
3. **[Severity] The missing-CI "Blocker" (Comprehension #1) is a Major.** It blocks a fresh engineer from reproducing deployment but breaks nothing in the shipped product; nothing in the repo is harmed by its absence today.
4. **[Severity] The Dead-filters "Blocker" (Design Critic #1) is a Major.** It is a real UI lie, but it is contained and does not corrupt data; severity should not outrank the data-loss windows.
5. **[Confirm] The Playlists filter is doubly dead** — even with data passed, rows are `disabled={!onOpenPlaylist}`, and App never supplies it.

---

## C. New architecture-level findings missed by Stages 5–7

### C1. [Major] Split-brain dual-store fallback while signed in
- `cloudActive` is `configured && user && loaded && !error` (`App.tsx:273-275`). When the Supabase fetch fails or is still loading, `playlists` **silently becomes `localPlaylists`** — including for a signed-in user.
- Every handler branches on `cloudActive` (`App.tsx:530-645`), so during a transient cloud outage the signed-in user edits `localStorage` playlists. When the cloud recovers, those edits vanish from view (cloud wins) and sit orphaned in local storage; on sign-out, the backfill effect (`App.tsx:283-291`) then overwrites local state with the stale cloud snapshot.
- This is a genuine data-divergence risk that none of the earlier stages named: the store switch is invisible to the user and produces "my changes disappeared" behavior with no error surfaced.
- Root cause: two stores with an implicit precedence rule instead of one store with explicit sync state. Minimal fix: when `cloud.error`, keep showing cloud data (or an explicit error banner), never swap to local while authenticated.

### C2. [Major] Per-track quota cost makes listening sessions a budget sink
- Every current-video change triggers `/api/related` (`useRelatedVideos.ts`) — 100 units on a cold cache — and autoplay fetches the same URL again (cache-hit). Every new track in a listening session is therefore ~100 units.
- Realistic single-user day: 10 cold home views ≈ 8,000 units; 50 suggest keystroke bursts ≈ 10,000 units; an hour of hopping tracks ≈ 10–15 tracks ≈ 1,000–1,500 units. The 10k/day budget is exhausted by ordinary use, not abuse, on heavy days.
- Recommendation consistent with Stage 5: treat quota as a first-class resource — lazy/staggered browse loading, local persistence of browse rows, keyless suggest fallback, and stale-serve on 403/429 (`worker/src/index.ts:249-276` has no stale path today).

### C3. [Major] No minimum-query protection on suggest/search
- `validateQuery` only rejects empty and >255 chars (`worker/src/index.ts:194-210`). A 1-character query fires 400 units server-side (video + channel). The 300ms client debounce (`SearchBar.tsx:82`) only slows human typing; scripted clients bypass it entirely. A minimum length (e.g. ≥2) plus a server-side throttle are the cheap fixes.

### C4. [Nit] Upstream error text is echoed to a public CORS-`*` client
- `upstreamError` passes YouTube's raw error message through (`worker/src/index.ts:374-394`, `extractUpstreamError`). This leaks internal error detail (including quota reasons) to any origin and makes the UI show confusing raw API text. Prefer a generic message + status code.

### C5. [Nit] No test or guard enforces the app↔worker browse contract
- The duplicated category lists (`src/lib/browse.ts` vs `worker/src/index.ts:31-40`) have no parity test; adding a slug to one side silently 400s the other. Confirmed still true and still untested.

---

## D. Does the Stage 5 big picture still hold?

Yes — with one important observation: the single highest-value recommendation (decompose `App.tsx`) has not been acted on, and the file is unchanged in size since Stage 5. Everything else holds:

- **Secret boundary:** YouTube key lives only in Worker env; `.env.local` / `worker/.dev.vars` gitignored; no key in `git log` (scanned).
- **Worker proxy + cache:** cleanly decomposed; Memory/CF cache backends correct; TTLs sane (5 min default, 10 min browse).
- **Queue core:** `src/lib/queue.ts` pure and thoroughly tested.
- **Schema/RLS:** four migrations coherent, owner-only policies per table, FKs cascade, auth trigger sound.
- **Tests:** 209/209 passing across 37 files; worker tests mock upstream fetch and cache properly.

---

## E. Zoom-out standard compliance notes

- **Context sufficiency:** ✓ — docs define the objective and architecture clearly.
- **Root-problem focus:** mixed — the feature set serves the product, but the sync story is a root-cause gap (data loss) that is papered over by "best effort" comments.
- **YAGNI:** mostly clean; the recommended fixes are consolidations (one collection hook, one sortable row, one theme), not speculative frameworks. No new premature abstractions proposed.
- **Leverage existing:** the codebase should reuse its own `queue.ts`-style pure-function pattern for playlist/collection logic rather than re-implementing per hook.
- **Anti-patterns flagged:** public wildcard-CORS unthrottled proxy (A4, C3); hardcoded UI promises without backing data (A6, A9, A15); dual styling systems (A18).

---

## F. Priority remediation order (highest leverage first)

1. Make the sync/error story truthful: surface upload failures, keep a single visible store, add retry, and reconcile the four stores' anonymous→cloud migration.
2. Treat quota as a resource: staggered browse, min-length + throttle on suggest, stale-serve on upstream 403/429.
3. Close the data-loss windows: rollback in `recordPlay`, atomic position updates instead of delete+insert, generation-guard autoplay.
4. Decompose `App.tsx` and unify the three cloud hooks / two sortable lists / two UpNext rows.

No blocker prevents shipping today; the app is genuinely functional and the tests are green. The risks are about user-trust data loss and quota economics, not about the foundation.
